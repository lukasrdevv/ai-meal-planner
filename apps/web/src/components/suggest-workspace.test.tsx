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

describe('SuggestWorkspace', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the suggest form', () => {
    render(<SuggestWorkspace />);

    expect(
      screen.getByRole('heading', { name: /what's in your kitchen/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/ingredients/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^suggest meals$/i })).toBeDisabled();
  });

  it('validates empty input by keeping submit disabled', async () => {
    const user = userEvent.setup();
    render(<SuggestWorkspace />);

    const submit = screen.getByRole('button', { name: /^suggest meals$/i });
    expect(submit).toBeDisabled();

    await user.click(submit);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/check your ingredients/i)).not.toBeInTheDocument();
  });

  it('shows a loading state while the API request is in flight', async () => {
    const user = userEvent.setup();
    let resolveFetch: ((value: Response) => void) | undefined;
    vi.mocked(fetch).mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<SuggestWorkspace />);
    const input = screen.getByLabelText(/ingredients/i);
    await user.type(input, 'eggs');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /^suggest meals$/i }));

    expect(screen.getByRole('button', { name: /generating/i })).toBeDisabled();
    expect(document.querySelector('[aria-hidden="true"]')).toBeTruthy();

    resolveFetch?.(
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
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: 'Failed to generate meal suggestions' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      }),
    );

    render(<SuggestWorkspace />);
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
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify(mockSuggestions), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    render(<SuggestWorkspace />);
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
});
