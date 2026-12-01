'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  MealsResponseSchema,
  type SavedMeal,
} from '@ai-meal-planner/shared';

export function SavedMeals({ refreshKey = 0 }: { refreshKey?: number }) {
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/meals');
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          typeof json === 'object' &&
          json !== null &&
          'error' in json &&
          typeof (json as { error: unknown }).error === 'string'
            ? (json as { error: string }).error
            : `Request failed (${res.status})`;
        throw new Error(message);
      }
      const parsed = MealsResponseSchema.parse(json);
      setMeals(parsed.meals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load saved meals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeals();
  }, [loadMeals, refreshKey]);

  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Saved meals</h2>
        <p className="max-w-2xl text-sm text-muted">
          Suggestions you accept are stored for this account so you can revisit them later.
        </p>
      </div>

      {loading ? <p className="text-sm text-muted">Loading saved meals…</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {!loading && !error && meals.length === 0 ? (
        <p className="text-sm text-muted">No saved meals yet. Generate suggestions and save one.</p>
      ) : null}

      {!loading && meals.length > 0 ? (
        <ul className="space-y-3">
          {meals.map((meal) => (
            <li
              key={meal.id}
              className="rounded-xl border border-neutral-200 bg-white/80 px-4 py-3 shadow-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">{meal.name}</h3>
                <p className="text-xs text-muted">{meal.timeMinutes} min</p>
              </div>
              <p className="mt-2 text-sm text-muted">{meal.ingredients.join(', ')}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
