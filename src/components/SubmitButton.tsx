"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "btn", pendingText, title }: { children: React.ReactNode; className?: string; pendingText?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} title={title}>
      {pending ? (pendingText ?? "Working…") : children}
    </button>
  );
}
