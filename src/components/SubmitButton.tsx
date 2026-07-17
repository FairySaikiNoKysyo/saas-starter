"use client";

import { useFormStatus } from "react-dom";
import Spinner from "./Spinner";

type Variant = "primary" | "secondary" | "neutral" | "danger-link";

const VARIANTS: Record<Variant, string> = {
  primary:
    "rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700",
  secondary:
    "rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-800",
  neutral:
    "rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200",
  "danger-link":
    "text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300",
};

// A submit button that reflects the enclosing <form>'s pending state (via
// useFormStatus): shows a spinner and disables itself while the server action
// runs, so the user always sees that something is happening.
export default function SubmitButton({
  children,
  variant = "primary",
  className = "",
  pendingText,
  formAction,
}: {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
  pendingText?: string;
  // Optional per-button server action (a <form> can host several submit
  // buttons, e.g. Log in / Sign up).
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      formAction={formAction}
      className={`inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
    >
      {pending && <Spinner />}
      <span>{pending && pendingText ? pendingText : children}</span>
    </button>
  );
}
