import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <div className="eyebrow">Road to Google</div>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-mute">Enter your passcode.</p>
      <LoginForm />
    </main>
  );
}
