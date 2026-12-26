import React from 'react';
import { LabelDto, PersonDto, TaskPriority } from '@threebugs/types';
import { checkboxStyles, Field, inputStyles } from '@threebugs/ui';
import { COLUMNS } from '../columns';
import { TaskFormValues } from '../hooks/use-tasks';
import { LabelChip } from './label-chip';
import { PRIORITY_LABELS } from './task-card';

interface TaskFormFieldsProps {
  values: TaskFormValues;
  setValues: React.Dispatch<React.SetStateAction<TaskFormValues>>;
  assignees: PersonDto[];
  labels: LabelDto[];
  readOnly: boolean;
}

/** Everything about a task that can be typed or chosen. */
export function TaskFormFields({ values, setValues, assignees, labels, readOnly }: TaskFormFieldsProps) {
  const bind = (name: Exclude<keyof TaskFormValues, 'isInternal' | 'labelIds'>) => ({
    value: values[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => setValues((current) => ({ ...current, [name]: event.target.value })),
    className: inputStyles,
  });

  const toggleLabel = (id: string) =>
    setValues((current) => ({
      ...current,
      labelIds: current.labelIds.includes(id)
        ? current.labelIds.filter((labelId) => labelId !== id)
        : [...current.labelIds, id],
    }));

  return (
    <fieldset disabled={readOnly} className="space-y-4">
      <Field label="Title">
        <input required pattern=".*\S.*" title="Write a title" maxLength={200} {...bind('title')} />
      </Field>
      <Field label="Description">
        <textarea rows={4} maxLength={10_000} {...bind('description')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Status">
          <select {...bind('status')}>
            {COLUMNS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select {...bind('priority')}>
            {Object.values(TaskPriority).map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assigned to">
          <select {...bind('assigneeId')}>
            <option value="">Nobody</option>
            {assignees.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Start date">
          <input type="date" max={values.dueDate} {...bind('startDate')} />
        </Field>
        <Field label="Due date">
          <input type="date" min={values.startDate} {...bind('dueDate')} />
        </Field>
      </div>
      {!readOnly && labels.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Labels</legend>
          <div className="flex flex-wrap gap-x-6">
            {labels.map((label) => (
              <label
                key={label.id}
                className="flex min-h-11 max-w-full cursor-pointer items-center gap-2 sm:min-h-9 [&>span]:transition-colors [&:has(:checked)>span]:border-brand-orange [&:has(:checked)>span]:bg-brand-orange/15"
              >
                <input
                  type="checkbox"
                  checked={values.labelIds.includes(label.id)}
                  onChange={() => toggleLabel(label.id)}
                  className={checkboxStyles}
                />
                <LabelChip label={label} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!readOnly && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:min-h-9">
          <input
            type="checkbox"
            checked={values.isInternal}
            onChange={(event) =>
              setValues((current) => ({ ...current, isInternal: event.target.checked }))
            }
            className={checkboxStyles}
          />
          Internal: hide this task from clients
        </label>
      )}
    </fieldset>
  );
}
