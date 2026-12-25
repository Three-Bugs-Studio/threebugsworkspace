import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { JwtPayload } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { PaddleClient, PaddleRefusal } from './paddle.client';

interface Customer {
  id: string;
  custom_data: { organizationId?: string } | null;
}

/** Each studio is one customer at Paddle. */
@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paddle: PaddleClient,
  ) {}

  /** Finds the customer of the studio, or creates it with the email of the person who pays. */
  async ensure({ organizationId, email }: JwtPayload): Promise<string> {
    const { id, name, paddleCustomerId } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId! },
    });
    if (paddleCustomerId) return paddleCustomerId;

    let customer: Customer | undefined;
    try {
      customer = await this.paddle.request('POST', '/customers', { name, email, custom_data: { organizationId: id } });
    } catch (err) {
      if (!(err instanceof PaddleRefusal) || err.code !== 'customer_already_exists') throw err;
      const query = new URLSearchParams({ email });
      [customer] = await this.paddle.request<Customer[]>('GET', `/customers?${query}`);
    }
    // Two clicks at the same time find the same customer. That of another studio would show its invoices here.
    if (customer?.custom_data?.organizationId !== id) {
      throw new ConflictException('Your email address already pays for another studio. Ask another admin to subscribe.');
    }
    await this.prisma.organization.update({ where: { id }, data: { paddleCustomerId: customer.id } });
    return customer.id;
  }

  /** The page of Paddle to change the card or to cancel. */
  async openPortal(organizationId: string): Promise<{ url: string }> {
    const { paddleCustomerId } = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    if (!paddleCustomerId) {
      throw new BadRequestException('The studio has no subscription yet');
    }
    const { urls } = await this.paddle.request<{ urls: { general: { overview: string } } }>(
      'POST',
      `/customers/${paddleCustomerId}/portal-sessions`,
      {},
    );
    return { url: urls.general.overview };
  }
}
