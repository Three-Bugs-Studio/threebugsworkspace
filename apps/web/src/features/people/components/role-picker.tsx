'use client';

import React from 'react';
import { UserRole } from '@threebugs/types';
import { Field, inputStyles } from '@threebugs/ui';
import { ROLE_LABELS } from '../roles';

const ROLE_HINTS: Record<UserRole, string> = {
  [UserRole.CLIENT]: 'Can look at the projects you choose, but not change them.',
  [UserRole.MEMBER]: 'Can see and change every project and task.',
  [UserRole.ADMIN]: 'Can do everything a team member can, manage people and delete projects.',
  [UserRole.OWNER]: 'Can do everything an admin can, and manage owners.',
};

interface RolePickerProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
  /** Only an owner may make someone else an owner. */
  withOwner?: boolean;
}

export function RolePicker({ value, onChange, withOwner = false }: RolePickerProps) {
  const roles = [UserRole.CLIENT, UserRole.MEMBER, UserRole.ADMIN, ...(withOwner ? [UserRole.OWNER] : [])];
  return (
    <Field label="Role" hint={ROLE_HINTS[value]}>
        <select value={value} onChange={(event) => onChange(event.target.value as UserRole)} className={inputStyles}>
          {roles.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
    </Field>
  );
}
