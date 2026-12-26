import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { AuditLogPageDto } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditFilterDto } from './dto/audit-filter.dto';

/** Stands where the person would be. */
const SYSTEM = 'system';
const PAGE_SIZE = 50;
const EXPORT_CHUNK = 500;
const COLUMNS = ['createdAt', 'actorEmail', 'ip', 'action', 'method', 'path', 'changes'] as const;

/** Quoted, and never read as a formula by a spreadsheet. */
export function csvCell(value: unknown): string {
  const text = value instanceof Date ? value.toISOString() : typeof value === 'object' && value ? JSON.stringify(value) : String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: Omit<Prisma.AuditLogUncheckedCreateInput, 'changes'> & { changes: object }): Promise<void> {
    await this.prisma.auditLog.create({ data: { ...entry, changes: entry.changes as Prisma.InputJsonObject } });
  }

  /** A change that no person made. The path says what it is about. */
  async recordSystem(organizationId: string, action: string, path: string, changes: object): Promise<void> {
    await this.attempt(() =>
      this.record({ organizationId, actorId: SYSTEM, actorEmail: SYSTEM, method: 'SYSTEM', path, action, changes }),
    );
  }

  /** The change itself is already saved, so a failing log must not make it look like it failed. */
  async attempt(write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (err: any) {
      this.logger.error(`Could not write to the audit log: ${err.message}`);
    }
  }

  async list(organizationId: string, { cursor, ...filter }: AuditFilterDto): Promise<AuditLogPageDto> {
    const [rows, actions] = await Promise.all([
      this.findRows(organizationId, filter, PAGE_SIZE + 1, cursor),
      this.prisma.auditLog.groupBy({ by: ['action'], where: { organizationId }, orderBy: { action: 'asc' } }),
    ]);
    const data = rows.slice(0, PAGE_SIZE);
    return {
      data: data as unknown as AuditLogPageDto['data'],
      nextCursor: rows.length > PAGE_SIZE ? data[PAGE_SIZE - 1].id : undefined,
      actions: actions.map(({ action }) => action),
    };
  }

  /** Reads a chunk at a time, so the size of the log does not matter. */
  async *exportCsv(organizationId: string, filter: AuditFilterDto): AsyncGenerator<string> {
    // The mark at the start tells Excel that the file is UTF-8.
    yield `\uFEFF${COLUMNS.join(',')}\r\n`;
    let cursor: string | undefined;
    do {
      const rows = await this.findRows(organizationId, filter, EXPORT_CHUNK, cursor);
      if (rows.length > 0) {
        yield rows.map((row) => `${COLUMNS.map((column) => csvCell(row[column])).join(',')}\r\n`).join('');
      }
      cursor = rows.length === EXPORT_CHUNK ? rows[EXPORT_CHUNK - 1].id : undefined;
    } while (cursor);
  }

  private findRows(organizationId: string, filter: AuditFilterDto, take: number, cursor?: string) {
    return this.prisma.auditLog.findMany({
      where: {
        organizationId,
        actorId: filter.actorId,
        action: filter.action,
        createdAt: { gte: filter.from && new Date(filter.from), lt: filter.to && new Date(filter.to) },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
  }
}
