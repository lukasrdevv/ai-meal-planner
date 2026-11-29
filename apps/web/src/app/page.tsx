import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { MePanel } from '@/components/me-panel';
import { SignOutButton } from '@/components/sign-out-button';
import { createClient } from '@/lib/supabase/server';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-10 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm font-medium tracking-wide text-accent uppercase">AI Meal Planner</p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Plan meals without the weekly scramble.
        </h1>
        <p className="max-w-xl text-base text-muted">
          Open-source meal planning with auth, a typed API, and Postgres — meal generation comes next.
        </p>
      </div>

      {user ? (
        <div className="space-y-4">
          <p className="text-sm text-foreground">
            Signed in as <span className="font-medium">{user.email}</span>
          </p>
          <MePanel />
          <SignOutButton />
        </div>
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
