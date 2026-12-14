import { randomBytes } from 'crypto';
import { HttpError } from './errors';
import { PoolClient } from 'pg';

export const PAYMENT_METHODS = ['upi', 'card', 'netbanking', 'wallet'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Validates the chosen payment method. It is optional so the kata's original
 * `{ "tickets": 2 }` request body keeps working (defaults to UPI).
 * Card / UPI details are NEVER sent to this API; only the method name is.
 */
export function parsePaymentMethod(v: unknown): PaymentMethod {
  if (v === undefined) return 'upi';
  if (!PAYMENT_METHODS.includes(v as PaymentMethod)) {
    throw new HttpError(400, `Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`);
  }
  return v as PaymentMethod;
}

/**
 * SIMULATED gateway reference. To go live, replace this with the id returned by a real
 * provider (e.g. Razorpay order/payment id) after verifying its signature server-side.
 */
export const newPaymentRef = () => `PAY-${randomBytes(5).toString('hex').toUpperCase()}`;

/**
 * SIMULATED refund. In production, call the payment gateway's refund API here.
 * Returns { success: boolean, ref: string }.
 * We simulate a 95% success rate.
 */
export async function simulateRefund(paymentRef: string, amount: number): Promise<{ success: boolean; ref: string }> {
  // Simulate gateway call delay
  await new Promise(r => setTimeout(r, 100));
  const success = Math.random() < 0.95;
  const ref = `REF-${randomBytes(4).toString('hex').toUpperCase()}`;
  if (!success) {
    console.warn(`[SIMULATED] Refund failed for payment ${paymentRef}, amount ${amount}`);
  } else {
    console.log(`[SIMULATED] Refund succeeded for payment ${paymentRef}, amount ${amount}, ref ${ref}`);
  }
  return { success, ref };
}

/**
 * Process refunds for all paid, active bookings of a cancelled event.
 * Runs inside the caller's transaction (client).
 * Sets each booking's refund_status to REFUND_PENDING, then REFUNDED or REFUND_FAILED.
 * Returns summary: { processed: number, succeeded: number, failed: number }
 */
export async function processEventRefunds(
  client: PoolClient,
  eventId: number
): Promise<{ processed: number; succeeded: number; failed: number }> {
  // Lock and fetch all paid, non-refunded bookings for this event
  const bookingsResult = await client.query(
    `SELECT id, payment_ref, total_price, payment_status, refund_status
     FROM bookings
     WHERE event_id = $1 AND payment_status = 'paid' AND refund_status = 'none'
     FOR UPDATE`,
    [eventId]
  );

  let succeeded = 0;
  let failed = 0;

  for (const b of bookingsResult.rows) {
    await client.query(
      `UPDATE bookings SET refund_status = 'REFUND_PENDING' WHERE id = $1`,
      [b.id]
    );

    const { success, ref } = await simulateRefund(b.payment_ref || '', Number(b.total_price));

    if (success) {
      await client.query(
        `UPDATE bookings SET refund_status = 'REFUNDED', refund_amount = $2, payment_status = 'refunded', payment_ref = $3 WHERE id = $1`,
        [b.id, b.total_price, ref]
      );
      succeeded++;
    } else {
      await client.query(
        `UPDATE bookings SET refund_status = 'REFUND_FAILED' WHERE id = $1`,
        [b.id]
      );
      failed++;
    }
  }

  return { processed: bookingsResult.rows.length, succeeded, failed };
}