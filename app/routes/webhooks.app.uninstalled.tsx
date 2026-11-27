import { prisma } from "~/db.server";
import { verifyShopifyWebhookHmac } from "./webhooks.compliance";

/**
 * Handles `app/uninstalled` webhook: revokes stored OAuth sessions and marks shop uninstalled.
 */
export async function action({ request }: { request: Request }): Promise<Response> {
  const rawBody = await request.text();
  const hmac = request.headers.get("X-Shopify-Hmac-Sha256");
  const secret = process.env.SHOPIFY_API_SECRET ?? "";

  if (!verifyShopifyWebhookHmac(rawBody, hmac, secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: { domain?: string; myshopify_domain?: string } = {};
  try {
    payload = JSON.parse(rawBody) as { domain?: string; myshopify_domain?: string };
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  const shopDomain = payload.myshopify_domain ?? payload.domain;
  if (shopDomain) {
    await prisma.session.deleteMany({ where: { shop: shopDomain } });
    await prisma.shop.updateMany({
      where: { shopDomain },
      data: { uninstalledAt: new Date() },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
