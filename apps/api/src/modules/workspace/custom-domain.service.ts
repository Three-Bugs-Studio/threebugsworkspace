import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as dns from 'dns/promises';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateDomainDto } from './dto';
import { DomainStatus } from '@threebugs/types';

@Injectable()
export class CustomDomainService {
  constructor(private prisma: PrismaService) {}

  async createDomain(organizationId: string, dto: CreateDomainDto) {
    const domainName = dto.domain.toLowerCase();
    const existing = await this.prisma.customDomain.findUnique({
      where: { domain: domainName },
    });
    if (existing) {
      throw new ConflictException('Domain is already registered');
    }

    const verificationToken = `three-bugs-verification=${randomBytes(16).toString('hex')}`;

    return this.prisma.customDomain.create({
      data: {
        organizationId,
        domain: domainName,
        verificationToken,
        isVerified: false,
        status: DomainStatus.PENDING,
      },
    });
  }

  async listDomains(organizationId: string) {
    return this.prisma.customDomain.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyDomain(organizationId: string, domainId: string) {
    const domainRecord = await this.prisma.customDomain.findFirst({
      where: { id: domainId, organizationId },
    });
    if (!domainRecord) {
      throw new NotFoundException('Custom domain not found');
    }

    let isVerified = false;
    try {
      const records = await dns.resolveTxt(domainRecord.domain);
      const flattened = records.flat();
      if (flattened.includes(domainRecord.verificationToken)) {
        isVerified = true;
      }
    } catch {
      // DNS lookup failed or TXT record not propagated yet
    }

    const updatedStatus = isVerified ? DomainStatus.ACTIVE : DomainStatus.PENDING;

    return this.prisma.customDomain.update({
      where: { id: domainId },
      data: {
        isVerified,
        status: updatedStatus,
      },
    });
  }

  async deleteDomain(organizationId: string, domainId: string) {
    const domainRecord = await this.prisma.customDomain.findFirst({
      where: { id: domainId, organizationId },
    });
    if (!domainRecord) {
      throw new NotFoundException('Custom domain not found');
    }

    await this.prisma.customDomain.delete({
      where: { id: domainId },
    });
  }
}
