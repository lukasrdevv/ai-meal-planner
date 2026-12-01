import { z } from 'zod';

export const DayEnum = z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
export type Day = z.infer<typeof DayEnum>;

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  createdAt: z.string().datetime().optional(),
});
export type User = z.infer<typeof UserSchema>;

export const MeResponseSchema = z.object({
  user: UserSchema,
});
export type MeResponse = z.infer<typeof MeResponseSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.enum(['up', 'down']),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const DietSchema = z.enum([
  'none',
  'vegetarian',
  'vegan',
  'gluten-free',
  'dairy-free',
  'keto',
]);
export type Diet = z.infer<typeof DietSchema>;

export const SuggestRequestSchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(60)).min(1).max(30),
  diet: DietSchema.default('none'),
  maxCookTimeMinutes: z.number().int().min(5).max(240).optional(),
  servings: z.number().int().min(1).max(12).default(2),
});
export type SuggestRequest = z.infer<typeof SuggestRequestSchema>;

export const MealSuggestionSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().min(1).max(280),
  cookTimeMinutes: z.number().int().min(1).max(240),
  servings: z.number().int().min(1).max(12),
  ingredientsUsed: z.array(z.string().min(1)),
  missingIngredients: z.array(z.string().min(1)),
  steps: z.array(z.string().min(1)).min(2).max(10),
});
export type MealSuggestion = z.infer<typeof MealSuggestionSchema>;

export const SuggestResponseSchema = z.object({
  suggestions: z.array(MealSuggestionSchema).length(3),
});
export type SuggestResponse = z.infer<typeof SuggestResponseSchema>;

export const SaveMealRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  steps: z.array(z.string().trim().min(1)).min(1).max(20),
  timeMinutes: z.number().int().min(1).max(240),
  ingredients: z.array(z.string().trim().min(1)).min(1).max(60),
});
export type SaveMealRequest = z.infer<typeof SaveMealRequestSchema>;

export const SavedMealSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  steps: z.array(z.string().min(1)),
  timeMinutes: z.number().int().min(1),
  ingredients: z.array(z.string().min(1)),
  createdAt: z.string().datetime(),
});
export type SavedMeal = z.infer<typeof SavedMealSchema>;

export const SaveMealResponseSchema = z.object({
  meal: SavedMealSchema,
});
export type SaveMealResponse = z.infer<typeof SaveMealResponseSchema>;

export const MealsResponseSchema = z.object({
  meals: z.array(SavedMealSchema),
});
export type MealsResponse = z.infer<typeof MealsResponseSchema>;
