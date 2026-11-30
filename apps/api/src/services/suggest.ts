import OpenAI from 'openai';
import {
  SuggestResponseSchema,
  type SuggestRequest,
  type SuggestResponse,
} from '@ai-meal-planner/shared';
import type { Env } from '../env.js';

export type MealSuggester = (input: SuggestRequest) => Promise<SuggestResponse>;

export class SuggestError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'SuggestError';
  }
}

function buildPrompt(input: SuggestRequest): string {
  const lines = [
    'Suggest exactly 3 distinct meals based on the ingredients and constraints.',
    'Prefer using the provided ingredients; list anything else needed under missingIngredients.',
    'Return a single JSON object with this shape:',
    '{',
    '  "suggestions": [',
    '    {',
    '      "name": string,',
    '      "description": string,',
    '      "cookTimeMinutes": number,',
    '      "servings": number,',
    '      "ingredientsUsed": string[],',
    '      "missingIngredients": string[],',
    '      "steps": string[] // 2 to 10 steps',
    '    }',
    '  ]',
    '}',
    '',
    `Ingredients on hand: ${input.ingredients.join(', ')}`,
    `Diet: ${input.diet}`,
    `Servings: ${input.servings}`,
  ];

  if (input.maxCookTimeMinutes !== undefined) {
    lines.push(`Max cook time (minutes): ${input.maxCookTimeMinutes}`);
  }

  return lines.join('\n');
}

function parseSuggestionPayload(content: string): SuggestResponse {
  let json: unknown;
  try {
    json = JSON.parse(content) as unknown;
  } catch (cause) {
    throw new SuggestError('LLM returned malformed JSON', { cause });
  }

  const parsed = SuggestResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new SuggestError('LLM returned invalid suggestion payload', {
      cause: parsed.error,
    });
  }

  return parsed.data;
}

export function createOpenAIMealSuggester(env: Env): MealSuggester {
  if (!env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is required to generate meal suggestions');
  }

  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    ...(env.OPENAI_BASE_URL ? { baseURL: env.OPENAI_BASE_URL } : {}),
  });
  const model = env.OPENAI_MODEL;

  return async (input) => {
    let lastError: unknown;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const completion = await client.chat.completions.create({
          model,
          temperature: 0.7,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are a helpful cooking assistant. Always respond with valid JSON only, matching the requested schema exactly (3 suggestions).',
            },
            {
              role: 'user',
              content: buildPrompt(input),
            },
          ],
        });

        const content = completion.choices[0]?.message?.content;
        if (!content) {
          throw new SuggestError('LLM returned an empty response');
        }

        return parseSuggestionPayload(content);
      } catch (error) {
        lastError = error;
        const retryable =
          error instanceof SuggestError ||
          error instanceof SyntaxError ||
          (typeof error === 'object' &&
            error !== null &&
            'name' in error &&
            (error as { name: string }).name === 'ZodError');

        if (!retryable || attempt === 1) {
          break;
        }
      }
    }

    throw new SuggestError('Failed to generate meal suggestions', {
      cause: lastError,
    });
  };
}
