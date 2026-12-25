'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { TicketStatus } from '@threebugs/types';
import { Button, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useCanEdit, useFormats } from '@/features/auth';
import { Markdown } from '@/features/kanban';
import { PageHeader } from '@/features/shell';
import { useReply, useTeam, useTicket, useUpdateTicket } from '../hooks/use-tickets';
import { TicketStatusBadge } from './ticket-status-badge';

export function TicketPageContent({ ticketId }: { ticketId: string }) {
  const { data: ticket, error, isPending, refetch } = useTicket(ticketId);
  const formats = useFormats();
  const isTeam = useCanEdit();
  const team = useTeam(isTeam);
  const update = useUpdateTicket(ticketId);
  const reply = useReply(ticketId);
  const [body, setBody] = useState('');

  if (isPending) {
    return <p role="status" className="font-mono text-sm text-text-muted">Loading…</p>;
  }
  if (!ticket) {
    return <ErrorMessage error={error} onRetry={() => refetch()} />;
  }

  const isOpen = ticket.status === TicketStatus.OPEN;
  const { details } = ticket;
  const handleReply = (event: React.FormEvent) => {
    event.preventDefault();
    reply.mutate(body, { onSuccess: () => setBody('') });
  };

  return (
    <>
      <PageHeader label="Ticket" title={ticket.subject}>
        <TicketStatusBadge status={ticket.status} />
        <Button
          type="button"
          variant="secondary"
          disabled={update.isPending}
          onClick={() => update.mutate({ status: isOpen ? TicketStatus.CLOSED : TicketStatus.OPEN })}
        >
          {isOpen ? 'Close ticket' : 'Reopen ticket'}
        </Button>
      </PageHeader>
      <ErrorMessage error={update.error} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-label="Messages" className="min-w-0 space-y-4">
          <ul className="space-y-4">
            {ticket.messages.map((message, index) => (
              <li key={message.id} className="border border-line bg-bg-card p-4">
                <p className="mb-2 text-xs text-text-muted">
                  <span className="font-medium text-text-light">{message.author.name}</span>{' '}
                  {formats.dateTime(message.createdAt)}
                </p>
                <Markdown>{message.body}</Markdown>
                {index === 0 && ticket.screenshotUrl && (
                  <a href={ticket.screenshotUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block">
                    <img src={ticket.screenshotUrl} alt="Picture added to the ticket" className="max-h-96 border border-line" />
                  </a>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={handleReply} className="space-y-3">
            <textarea
              rows={4}
              maxLength={5000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              aria-label="Your answer"
              placeholder="Write an answer. Markdown works."
              className={inputStyles}
            />
            <ErrorMessage error={reply.error} />
            <div className="flex justify-end">
              <Button type="submit" disabled={reply.isPending || !body.trim()}>
                {reply.isPending ? 'Sending…' : 'Send answer'}
              </Button>
            </div>
          </form>
        </section>

        <aside aria-label="Details" className="space-y-4 border border-line bg-bg-card p-4 text-sm">
          {isTeam ? (
            <Field label="Assigned to">
              <select
                value={ticket.assignee?.id ?? ''}
                disabled={update.isPending || !team.data}
                onChange={(event) => update.mutate({ assigneeId: event.target.value || null })}
                className={inputStyles}
              >
                <option value="">Nobody yet</option>
                {team.data?.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Detail label="Assigned to">{ticket.assignee?.name ?? 'Nobody yet'}</Detail>
          )}
          {ticket.project && (
            <Detail label="Project">
              <Link href={`/projects/${ticket.project.id}`} className="text-brand-orange hover:underline">
                {ticket.project.name}
              </Link>
            </Detail>
          )}
          <Detail label="Sent">{formats.dateTime(ticket.createdAt)}</Detail>
          {details?.viewport && <Detail label="Window">{details.viewport}</Detail>}
          {details?.userAgent && <Detail label="Browser and system">{details.userAgent}</Detail>}
          {details && (
            <Detail label="Confirmation email">
              {details.autoReplySentAt
                ? `Sent ${formats.dateTime(details.autoReplySentAt)}`
                : details.autoReplyError
                  ? `Failed: ${details.autoReplyError}`
                  : 'Not sent yet'}
            </Detail>
          )}
        </aside>
      </div>
    </>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-wider text-text-muted">{label}</p>
      <div className="mt-1 break-words">{children}</div>
    </div>
  );
}
