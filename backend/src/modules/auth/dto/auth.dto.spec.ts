import { RegisterSchema } from './auth.dto';

describe('Public registration', () => {
  const data = {
    name: 'Demo Employee',
    email: 'employee@example.test',
    password: 'ExamplePass123!',
    team: 'FULL_STACK_DEVELOPER',
  };

  it('accepts employees only and defaults to employee', () => {
    expect(RegisterSchema.parse(data).role).toBe('EMPLOYEE');
    expect(RegisterSchema.safeParse({ ...data, role: 'EMPLOYEE' }).success).toBe(true);
    expect(RegisterSchema.safeParse({ ...data, role: 'MANAGER' }).success).toBe(false);
  });

  it('requires a valid employee team', () => {
    expect(RegisterSchema.safeParse({ ...data, team: undefined }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...data, team: 'GENERAL' }).success).toBe(false);
  });
});
