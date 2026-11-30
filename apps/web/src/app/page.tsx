import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { SuggestWorkspace } from '@/components/suggest-workspace';
import { SignOutButton } from '@/components/sign-out-button';
import { createClient } from '@/lib/supabase/server';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <p className="text-sm font-medium tracking-wide text-accent uppercase">AI Meal Planner</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Plan meals without the weekly scramble.
          </h1>
          <p className="max-w-xl text-base text-muted">
            Sign in, list what you already have, and get three practical meal ideas with steps and
            a clear missing-ingredients list.
          </p>
        </div>

        {user ? (
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <p className="text-sm text-foreground">
              Signed in as <span className="font-medium">{user.email}</span>
            </p>
            <SignOutButton />
          </div>
        ) : null}
      </header>

      {user ? (
        <SuggestWorkspace />
      ) : (
        <div>
          <Button asChild>
            <Link href="/sign-in">Sign in with magic link</Link>
          </Button>
        </div>
      )}
    </main>
  );
}
