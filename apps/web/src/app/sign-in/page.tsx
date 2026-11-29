import Link from 'next/link';
import { SignInForm } from '@/components/sign-in-form';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/');
  }

  const params = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-2">
        <Link href="/" className="text-sm font-medium text-accent hover:underline">
          AI Meal Planner
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted">We&apos;ll email you a one-time magic link. No password.</p>
      </div>

      {params.error ? (
        <p className="text-sm text-red-700">Auth failed. Request a new magic link.</p>
      ) : null}

      <SignInForm />
    </main>
  );
}
