import { validateEnvironment } from './env';

describe('Database configuration', () => {
  const base = {
    JWT_SECRET: 'x'.repeat(32),
    SWAGGER_PASSWORD: 'test-password',
    RESEND_API_KEY: 'test-key',
    DATABASE_URL: 'postgresql://localhost/db',
    REDIS_URL: 'redis://localhost:6379',
  };

  it('preserves the local configuration', () => {
    expect(validateEnvironment(base).REDIS_URL).toEqual(base.REDIS_URL);
  });

  it('uses the replacement Redis connection when configured', () => {
    expect(
      validateEnvironment({ ...base, STANDUP_REDIS_URL: 'rediss://redis.example.test:6379' })
        .REDIS_URL,
    ).toBe('rediss://redis.example.test:6379');
  });

  it('accepts the Neon integration connection name', () => {
    const { DATABASE_URL, ...rest } = base;
    expect(validateEnvironment({ ...rest, DATABASE_POSTGRES_URL: DATABASE_URL }).DATABASE_URL).toBe(
      DATABASE_URL,
    );
  });
});
