import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { LabelDto } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateLabelDto } from './dto';

export const LABEL_FIELDS = { id: true, name: true, color: true } as const;

@Injectable()
export class LabelsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string): Promise<LabelDto[]> {
    return this.prisma.label.findMany({ where: { organizationId }, orderBy: { name: 'asc' }, select: LABEL_FIELDS });
  }

  async create(organizationId: string, { name, color }: CreateLabelDto): Promise<LabelDto> {
    try {
      return await this.prisma.label.create({ data: { organizationId, name, color }, select: LABEL_FIELDS });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`A label named "${name}" already exists`);
      }
      throw err;
    }
  }

  /** Also takes the label off every task. */
  async delete(organizationId: string, id: string): Promise<void> {
    const { count } = await this.prisma.label.deleteMany({ where: { id, organizationId } });
    if (count === 0) {
      throw new NotFoundException('Label not found');
    }
  }
}
