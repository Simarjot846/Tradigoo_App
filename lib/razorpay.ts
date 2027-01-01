import Razorpay from 'razorpay';
import crypto from 'crypto';

function isNonPlaceholder(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return (
    !lower.includes('your_key') &&
    !lower.includes('placeholder') &&
    !lower.includes('replace_me') &&
    !lower.includes('xxx')
  );
}

export function isRazorpayConfigured(): boolean {
  return (
    isNonPlaceholder(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) &&
    isNonPlaceholder(process.env.RAZORPAY_KEY_SECRET)
  );
}

export function isWebhookConfigured(): boolean {
  return isNonPlaceholder(process.env.RAZORPAY_WEBHOOK_SECRET);
}

export function getPublicRazorpayKeyId(): string {
  if (!isNonPlaceholder(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)) {
    throw new Error('NEXT_PUBLIC_RAZORPAY_KEY_ID is not configured');
  }
  return process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID.trim();
}

export function getMissingRazorpayEnvVars(): string[] {
  const missing: string[] = [];
  if (!isNonPlaceholder(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)) {
    missing.push('NEXT_PUBLIC_RAZORPAY_KEY_ID');
  }
  if (!isNonPlaceholder(process.env.RAZORPAY_KEY_SECRET)) {
    missing.push('RAZORPAY_KEY_SECRET');
  }
  return missing;
}

// Initialize Razorpay instance (server-side only)
export function getRazorpayInstance() {
  if (!isRazorpayConfigured()) {
    throw new Error('Razorpay credentials not configured');
  }

  return new Razorpay({
    key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!.trim(),
    key_secret: process.env.RAZORPAY_KEY_SECRET!.trim(),
  });
}

function timingSafeHexEquals(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex) return false;
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(providedHex.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Verify Razorpay payment signature using constant-time HMAC-SHA256 comparison
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!isNonPlaceholder(secret) || !orderId || !paymentId || !signature) {
    return false;
  }

  const text = `${orderId}|${paymentId}`;
  const generatedSignature = crypto
    .createHmac('sha256', secret.trim())
    .update(text)
    .digest('hex');

  return timingSafeHexEquals(generatedSignature, signature);
}

// Verify Razorpay webhook signature using constant-time HMAC-SHA256 comparison
export function verifyWebhookSignature(
  body: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!isNonPlaceholder(secret)) {
    throw new Error('RAZORPAY_WEBHOOK_SECRET is not configured');
  }
  if (!body || !signature) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret.trim())
    .update(body)
    .digest('hex');

  return timingSafeHexEquals(expectedSignature, signature);
}

// Create Razorpay order
export interface CreateOrderParams {
  amount: number; // in paise (₹1 = 100 paise)
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}

export async function createRazorpayOrder(params: CreateOrderParams) {
  const razorpay = getRazorpayInstance();

  const options = {
    amount: Math.round(params.amount),
    currency: params.currency || 'INR',
    receipt: params.receipt.slice(0, 40),
    notes: params.notes || {},
    payment_capture: 0, // Manual capture for escrow (0 = manual, 1 = automatic)
  };

  return await razorpay.orders.create(options);
}

// Capture payment (release from escrow)
export async function capturePayment(paymentId: string, amount: number) {
  const razorpay = getRazorpayInstance();
  return await razorpay.payments.capture(paymentId, Math.round(amount), 'INR');
}

// Refund payment
export async function refundPayment(paymentId: string, amount?: number) {
  const razorpay = getRazorpayInstance();

  const options: { payment_id: string; amount?: number } = {
    payment_id: paymentId,
  };

  if (amount) {
    options.amount = Math.round(amount);
  }

  return await razorpay.payments.refund(paymentId, options);
}

// Fetch payment details
export async function fetchPayment(paymentId: string) {
  const razorpay = getRazorpayInstance();
  return await razorpay.payments.fetch(paymentId);
}

// Fetch order details
export async function fetchOrder(orderId: string) {
  const razorpay = getRazorpayInstance();
  return await razorpay.orders.fetch(orderId);
}

export interface RazorpayOrder {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  attempts: number;
  notes: Record<string, string>;
  created_at: number;
}

export interface RazorpayPayment {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  status: string;
  order_id: string;
  method: string;
  captured: boolean;
  email: string;
  contact: string;
  created_at: number;
}
