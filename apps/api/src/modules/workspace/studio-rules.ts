import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { UserRole } from '@threebugs/types';

const DAY = 24 * 60 * 60 * 1000;

/** When somebody on the team must log in again. Null: no limit, as for clients. */
export async function findSessionEnd(
  db: Prisma.TransactionClient,
  { role, organizationId }: { role: string; organizationId?: string | null },
  loggedInAt: Date | null,
): Promise<Date | null> {
  if (!organizationId || role === UserRole.CLIENT) return null;
  const rule = await db.organization.findUnique({
    where: { id: organizationId },
    select: { sessionDays: true, sessionDaysSince: true },
  });
  if (!rule?.sessionDays) return null;
  // Whoever was logged in before the rule gets the full time from the moment it was saved.
  const start = Math.max(loggedInAt?.getTime() ?? 0, rule.sessionDaysSince?.getTime() ?? 0);
  return new Date(start + rule.sessionDays * DAY);
}

/** Whether the studio demands two-factor login from somebody who does not have it. */
export async function mustTurnOnTwoFactor(
  db: Prisma.TransactionClient,
  person: { role: string; organizationId?: string | null; twoFactorEnabledAt?: Date | null },
): Promise<boolean> {
  if (!person.organizationId || person.role === UserRole.CLIENT || person.twoFactorEnabledAt) return false;
  const rule = await db.organization.findUnique({
    where: { id: person.organizationId },
    select: { requireTwoFactor: true },
  });
  return Boolean(rule?.requireTwoFactor);
}

/** Refuses an address that the owner does not want in the team. Clients can have any address. */
export async function assertMayJoinTeam(
  db: Prisma.TransactionClient,
  organizationId: string,
  { email, role }: { email: string; role: string },
): Promise<void> {
  if (role === UserRole.CLIENT) return;
  const { emailDomains } = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { emailDomains: true },
  });
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  if (emailDomains.length > 0 && !emailDomains.includes(domain)) {
    throw new ForbiddenException(`Only these email addresses can join the team: ${emailDomains.join(', ')}`);
  }
}
