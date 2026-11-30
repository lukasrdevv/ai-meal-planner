import { describe, expect, it } from 'vitest';
import {
  DayEnum,
  SuggestRequestSchema,
  SuggestResponseSchema,
  UserSchema,
} from './schemas.js';

describe('DayEnum', () => {
  it('accepts valid weekdays', () => {
    expect(DayEnum.parse('mon')).toBe('mon');
    expect(DayEnum.parse('sun')).toBe('sun');
  });

  it('rejects invalid days', () => {
    expect(() => DayEnum.parse('monday')).toThrow();
  });
});

describe('UserSchema', () => {
  it('parses a valid user', () => {
    const user = UserSchema.parse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'me@example.com',
    });
    expect(user.email).toBe('me@example.com');
  });

  it('rejects an invalid email', () => {
    expect(() =>
      UserSchema.parse({
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'not-an-email',
      }),
    ).toThrow();
  });
});

const validSuggestion = {
  name: 'Garlic chicken stir-fry',
  description: 'Quick weeknight stir-fry with crisp vegetables.',
  cookTimeMinutes: 25,
  servings: 2,
  ingredientsUsed: ['chicken', 'garlic', 'broccoli'],
  missingIngredients: ['soy sauce'],
  steps: ['Prep the vegetables.', 'Stir-fry chicken, then vegetables.'],
};

describe('SuggestRequestSchema', () => {
  it('parses a valid request with defaults', () => {
    const parsed = SuggestRequestSchema.parse({
      ingredients: ['eggs', 'spinach'],
    });
    expect(parsed.diet).toBe('none');
    expect(parsed.servings).toBe(2);
    expect(parsed.ingredients).toEqual(['eggs', 'spinach']);
  });

  it('trims ingredients and accepts optional filters', () => {
    const parsed = SuggestRequestSchema.parse({
      ingredients: ['  rice  ', 'tofu'],
      diet: 'vegan',
      maxCookTimeMinutes: 30,
      servings: 4,
    });
    expect(parsed.ingredients[0]).toBe('rice');
    expect(parsed.diet).toBe('vegan');
    expect(parsed.maxCookTimeMinutes).toBe(30);
    expect(parsed.servings).toBe(4);
  });

  it('rejects an empty ingredients list', () => {
    expect(() => SuggestRequestSchema.parse({ ingredients: [] })).toThrow();
  });

  it('rejects blank ingredient strings', () => {
    expect(() => SuggestRequestSchema.parse({ ingredients: ['   '] })).toThrow();
  });

  it('rejects invalid diet values', () => {
    expect(() =>
      SuggestRequestSchema.parse({
        ingredients: ['eggs'],
        diet: 'paleo',
      }),
    ).toThrow();
  });

  it('rejects out-of-range cook time and servings', () => {
    expect(() =>
      SuggestRequestSchema.parse({
        ingredients: ['eggs'],
        maxCookTimeMinutes: 2,
      }),
    ).toThrow();
    expect(() =>
      SuggestRequestSchema.parse({
        ingredients: ['eggs'],
        servings: 0,
      }),
    ).toThrow();
  });
});

describe('SuggestResponseSchema', () => {
  it('accepts exactly three valid suggestions', () => {
    const parsed = SuggestResponseSchema.parse({
      suggestions: [
        validSuggestion,
        { ...validSuggestion, name: 'Meal two' },
        { ...validSuggestion, name: 'Meal three' },
      ],
    });
    expect(parsed.suggestions).toHaveLength(3);
  });

  it('rejects fewer or more than three suggestions', () => {
    expect(() =>
      SuggestResponseSchema.parse({
        suggestions: [validSuggestion, validSuggestion],
      }),
    ).toThrow();
    expect(() =>
      SuggestResponseSchema.parse({
        suggestions: [
          validSuggestion,
          validSuggestion,
          validSuggestion,
          validSuggestion,
        ],
      }),
    ).toThrow();
  });

  it('rejects suggestions with too few steps', () => {
    expect(() =>
      SuggestResponseSchema.parse({
        suggestions: [
          { ...validSuggestion, steps: ['Only one step'] },
          validSuggestion,
          validSuggestion,
        ],
      }),
    ).toThrow();
  });
});
