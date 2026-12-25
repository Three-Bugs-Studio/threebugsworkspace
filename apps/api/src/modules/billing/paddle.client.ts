import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { env } from '../../core/env';

const TIMEOUT = 20_000;

// Keys of the test system have this in their name.
const API =
  env.PADDLE_API_URL ??
  (env.PADDLE_API_KEY?.includes('_sdbx_') ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com');

/** Paddle understood the request and said no. */
export class PaddleRefusal extends Error {
  constructor(
    readonly code: string,
    detail: string,
  ) {
    super(detail);
  }
}

/** The only place that talks to Paddle over the network. */
@Injectable()
export class PaddleClient {
  readonly isEnabled = Boolean(env.PADDLE_API_KEY);

  /** Sends one request and returns the data of the answer. */
  async request<T>(method: string, path: string, body?: object): Promise<T> {
    if (!this.isEnabled) {
      throw new ServiceUnavailableException('Billing is not set up on this server');
    }
    const response = await fetch(`${API}${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { authorization: `Bearer ${env.PADDLE_API_KEY}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const { data, error } = await response.json();
    if (response.ok) return data;
    // A refusal can be explained to the person. Anything else is a failure of the server.
    if (error?.type === 'request_error') throw new PaddleRefusal(error.code, error.detail);
    throw new Error(`Paddle answered ${response.status}: ${error?.detail}`);
  }
}
