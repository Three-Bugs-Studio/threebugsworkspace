'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TicketStatus } from '@threebugs/types';
import { Button, ErrorMessage, inputStyles } from '@threebugs/ui';
import { useCanEdit, useFormats } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useTeam, useTickets } from '../hooks/use-tickets';
import { NewTicketDialog } from './new-ticket-dialog';
import { TicketStatusBadge } from './ticket-status-badge';

export function TicketsPageContent() {
  const router = useRouter();
  const formats = useFormats();
  const isTeam = useCanEdit();
  const team = useTeam(isTeam);
  const [status, setStatus] = useState<TicketStatus | ''>(TicketStatus.OPEN);
  const [assigneeId, setAssigneeId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const { data: tickets, error, isPending, refetch } = useTickets({
    status: status || undefined,
    assigneeId: assigneeId || undefined,
  });

  return (
    <>
      <PageHeader
        label="Support"
        title="Tickets"
        description={isTeam ? undefined : 'Ask the studio something, or tell them what is wrong. Only you and the studio see it.'}
      >
        <Button type="button" onClick={() => setIsCreating(true)}>
          New ticket
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-3">
        <select
          aria-label="Status"
          value={status}
          onChange={(event) => setStatus(event.target.value as TicketStatus | '')}
          className={`${inputStyles} sm:w-48`}
        >
          <option value={TicketStatus.OPEN}>Open</option>
          <option value={TicketStatus.CLOSED}>Closed</option>
          <option value="">Open and closed</option>
        </select>
        {isTeam && (
          <select
            aria-label="Assigned to"
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
            className={`${inputStyles} sm:w-48`}
          >
            <option value="">Assigned to anyone</option>
            {team.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      <ErrorMessage error={error} onRetry={() => refetch()} />
      {isPending && <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>}
      {tickets?.length === 0 && <p className="text-sm text-text-muted">No tickets here.</p>}
      {tickets && tickets.length > 0 && (
        <ul aria-label="Tickets" className="divide-y divide-line border border-line bg-bg-card">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link
                href={`/tickets/${ticket.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 hover:bg-white/5"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate text-sm font-medium">{ticket.subject}</p>
                  <p className="truncate text-xs text-text-muted">
                    {[isTeam && ticket.author.name, ticket.project?.name, formats.dateTime(ticket.updatedAt)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {isTeam && (
                  <span className="font-mono text-xs text-text-muted">{ticket.assignee?.name ?? 'Nobody yet'}</span>
                )}
                <TicketStatusBadge status={ticket.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {isCreating && (
        <NewTicketDialog
          onClose={() => setIsCreating(false)}
          onCreated={({ id, pictureError }) => {
            if (pictureError) {
              window.alert(`Your ticket was sent, but without the picture. ${pictureError.message}`);
            }
            router.push(`/tickets/${id}`);
          }}
        />
      )}
    </>
  );
}
