'use client';

import React, { useState } from 'react';
import { Button, ErrorMessage } from '@threebugs/ui';
import { useEnterCode } from '../hooks/use-two-factor';
import { CodeField } from './code-field';

/** The second step of the login, for people who turned on two-factor login. */
export function LoginCodeForm() {
  const enter = useEnterCode();
  const [code, setCode] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    enter.mutate(code);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ErrorMessage error={enter.error} />
      <CodeField value={code} onChange={setCode} />
      <Button type="submit" isLoading={enter.isPending} className="w-full">
        Sign in
      </Button>
      <p className="text-center text-sm text-text-muted">
        {/* A full page load, so that nothing of the first step stays. */}
        <a href="/login" className="inline-block py-2 font-medium text-brand-orange hover:underline">
          Start again
        </a>
      </p>
    </form>
  );
}
