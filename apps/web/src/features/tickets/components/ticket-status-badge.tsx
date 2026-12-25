import React from 'react';
import { TicketStatus } from '@threebugs/types';
import { Badge } from '@threebugs/ui';

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const isOpen = status === TicketStatus.OPEN;
  return <Badge tone={isOpen ? 'green' : 'neutral'}>{isOpen ? 'Open' : 'Closed'}</Badge>;
}
