import { Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceDto } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { PaddleClient } from './paddle.client';
import { Transaction } from './paddle.types';

/** The payments of a studio. Paddle keeps them, we only show them. */
@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paddle: PaddleClient,
  ) {}

  async list(organizationId: string): Promise<InvoiceDto[]> {
    // shortcut: the latest 30 payments, add pages when a studio pays longer than two years.
    const transactions = await this.findPayments(organizationId);
    return transactions
      .filter(({ origin }) => origin !== 'subscription_payment_method_change')
      .map(({ id, status, invoice_number, billed_at, created_at, currency_code, details }) => {
        const total = Number(details.totals.grand_total);
        return {
          id,
          number: invoice_number,
          createdAt: billed_at ?? created_at,
          currency: currency_code,
          total,
          status,
          hasPdf: status === 'completed' && total > 0,
        };
      });
  }

  /** Paddle makes a new address every time, which works for an hour. */
  async getPdf(organizationId: string, id: string): Promise<{ url: string }> {
    const [transaction] = await this.findPayments(organizationId, id);
    if (!transaction) throw new NotFoundException('Invoice not found');
    return this.paddle.request('GET', `/transactions/${transaction.id}/invoice`);
  }

  /** Always asks for the customer too, so that nobody reads the payments of another studio. */
  private async findPayments(organizationId: string, id?: string): Promise<Transaction[]> {
    const { paddleCustomerId } = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    if (!paddleCustomerId) return [];
    const query = new URLSearchParams({
      customer_id: paddleCustomerId,
      status: 'paid,completed,past_due',
      ...(id && { id }),
    });
    return this.paddle.request('GET', `/transactions?${query}`);
  }
}
