import { removePersonalData, toSafeEvent } from '@threebugs/utils';

describe('error reports', () => {
  it('lose email addresses, the end of addresses, and secrets', () => {
    const token = 'a1'.repeat(24);
    expect(removePersonalData(`550 no mailbox <ann.lee+x@example.com>`)).toBe('550 no mailbox <[email]>');
    expect(removePersonalData(`GET https://app.example.com/reset-password?token=${token} failed`)).toBe(
      'GET https://app.example.com/reset-password?[removed] failed',
    );
    expect(removePersonalData(`Bad key ${token}`)).toBe('Bad key [secret]');
    expect(removePersonalData('Task 0b9f4c0e-8a8d-4d0c-9d38-0f6c1c1f2a11 is gone. Why?')).toBe(
      'Task 0b9f4c0e-8a8d-4d0c-9d38-0f6c1c1f2a11 is gone. Why?',
    );
  });

  it('keep the reason of a database error, but not the data', () => {
    const message = 'Invalid `prisma.user.create()` invocation in\nC:\\api\\main.js:1:2\n\n  data: { name: "Ann Lee" }\n\nUnique constraint failed on the fields: (`email`)';
    expect(removePersonalData(message)).toBe('Unique constraint failed on the fields: (`email`)');
  });

  it('keep only the allowed parts', () => {
    const frames = [{ filename: 'https://app.example.com/invite?token=abc', lineno: 3 }];
    const event = {
      exception: { values: [{ type: 'Error', value: 'to ann@example.com', stacktrace: { frames } }] },
      user: { id: 'user-1' },
      request: { cookies: 'access_token=abc' },
      breadcrumbs: [{ message: 'typed something' }],
      extra: { body: 'a message' },
    };
    expect(toSafeEvent(event)).toEqual({
      exception: {
        values: [{ type: 'Error', value: 'to [email]', stacktrace: { frames: [{ filename: 'https://app.example.com/invite?[removed]', lineno: 3 }] } }],
      },
      user: { id: 'user-1' },
    });
  });
});
