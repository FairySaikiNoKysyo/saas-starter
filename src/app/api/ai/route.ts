import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateReply } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let orgId: unknown, message: unknown;
  try {
    ({ orgId, message } = await req.json());
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof orgId !== "string" || typeof message !== "string" || !message.trim()) {
    return Response.json({ error: "Missing orgId or message" }, { status: 400 });
  }

  // RLS ensures the user only reads an org they're a member of.
  const { data: org } = await supabase
    .from("orgs")
    .select("ai_messages_used, ai_messages_limit")
    .eq("id", orgId)
    .single();
  if (!org) return Response.json({ error: "Forbidden" }, { status: 403 });

  if (org.ai_messages_used >= org.ai_messages_limit) {
    return Response.json(
      {
        error: "AI message limit reached for this plan. Upgrade to Pro.",
        limitReached: true,
        used: org.ai_messages_used,
        limit: org.ai_messages_limit,
      },
      { status: 402 },
    );
  }

  let answer: string;
  try {
    answer = await generateReply(message);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }

  // Trusted server-side writes: log both messages + meter usage.
  const admin = createAdminClient();
  await admin.from("ai_messages").insert([
    { org_id: orgId, user_id: user.id, role: "user", content: message },
    { org_id: orgId, user_id: user.id, role: "assistant", content: answer },
  ]);
  const used = org.ai_messages_used + 1;
  await admin.from("orgs").update({ ai_messages_used: used }).eq("id", orgId);

  return Response.json({ answer, used, limit: org.ai_messages_limit });
}
