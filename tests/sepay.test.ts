import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { WebhookSignatureError, type PaymentProviderContext } from "@paymug/plugin-sdk";
import sepay from "../src/index";

const context: PaymentProviderContext = {
  mode: "sandbox",
  env: {
    SEPAY_SANDBOX_MERCHANT_ID: "fake-merchant",
    SEPAY_SANDBOX_SECRET_KEY: "fake-secret",
    SEPAY_SANDBOX_IPN_SECRET: "fake-ipn-secret",
  },
  fetch: async () => {
    throw new Error("SePay makes no API calls");
  },
};

const input = {
  orderId: "12345678-aaaa",
  productName: "Ebook",
  amount: 5_000_000,
  currency: "VND",
  customerEmail: "buyer@example.test",
  successUrl: "https://store.example.test/ok",
  cancelUrl: "https://store.example.test/cancel",
  webhookUrl: "https://store.example.test/hook",
};

const ipn = (body: unknown, key = "fake-ipn-secret") =>
  new Request("https://store.example.test/hook", {
    method: "POST",
    headers: { "x-secret-key": key },
    body: JSON.stringify(body),
  });

const paid = {
  notification_type: "ORDER_PAID",
  order: {
    order_invoice_number: "12345678-aaaa",
    order_status: "CAPTURED",
    order_amount: "50000.00",
    order_currency: "VND",
  },
};

test("checkout is a signed form posted in a fixed order", async () => {
  const session = await sepay.createCheckout!(context, input);
  assert.equal(session.url, "https://pay-sandbox.sepay.vn/v1/checkout/init");
  assert.deepEqual(Object.keys(session.fields!), [
    "operation",
    "order_invoice_number",
    "order_amount",
    "currency",
    "order_description",
    "success_url",
    "error_url",
    "cancel_url",
    "merchant",
    "signature",
  ]);
  assert.equal(session.fields!.order_amount, 50000);
  assert.equal(session.fields!.order_description, "Order 12345678 - Ebook");
  const signed = [
    "operation=PURCHASE",
    "order_invoice_number=12345678-aaaa",
    "order_amount=50000",
    "currency=VND",
    "order_description=Order 12345678 - Ebook",
    "success_url=https://store.example.test/ok",
    "error_url=https://store.example.test/cancel",
    "cancel_url=https://store.example.test/cancel",
    "merchant=fake-merchant",
  ].join(",");
  assert.equal(
    session.fields!.signature,
    createHmac("sha256", "fake-secret").update(signed).digest("base64"),
  );
});

test("only whole VND can be charged", () => {
  assert.deepEqual(sepay.currencies, ["VND"]);
  assert.equal(sepay.checkAmount!(5_000_000, "VND"), undefined);
  assert.match(sepay.checkAmount!(5_000_050, "VND")!, /whole VND/);
});

test("a paid notice with the right key is read", async () => {
  assert.deepEqual(await sepay.parseWebhook(context, ipn(paid)), {
    type: "paid",
    orderId: "12345678-aaaa",
    amount: 5_000_000,
    currency: "VND",
  });
});

test("a wrong or missing key is refused", async () => {
  for (const key of ["wrong-ipn-secret", "short", ""]) {
    await assert.rejects(sepay.parseWebhook(context, ipn(paid, key)), WebhookSignatureError);
  }
});

test("voided, unpaid and other notices", async () => {
  const voided = await sepay.parseWebhook(
    context,
    ipn({ ...paid, notification_type: "TRANSACTION_VOID" }),
  );
  assert.equal((voided as { type: string }).type, "failed");
  await assert.rejects(
    sepay.parseWebhook(context, ipn({ ...paid, order: { ...paid.order, order_status: "PENDING" } })),
    /SePay order is PENDING/,
  );
  assert.equal(await sepay.parseWebhook(context, ipn({ ...paid, notification_type: "OTHER" })), null);
});
