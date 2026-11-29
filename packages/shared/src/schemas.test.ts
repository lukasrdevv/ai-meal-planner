import { describe, expect, it } from 'vitest';
import { DayEnum, UserSchema } from './schemas.js';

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
