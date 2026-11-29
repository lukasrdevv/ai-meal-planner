'use client';

import { useEffect, useState } from 'react';
import type { MeResponse } from '@ai-meal-planner/shared';
import { MeResponseSchema } from '@ai-meal-planner/shared';

export function MePanel() {
  const [data, setData] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch('/api/me');
        if (!res.ok) {
          throw new Error(`GET /api/me failed (${res.status})`);
        }
        const json: unknown = await res.json();
        const parsed = MeResponseSchema.parse(json);
        if (!cancelled) {
          setData(parsed);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load /me');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-muted">Checking session via GET /api/me…</p>;
  }

  if (error) {
    return <p className="text-sm text-red-700">{error}</p>;
  }

  if (!data) {
    return null;
  }

  return (
    <div className="rounded-md border border-neutral-200 bg-white/70 p-4 text-sm">
      <p className="font-medium">Authenticated via protected API</p>
      <p className="mt-2 text-muted">Email: {data.user.email}</p>
      <p className="text-muted">User id: {data.user.id}</p>
    </div>
  );
}
