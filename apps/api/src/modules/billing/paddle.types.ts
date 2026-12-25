/** The parts of Paddle's answers that we read. Amounts are text, in the smallest unit of the currency. */
export interface Totals {
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
}

export interface Subscription {
  id: string;
  status: string;
  items: { price: { id: string } }[];
}

export interface Transaction {
  id: string;
  status: string;
  origin: string;
  invoice_number: string | null;
  created_at: string;
  billed_at: string | null;
  currency_code: string;
  details: { totals: Totals & { grand_total: string } };
}

export interface SubscriptionPreview {
  currency_code: string;
  /** Empty when the subscription ends before the next invoice. */
  next_transaction: Pick<Transaction, 'details'> | null;
  /** Only when the items change. */
  update_summary?: { result: { action: 'charge' | 'credit'; amount: string } } | null;
}
