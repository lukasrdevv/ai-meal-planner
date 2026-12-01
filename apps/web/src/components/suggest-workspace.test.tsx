import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SuggestResponse } from '@ai-meal-planner/shared';
import { SuggestWorkspace } from './suggest-workspace';

const mockSuggestions: SuggestResponse = {
  suggestions: [
    {
      name: 'Garlic chicken bowl',
      description: 'Simple skillet chicken over rice with broccoli.',
      cookTimeMinutes: 25,
      servings: 2,
      ingredientsUsed: ['chicken', 'rice', 'broccoli', 'garlic'],
      missingIngredients: ['soy sauce'],
      steps: ['Cook the rice.', 'Sear chicken with garlic, then add broccoli.'],
    },
    {
      name: 'Lemon garlic chicken',
      description: 'Bright pan sauce with tender chicken and greens.',
      cookTimeMinutes: 30,
      servings: 2,
      ingredientsUsed: ['chicken', 'garlic', 'broccoli'],
      missingIngredients: ['lemon'],
      steps: ['Season chicken.', 'Pan-sear and finish with garlic and lemon.'],
    },
    {
      name: 'Broccoli fried rice',
      description: 'Crisp broccoli tossed with garlicky rice.',
      cookTimeMinutes: 20,
      servings: 2,
      ingredientsUsed: ['rice', 'broccoli', 'garlic'],
      missingIngredients: ['eggs'],
      steps: ['Stir-fry garlic and broccoli.', 'Add rice and toss until hot.'],
    },
  ],
};

function mockFetchRouter(handlers: {
  suggest?: () => Promise<Response> | Response;
  mealsGet?: () => Promise<Response> | Response;
  mealsPost?: () => Promise<Response> | Response;
}) {
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();

    if (url.includes('/api/suggest') && method === 'POST') {
      return handlers.suggest
        ? handlers.suggest()
        : new Response(JSON.stringify(mockSuggestions), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
    }

    if (url.includes('/api/meals') && method === 'POST') {
      return handlers.mealsPost
        ? handlers.mealsPost()
        : new Response(
            JSON.stringify({
              meal: {
                id: '660e8400-e29b-41d4-a716-446655440000',
                name: 'Garlic chicken bowl',
                steps: ['Cook the rice.', 'Sear chicken with garlic.'],
                timeMinutes: 25,
                ingredients: ['chicken', 'rice', 'garlic'],
                createdAt: '2024-02-01T00:00:00.000Z',
              },
            }),
            { status: 201, headers: { 'content-type': 'application/json' } },
          );
    }

    if (url.includes('/api/meals')) {
      return handlers.mealsGet
        ? handlers.mealsGet()
        : new Response(JSON.stringify({ meals: [] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
    }

    throw new Error(`Unhandled fetch: ${method} ${url}`);
  });
}

describe('SuggestWorkspace', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    mockFetchRouter({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the suggest form', async () => {
    render(<SuggestWorkspace />);

    expect(
      screen.getByRole('heading', { name: /what's in your kitchen/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/ingredients/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^suggest meals$/i })).toBeDisabled();
    expect(await screen.findByRole('heading', { name: /saved meals/i })).toBeInTheDocument();
  });

  it('validates empty input by keeping submit disabled', async () => {
    const user = userEvent.setup();
    render(<SuggestWorkspace />);
    await screen.findByRole('heading', { name: /saved meals/i });

    const submit = screen.getByRole('button', { name: /^suggest meals$/i });
    expect(submit).toBeDisabled();

    await user.click(submit);
    expect(
      vi.mocked(fetch).mock.calls.some(([url, init]) => {
        return String(url).includes('/api/suggest') && (init?.method ?? 'GET') === 'POST';
      }),
    ).toBe(false);
    expect(screen.queryByText(/check your ingredients/i)).not.toBeInTheDocument();
  });

  it('shows a loading state while the API request is in flight', async () => {
    const user = userEvent.setup();
    let resolveSuggest: ((value: Response) => void) | undefined;
    mockFetchRouter({
      suggest: () =>
        new Promise<Response>((resolve) => {
          resolveSuggest = resolve;
        }),
    });

    render(<SuggestWorkspace />);
    await screen.findByRole('heading', { name: /saved meals/i });
    await user.type(screen.getByLabelText(/ingredients/i), 'eggs');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /^suggest meals$/i }));

    expect(screen.getByRole('button', { name: /generating/i })).toBeDisabled();
    expect(document.querySelector('[aria-hidden="true"]')).toBeTruthy();

    resolveSuggest?.(
      new Response(JSON.stringify(mockSuggestions), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Garlic chicken bowl')).toBeInTheDocument();
    });
  });

  it('shows an error state when the API fails', async () => {
    const user = userEvent.setup();
    mockFetchRouter({
      suggest: () =>
        new Response(JSON.stringify({ error: 'Failed to generate meal suggestions' }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        }),
    });

    render(<SuggestWorkspace />);
    await screen.findByRole('heading', { name: /saved meals/i });
    const input = screen.getByLabelText(/ingredients/i);
    await user.type(input, 'chicken');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /^suggest meals$/i }));

    expect(await screen.findByText('Failed to generate meal suggestions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByText('Garlic chicken bowl')).not.toBeInTheDocument();
  });

  it('shows meal results when the API succeeds', async () => {
    const user = userEvent.setup();
    render(<SuggestWorkspace />);
    await screen.findByRole('heading', { name: /saved meals/i });
    const input = screen.getByLabelText(/ingredients/i);
    await user.type(input, 'chicken');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /^suggest meals$/i }));

    expect(await screen.findByText('Garlic chicken bowl')).toBeInTheDocument();
    expect(screen.getByText('Lemon garlic chicken')).toBeInTheDocument();
    expect(screen.getByText('Broccoli fried rice')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      '/api/suggest',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('saves a suggestion and refreshes the saved meals list', async () => {
    const user = userEvent.setup();
    let mealsListCalls = 0;
    mockFetchRouter({
      mealsGet: () => {
        mealsListCalls += 1;
        if (mealsListCalls === 1) {
          return new Response(JSON.stringify({ meals: [] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            meals: [
              {
                id: '660e8400-e29b-41d4-a716-446655440000',
                name: 'Garlic chicken bowl',
                steps: ['Cook the rice.', 'Sear chicken with garlic.'],
                timeMinutes: 25,
                ingredients: ['chicken', 'rice', 'garlic'],
                createdAt: '2024-02-01T00:00:00.000Z',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });

    render(<SuggestWorkspace />);
    expect(await screen.findByText(/no saved meals yet/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/ingredients/i);
    await user.type(input, 'chicken');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /^suggest meals$/i }));
    expect(await screen.findByText('Garlic chicken bowl')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /^save meal$/i })[0]!);

    expect(await screen.findByText(/saved .garlic chicken bowl./i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/chicken, rice, garlic/i)).toBeInTheDocument();
    });
  });
});
