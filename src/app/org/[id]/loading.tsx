import Spinner from "@/components/Spinner";

// Shown instantly by the App Router while the org workspace server component
// fetches its data, so navigation never feels frozen.
export default function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
        <Spinner className="h-5 w-5" />
        <span>Loading workspace…</span>
      </div>
    </main>
  );
}
