"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {} as { error?: string });
  return (
    <form action={action} className="mt-6 space-y-3">
      <input name="passcode" type="password" autoFocus required className="input" placeholder="Passcode" />
      {state?.error && <p className="text-sm text-red">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Checking…" : "Enter"}
      </button>
    </form>
  );
}
