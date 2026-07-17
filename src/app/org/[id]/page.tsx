import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import Header from "@/components/Header";
import AiChat from "@/components/AiChat";
import {
  inviteMember,
  removeMember,
  startCheckout,
  openBillingPortal,
} from "./actions";

type Member = {
  user_id: string;
  role: string;
  profiles: { email: string | null } | null;
};
type Msg = { role: "user" | "assistant"; content: string };

export default async function OrgPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; message?: string; billing?: string }>;
}) {
  const { id } = await params;
  const { error, message, billing } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Confirm membership (RLS would also block, but we want the role).
  const { data: membership } = await supabase
    .from("memberships")
    .select("role")
    .eq("org_id", id)
    .eq("user_id", user.id)
    .single();
  if (!membership) redirect("/");
  const role = membership.role as string;
  const isAdmin = role === "owner" || role === "admin";

  // Org row (RLS: members only).
  const { data: org } = await supabase
    .from("orgs")
    .select("id, name, plan, plan_status, ai_messages_used, ai_messages_limit")
    .eq("id", id)
    .single();
  if (!org) redirect("/");

  // Member list + chat history: read with the admin client (we've verified the
  // current user is a member). Needed because profiles RLS is "own row only".
  const admin = createAdminClient();
  const { data: membersData } = await admin
    .from("memberships")
    .select("user_id, role, profiles(email)")
    .eq("org_id", id)
    .order("created_at");
  const members = (membersData ?? []) as unknown as Member[];

  const { data: msgData } = await admin
    .from("ai_messages")
    .select("role, content")
    .eq("org_id", id)
    .order("created_at")
    .limit(50);
  const messages = (msgData ?? []) as Msg[];

  const usedPct = Math.min(
    100,
    Math.round((org.ai_messages_used / org.ai_messages_limit) * 100),
  );

  return (
    <>
      <Header email={user.email ?? ""} />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-gray-900">{org.name}</h1>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-700">
            {org.plan}
          </span>
          <span className="text-xs text-gray-400 capitalize">your role: {role}</span>
        </div>

        {billing === "success" && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
            You&apos;re on Pro now — thanks! Your AI message limit has been raised.
          </p>
        )}
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}
        {message && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
            {message}
          </p>
        )}

        {/* Billing */}
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium text-gray-700">
              Plan & usage — {org.plan === "pro" ? "Pro" : "Free"}
            </h2>
            {isAdmin &&
              (org.plan === "pro" ? (
                <form action={openBillingPortal}>
                  <input type="hidden" name="orgId" value={org.id} />
                  <button className="rounded-md border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50">
                    Manage billing
                  </button>
                </form>
              ) : (
                <form action={startCheckout}>
                  <input type="hidden" name="orgId" value={org.id} />
                  <button className="rounded-md bg-indigo-600 px-3 py-1 text-sm font-medium text-white hover:bg-indigo-700">
                    Upgrade to Pro
                  </button>
                </form>
              ))}
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div className="h-full bg-gray-900" style={{ width: `${usedPct}%` }} />
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {org.ai_messages_used} / {org.ai_messages_limit} AI messages used
          </p>
        </section>

        {/* Team */}
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-medium text-gray-700">
            Team ({members.length})
          </h2>
          <ul className="divide-y divide-gray-200">
            {members.map((m) => (
              <li
                key={m.user_id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span className="text-gray-900">
                  {m.profiles?.email ?? m.user_id}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs capitalize text-gray-500">{m.role}</span>
                  {isAdmin && m.role !== "owner" && (
                    <form action={removeMember}>
                      <input type="hidden" name="orgId" value={org.id} />
                      <input type="hidden" name="userId" value={m.user_id} />
                      <button className="text-xs text-red-600 hover:text-red-800">
                        Remove
                      </button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {isAdmin && (
            <form action={inviteMember} className="mt-3 flex gap-2">
              <input type="hidden" name="orgId" value={org.id} />
              <input
                name="email"
                type="email"
                required
                placeholder="teammate@email.com (must have signed up)"
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
              />
              <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800">
                Add
              </button>
            </form>
          )}
        </section>

        {/* AI feature */}
        <AiChat
          orgId={org.id}
          initialMessages={messages}
          initialUsed={org.ai_messages_used}
          limit={org.ai_messages_limit}
        />
      </main>
    </>
  );
}
