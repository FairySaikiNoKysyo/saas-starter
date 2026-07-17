import Link from "next/link";
import { signout } from "@/app/login/actions";
import SubmitButton from "./SubmitButton";

export default function Header({ email }: { email: string }) {
  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3 dark:border-gray-800 dark:bg-gray-950">
      <Link
        href="/"
        className="font-semibold text-gray-900 dark:text-gray-100"
      >
        Team SaaS Starter
      </Link>
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-600 dark:text-gray-400">{email}</span>
        <form action={signout}>
          <SubmitButton variant="secondary" className="px-3 py-1" pendingText="Signing out…">
            Sign out
          </SubmitButton>
        </form>
      </div>
    </header>
  );
}
