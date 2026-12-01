'use client';

import { useMemo, useState } from 'react';
import {
  DietSchema,
  SaveMealRequestSchema,
  SaveMealResponseSchema,
  SuggestRequestSchema,
  SuggestResponseSchema,
  type Diet,
  type MealSuggestion,
  type SuggestResponse,
} from '@ai-meal-planner/shared';
import { SavedMeals } from '@/components/saved-meals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const EXAMPLE_INGREDIENTS = [
  'chicken thighs',
  'rice',
  'broccoli',
  'garlic',
  'olive oil',
  'soy sauce',
  'eggs',
];

const DIET_OPTIONS = DietSchema.options;

function normalizeIngredient(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function parseIngredientDraft(draft: string): string[] {
  return draft
    .split(',')
    .map(normalizeIngredient)
    .filter((part) => part.length > 0);
}

export function SuggestWorkspace() {
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [diet, setDiet] = useState<Diet>('none');
  const [maxCookTimeMinutes, setMaxCookTimeMinutes] = useState('');
  const [servings, setServings] = useState('2');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SuggestResponse | null>(null);
  const [savedRefreshKey, setSavedRefreshKey] = useState(0);
  const [savingName, setSavingName] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const canSubmit = ingredients.length > 0 && !loading;

  const dietLabel = useMemo(() => {
    return DIET_OPTIONS.map((value) => ({
      value,
      label: value === 'none' ? 'No restriction' : value,
    }));
  }, []);

  function addIngredients(values: string[]) {
    setIngredients((current) => {
      const next = [...current];
      for (const value of values) {
        const normalized = normalizeIngredient(value).slice(0, 60);
        if (!normalized) continue;
        if (next.some((item) => item.toLowerCase() === normalized.toLowerCase())) {
          continue;
        }
        if (next.length >= 30) break;
        next.push(normalized);
      }
      return next;
    });
  }

  function commitDraft() {
    const parts = parseIngredientDraft(draft);
    if (parts.length === 0) return;
    addIngredients(parts);
    setDraft('');
  }

  function removeIngredient(value: string) {
    setIngredients((current) => current.filter((item) => item !== value));
  }

  function onDraftKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitDraft();
    } else if (event.key === 'Backspace' && draft.length === 0 && ingredients.length > 0) {
      removeIngredient(ingredients[ingredients.length - 1]!);
    }
  }

  async function saveSuggestion(suggestion: MealSuggestion) {
    setSaveMessage(null);
    setSavingName(suggestion.name);

    const payload = {
      name: suggestion.name,
      steps: suggestion.steps,
      timeMinutes: suggestion.cookTimeMinutes,
      ingredients: [...suggestion.ingredientsUsed, ...suggestion.missingIngredients],
    };
    const parsedRequest = SaveMealRequestSchema.safeParse(payload);
    if (!parsedRequest.success) {
      setSavingName(null);
      setSaveMessage('Could not save that meal. Try another suggestion.');
      return;
    }

    try {
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(parsedRequest.data),
      });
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
      SaveMealResponseSchema.parse(json);
      setSaveMessage(`Saved “${suggestion.name}”.`);
      setSavedRefreshKey((value) => value + 1);
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to save meal');
    } finally {
      setSavingName(null);
    }
  }

  async function generateSuggestions() {
    setError(null);
    setSaveMessage(null);
    setLoading(true);

    const payload = {
      ingredients,
      diet,
      servings: Number(servings),
      ...(maxCookTimeMinutes.trim()
        ? { maxCookTimeMinutes: Number(maxCookTimeMinutes) }
        : {}),
    };

    const parsedRequest = SuggestRequestSchema.safeParse(payload);
    if (!parsedRequest.success) {
      setLoading(false);
      setError('Check your ingredients and filters, then try again.');
      return;
    }

    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(parsedRequest.data),
      });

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

      const parsed = SuggestResponseSchema.parse(json);
      setResult(parsed);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Failed to generate suggestions');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          What&apos;s in your kitchen?
        </h2>
        <p className="max-w-2xl text-sm text-muted">
          Add ingredients, set optional filters, and get three meal ideas tailored to what you
          already have.
        </p>
      </div>

      <div className="space-y-6 rounded-xl border border-neutral-200/80 bg-white/70 p-5 shadow-sm backdrop-blur-sm sm:p-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="ingredient-input">Ingredients</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIngredients([]);
                addIngredients(EXAMPLE_INGREDIENTS);
                setDraft('');
              }}
            >
              Try example ingredients
            </Button>
          </div>

          <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-md border border-neutral-300 bg-white px-2 py-2 focus-within:ring-2 focus-within:ring-neutral-400">
            {ingredients.map((ingredient) => (
              <span
                key={ingredient}
                className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-1 text-sm text-foreground"
              >
                {ingredient}
                <button
                  type="button"
                  aria-label={`Remove ${ingredient}`}
                  className="rounded px-1 text-muted hover:bg-accent/15 hover:text-foreground"
                  onClick={() => removeIngredient(ingredient)}
                >
                  ×
                </button>
              </span>
            ))}
            <Input
              id="ingredient-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onDraftKeyDown}
              onBlur={commitDraft}
              placeholder={
                ingredients.length === 0
                  ? 'Type an ingredient, then Enter or comma'
                  : 'Add another…'
              }
              className="h-8 min-w-[12rem] flex-1 border-0 bg-transparent px-2 shadow-none focus-visible:ring-0"
            />
          </div>
          <p className="text-xs text-muted">
            {ingredients.length}/30 ingredients · press Enter or comma to add
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="diet">Diet</Label>
            <select
              id="diet"
              value={diet}
              onChange={(event) => setDiet(event.target.value as Diet)}
              className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm outline-none ring-neutral-400 focus:ring-2"
            >
              {dietLabel.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="max-cook-time">Max cook time (min)</Label>
            <Input
              id="max-cook-time"
              type="number"
              inputMode="numeric"
              min={5}
              max={240}
              placeholder="Optional"
              value={maxCookTimeMinutes}
              onChange={(event) => setMaxCookTimeMinutes(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="servings">Servings</Label>
            <Input
              id="servings"
              type="number"
              inputMode="numeric"
              min={1}
              max={12}
              value={servings}
              onChange={(event) => setServings(event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" disabled={!canSubmit} onClick={() => void generateSuggestions()}>
            {loading ? 'Generating…' : 'Suggest meals'}
          </Button>
          {ingredients.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setIngredients([]);
                setDraft('');
                setResult(null);
                setError(null);
              }}
            >
              Clear ingredients
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={!canSubmit}
            onClick={() => void generateSuggestions()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? <SuggestionSkeleton /> : null}

      {saveMessage ? <p className="text-sm text-muted">{saveMessage}</p> : null}

      {!loading && result ? (
        <div className="grid gap-4 md:grid-cols-3">
          {result.suggestions.map((suggestion) => (
            <MealCard
              key={suggestion.name}
              suggestion={suggestion}
              saving={savingName === suggestion.name}
              onSave={() => void saveSuggestion(suggestion)}
            />
          ))}
        </div>
      ) : null}

      <SavedMeals refreshKey={savedRefreshKey} />
    </section>
  );
}

function SuggestionSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse space-y-3 rounded-xl border border-neutral-200 bg-white/60 p-5"
        >
          <div className="h-5 w-2/3 rounded bg-neutral-200" />
          <div className="h-16 rounded bg-neutral-100" />
          <div className="h-4 w-1/2 rounded bg-neutral-100" />
          <div className="h-20 rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  );
}

function MealCard({
  suggestion,
  saving,
  onSave,
}: {
  suggestion: MealSuggestion;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-neutral-200 bg-white/80 p-5 shadow-sm">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">{suggestion.name}</h3>
        <p className="text-sm text-muted">{suggestion.description}</p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-foreground">
        <span className="rounded-md bg-neutral-100 px-2 py-1">
          {suggestion.cookTimeMinutes} min
        </span>
        <span className="rounded-md bg-neutral-100 px-2 py-1">
          {suggestion.servings} serving{suggestion.servings === 1 ? '' : 's'}
        </span>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Uses</p>
        <ul className="flex flex-wrap gap-1.5">
          {suggestion.ingredientsUsed.map((item) => (
            <li
              key={item}
              className="rounded-md bg-accent/10 px-2 py-1 text-xs text-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
      </div>

      {suggestion.missingIngredients.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-800">
            Missing
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {suggestion.missingIngredients.map((item) => (
              <li
                key={item}
                className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-950"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-accent">You already have everything for this one.</p>
      )}

      <ol className="space-y-2 border-t border-neutral-100 pt-4 text-sm text-foreground">
        {suggestion.steps.map((step, index) => (
          <li key={`${suggestion.name}-step-${index}`} className="flex gap-2">
            <span className="mt-0.5 font-medium text-muted">{index + 1}.</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <Button
        type="button"
        variant="outline"
        className="mt-auto"
        disabled={saving}
        onClick={onSave}
      >
        {saving ? 'Saving…' : 'Save meal'}
      </Button>
    </article>
  );
}
