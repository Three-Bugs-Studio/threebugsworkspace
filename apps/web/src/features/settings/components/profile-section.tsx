'use client';

import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { ProfileDto } from '@threebugs/types';
import { Button, ErrorMessage, Field } from '@threebugs/ui';
import { Avatar } from '@/components/avatar';
import { FileDrop } from '@/components/file-drop';
import { useUpdateProfile } from '../hooks/use-settings';
import { resizePicture } from '../resize-picture';
import { NameForm } from './name-form';
import { Section } from './section';
import { TimeZoneSelect } from './time-zone-select';

export function ProfileSection({ me }: { me: ProfileDto }) {
  const update = useUpdateProfile();
  const picture = useMutation({
    mutationFn: async (file: File) => update.mutateAsync({ avatarUrl: await resizePicture(file) }),
  });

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
      <NameForm label="Name" autoComplete="name" maxLength={100} saved={me.name} onSave={(name) => update.mutate({ name })} />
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
