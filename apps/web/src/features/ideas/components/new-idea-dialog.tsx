'use client';

import React, { useState } from 'react';
import { Button, Dialog, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useCreateIdea, useIdeas } from '../hooks/use-ideas';

// Short words such as "the" say nothing about the idea.
const toWords = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu));

export function NewIdeaDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateIdea();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const { data: ideas = [] } = useIdeas('');
  const words = [...toWords(title)];
  const similar = ideas
    .map((idea) => {
      const others = toWords(idea.title);
      return { ...idea, shared: words.filter((word) => others.has(word)).length };
    })
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, 3);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    create.mutate({ title, description: description.trim() || undefined }, { onSuccess: onClose });
  };

  return (
    <Dialog title="New idea" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Your idea in a few words">
          <input
            required
            pattern=".*\S.*"
            title="Write a few words"
            maxLength={120}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={inputStyles}
          />
        </Field>
        {similar.length > 0 && (
          <div role="status" className="border-l-2 border-brand-orange pl-3 text-sm">
            <p className="text-text-muted">Already there? Vote for it instead:</p>
            <ul>
              {similar.map((idea) => (
                <li key={idea.id} className="break-words">{idea.title}</li>
              ))}
            </ul>
          </div>
        )}
        <Field label="What would it help with?">
          <textarea
            rows={4}
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={inputStyles}
          />
        </Field>
        <p className="text-xs text-text-muted">
          Everyone in the studio and all of its clients can read this. Only the studio sees that it is from you.
        </p>
        <ErrorMessage error={create.error} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={create.isPending}>
            Add idea
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
