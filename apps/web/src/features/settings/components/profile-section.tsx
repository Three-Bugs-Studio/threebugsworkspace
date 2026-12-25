'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ProfileDto } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { FileDrop } from '@/components/file-drop';
import { useUpdateProfile } from '../hooks/use-settings';
import { resizePicture } from '../resize-picture';
import { Section } from './section';
import { TimeZoneSelect } from './time-zone-select';

export function ProfileSection({ me }: { me: ProfileDto }) {
  const update = useUpdateProfile();
  const [name, setName] = useState(me.name);
  const picture = useMutation({
    mutationFn: async (file: File) => update.mutateAsync({ avatarUrl: await resizePicture(file) }),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    update.mutate({ name });
  };

  return (
    <Section title="Profile">
      <ErrorMessage error={picture.error ?? update.error} />
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={me.name} url={me.avatarUrl} className="h-16 w-16 text-xl" />
        <FileDrop label="Choose or drop a picture" onFile={(file) => picture.mutate(file)} />
        {me.avatarUrl && (
          <Button type="button" variant="ghost" size="sm" onClick={() => update.mutate({ avatarUrl: null })}>
            Remove picture
          </Button>
        )}
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Name">
          <input
            required
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputStyles}
          />
        </Field>
        <Button type="submit" size="sm" disabled={!name.trim() || name.trim() === me.name}>
          Save name
        </Button>
      </form>
      <Field label="Your time zone">
        <TimeZoneSelect
          value={me.timezone}
          emptyLabel={`Same as the studio (${me.organization?.timezone?.replaceAll('_', ' ') ?? 'time zone of this device'})`}
          onChange={(timezone) => update.mutate({ timezone })}
        />
      </Field>
    </Section>
  );
}
