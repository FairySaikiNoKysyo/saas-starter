import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Header from "@/components/Header";
import SubmitButton from "@/components/SubmitButton";
import { createOrg } from "./actions";

type OrgRow = {
  role: string;
  orgs: { id: string; name: string; plan: string } | null;
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // The user's orgs, read through RLS: "members read memberships" + "members
  // read orgs" only expose rows for orgs this user actually belongs to.
  const { data } = await supabase
    .from("memberships")
    .select("role, orgs(id, name, plan)")
    .eq("user_id", user.id)
    .order("created_at");
  const rows = (data ?? []) as unknown as OrgRow[];

  return (
    <>
      <Header email={user.email ?? ""} />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Your organizations
        </h1>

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

        {/* Org list */}
        <section className="rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          {rows.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              No organizations yet — create your first one below.
            </p>
          ) : (
            <ul className="divide-y divide-gray-200 dark:divide-gray-800">
              {rows.map((r) =>
                r.orgs ? (
                  <li key={r.orgs.id}>
                    <Link
                      href={`/org/${r.orgs.id}`}
                      className="-mx-4 flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60"
                    >
                      <span className="font-medium text-gray-900 dark:text-gray-100">
                        {r.orgs.name}
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                          {r.orgs.plan}
                        </span>
                        <span className="text-xs capitalize text-gray-500 dark:text-gray-400">
                          {r.role}
                        </span>
                      </span>
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </section>

        {/* Create org */}
        <section className="rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <h2 className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
            Create a new organization
          </h2>
          <form action={createOrg} className="flex gap-2">
            <input
              name="name"
              type="text"
              required
              placeholder="Acme Inc."
              className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-gray-400"
            />
            <SubmitButton variant="primary" pendingText="Creating…">
              Create
            </SubmitButton>
          </form>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            You&apos;ll become the owner and can invite teammates, chat with the AI
            assistant, and manage the plan.
          </p>
        </section>
      </main>
    </>
  );
}
