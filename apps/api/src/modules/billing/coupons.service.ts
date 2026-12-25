import { BadRequestException, Injectable } from '@nestjs/common';
import { PaddleClient, PaddleRefusal } from './paddle.client';

/** Turns the code that a person types into a discount at Paddle. */
@Injectable()
export class CouponsService {
  constructor(private readonly paddle: PaddleClient) {}

  /** The id of the discount with this code. */
  async find(code: string): Promise<string> {
    const query = new URLSearchParams({ code: code.trim(), status: 'active' });
    const [discount] = await this.paddle.request<{ id: string }[]>('GET', `/discounts?${query}`);
    if (!discount) {
      throw new BadRequestException('This code does not exist or is no longer valid');
    }
    return discount.id;
  }

  /** Explains a refusal. Paddle also refuses codes that exist, such as one that was used too often. */
  async explain<T>(coupon: string | undefined, call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (err) {
      if (coupon && err instanceof PaddleRefusal) {
        throw new BadRequestException(`This code cannot be used: ${err.message}`);
      }
      throw err;
    }
  }
}
