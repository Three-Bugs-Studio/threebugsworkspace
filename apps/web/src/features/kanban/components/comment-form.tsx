'use client';

import React, { useRef, useState } from 'react';
import { ProjectPersonDto } from '@threebugs/types';
import { Button, ErrorMessage, inputStyles } from '@threebugs/ui';
import { useSaveComment } from '../hooks/use-tasks';

interface CommentFormProps {
  projectId: string;
  taskId: string;
  /** The comment to edit. Leave out to add one. */
  comment?: { id: string; body: string };
  /** Who can be mentioned. */
  people: ProjectPersonDto[];
  onDone?: () => void;
}

export function CommentForm({ projectId, taskId, comment, people, onDone }: CommentFormProps) {
  const save = useSaveComment(projectId, taskId, comment?.id);
  const input = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState(comment?.body ?? '');
  // What is typed after an @, up to the cursor.
  const [query, setQuery] = useState<string | null>(null);
  const matches =
    query === null ? [] : people.filter(({ name }) => name.toLowerCase().startsWith(query.toLowerCase())).slice(0, 5);

  const handleChange = ({ target }: React.ChangeEvent<HTMLTextAreaElement>) => {
    setBody(target.value);
    setQuery(/(?:^|\s)@([^@\n]{0,40})$/.exec(target.value.slice(0, target.selectionStart))?.[1] ?? null);
  };

  const mention = (name: string) => {
    const end = input.current?.selectionStart ?? body.length;
    const start = end - (query?.length ?? 0);
    setBody(`${body.slice(0, start)}${name} ${body.slice(end)}`);
    setQuery(null);
    input.current?.focus();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate(body, {
      onSuccess: () => {
        setBody('');
        setQuery(null);
        onDone?.();
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        ref={input}
        rows={3}
        maxLength={5000}
        value={body}
        onChange={handleChange}
        aria-label={comment ? 'Edit comment' : 'New comment'}
        placeholder="Write a comment. Markdown works, and @name tells someone."
        className={inputStyles}
      />
      {matches.length > 0 && (
        <div role="group" aria-label="Mention someone" className="flex flex-wrap gap-2">
          {matches.map(({ id, name }) => (
            <Button
              key={id}
              type="button"
              variant="secondary"
              size="sm"
              className="normal-case"
              onClick={() => mention(name)}
            >
              @{name}
            </Button>
          ))}
        </div>
      )}
      <ErrorMessage error={save.error} />
      <div className="flex justify-end gap-3">
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={save.isPending || !body.trim()}>
          {comment ? 'Save comment' : 'Comment'}
        </Button>
      </div>
    </form>
  );
}
