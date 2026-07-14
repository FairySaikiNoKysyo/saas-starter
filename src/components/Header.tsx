import Link from "next/link";
import { signout } from "@/app/login/actions";

export default function Header({ email }: { email: string }) {
  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
      <Link href="/" className="font-semibold text-gray-900">
        Team SaaS Starter
      </Link>
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-500">{email}</span>
        <form action={signout}>
          <button className="rounded-md border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
