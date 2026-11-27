import crypto from "node:crypto";
import { prisma } from "~/db.server";

/**
 * Verifies Shopify's X-Shopify-Hmac-Sha256 webhook signature using timing-safe comparison.
 */
export function verifyShopifyWebhookHmac(
  rawBody: string,
  hmacHeader: string | null,
  secret: string,
): boolean {
  if (!hmacHeader || !secret) return false;
  const computed = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const expectedBuf = Buffer.from(computed, "utf8");
  const actualBuf = Buffer.from(hmacHeader, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Mandatory Shopify privacy/compliance webhook handler:
 * - customers/data_request
 * - customers/redact
 * - shop/redact
 *
 * ThemeLedger does not store customer PII. On `shop/redact`, all shop records
 * (scans, PageSpeed runs, app cost entries, cleanup jobs, sessions) are purged.
 */
export async function action({ request }: { request: Request }): Promise<Response> {
  const rawBody = await request.text();
  const hmac = request.headers.get("X-Shopify-Hmac-Sha256");
  const topic = request.headers.get("X-Shopify-Topic");
  const secret = process.env.SHOPIFY_API_SECRET ?? "";

  if (!verifyShopifyWebhookHmac(rawBody, hmac, secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: { shop_domain?: string } = {};
  try {
    payload = JSON.parse(rawBody) as { shop_domain?: string };
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (topic === "shop/redact" && payload.shop_domain) {
    await prisma.session.deleteMany({ where: { shop: payload.shop_domain } });
    await prisma.shop.deleteMany({ where: { shopDomain: payload.shop_domain } });
  }

  // customers/data_request and customers/redact are acknowledged with 200 OK
  // because ThemeLedger stores no customer personal data.
  return new Response(JSON.stringify({ ok: true, topic }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
