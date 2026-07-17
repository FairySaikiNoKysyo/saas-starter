import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import Header from "@/components/Header";
import AiChat from "@/components/AiChat";
import SubmitButton from "@/components/SubmitButton";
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

  // Fire the four reads concurrently instead of awaiting them one-by-one:
  //  - membership + org go through the user's client (RLS-gated);
  //  - member list + chat history use the admin client (profiles RLS is
  //    "own row only"), safe because we verify membership right after.
  const admin = createAdminClient();
  const [
    { data: membership },
    { data: org },
    { data: membersData },
    { data: msgData },
  ] = await Promise.all([
    supabase
      .from("memberships")
      .select("role")
      .eq("org_id", id)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("orgs")
      .select("id, name, plan, plan_status, ai_messages_used, ai_messages_limit")
      .eq("id", id)
      .single(),
    admin
      .from("memberships")
      .select("user_id, role, profiles(email)")
      .eq("org_id", id)
      .order("created_at"),
    admin
      .from("ai_messages")
      .select("role, content")
      .eq("org_id", id)
      .order("created_at")
      .limit(50),
  ]);

  if (!membership) redirect("/");
  if (!org) redirect("/");
  const role = membership.role as string;
  const isAdmin = role === "owner" || role === "admin";
  const members = (membersData ?? []) as unknown as Member[];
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
          <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
            {org.name}
          </h1>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            {org.plan}
          </span>
          <span className="text-xs capitalize text-gray-500 dark:text-gray-400">
            your role: {role}
          </span>
        </div>

        {billing === "success" && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700 dark:bg-green-950/50 dark:text-green-300">
            You&apos;re on Pro now — thanks! Your AI message limit has been raised.
          </p>
        )}
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700 dark:bg-green-950/50 dark:text-green-300">
            {message}
          </p>
        )}

        {/* Billing */}
        <section className="rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Plan &amp; usage — {org.plan === "pro" ? "Pro" : "Free"}
            </h2>
            {isAdmin &&
              (org.plan === "pro" ? (
                <form action={openBillingPortal}>
                  <input type="hidden" name="orgId" value={org.id} />
                  <SubmitButton
                    variant="secondary"
                    className="px-3 py-1"
                    pendingText="Working…"
                  >
                    Manage billing
                  </SubmitButton>
                </form>
              ) : (
                <form action={startCheckout}>
                  <input type="hidden" name="orgId" value={org.id} />
                  <SubmitButton
                    variant="primary"
                    className="px-3 py-1"
                    pendingText="Upgrading…"
                  >
                    Upgrade to Pro
                  </SubmitButton>
                </form>
              ))}
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-500"
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
            {org.ai_messages_used} / {org.ai_messages_limit} AI messages used
          </p>
        </section>

        {/* Team */}
        <section className="rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <h2 className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
            Team ({members.length})
          </h2>
          <ul className="divide-y divide-gray-200 dark:divide-gray-800">
            {members.map((m) => (
              <li
                key={m.user_id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span className="text-gray-900 dark:text-gray-100">
                  {m.profiles?.email ?? m.user_id}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs capitalize text-gray-500 dark:text-gray-400">
                    {m.role}
                  </span>
                  {isAdmin && m.role !== "owner" && (
                    <form action={removeMember}>
                      <input type="hidden" name="orgId" value={org.id} />
                      <input type="hidden" name="userId" value={m.user_id} />
                      <SubmitButton variant="danger-link" pendingText="Removing…">
                        Remove
                      </SubmitButton>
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
                className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-gray-400"
              />
              <SubmitButton variant="neutral" pendingText="Adding…">
                Add
              </SubmitButton>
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
