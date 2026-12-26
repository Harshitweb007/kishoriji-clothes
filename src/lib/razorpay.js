import crypto from "node:crypto";
import Razorpay from "razorpay";

let cachedInstance = null;
let cachedKeyPair = "";

export function isRazorpayConfigured() {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

/**
 * Returns a Razorpay SDK client instantiated strictly from environment variables.
 * Never hardcode credentials or expose RAZORPAY_KEY_SECRET to client bundles.
 */
export function getRazorpayInstance() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    const err = new Error(
      "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.local."
    );
    err.code = "RAZORPAY_NOT_CONFIGURED";
    throw err;
  }

  const pair = `${keyId}:${keySecret}`;
  if (!cachedInstance || cachedKeyPair !== pair) {
    cachedInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyPair = pair;
  }

  return cachedInstance;
}

/**
 * Verifies a Razorpay payment signature using HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
 * with constant-time buffer comparison to prevent timing attacks.
 */
export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    const err = new Error("RAZORPAY_KEY_SECRET is not configured.");
    err.code = "RAZORPAY_NOT_CONFIGURED";
    throw err;
  }

  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    !orderId ||
    !paymentId ||
    !signature
  ) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(signature, "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
