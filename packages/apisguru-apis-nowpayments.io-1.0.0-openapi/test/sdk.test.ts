import { describe, expect, test } from "bun:test";
import { NowPaymentsClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { json, mockFetch } from "./mock-http";
import { samplePayment } from "./fixtures";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/estimate",
      "GET /v1/min-amount",
      "GET /v1/payment/",
      "POST /v1/payment/{id}/update-merchant-estimate",
      "GET /v1/payment/{payment_id}",
      "POST /v1/payout/{withdrawals-id}/verify",
      "GET /v1/sub-partner",
      "GET /v1/sub-partner/balance/{id}",
      "GET /v1/sub-partner/transfer/{id}",
      "GET /v1/sub-partner/transfers",
      "GET /v1/subscriptions",
      "GET /v1/subscriptions/plans",
      "GET /v1/subscriptions/plans/{plan-id}",
      "PATCH /v1/subscriptions/plans/{plan-id}",
      "DELETE /v1/subscriptions/{sub_id}",
      "GET /v1/subscriptions/{sub_id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NowPaymentsClient", () => {
  test("getEstimatedPrice sends query parameters and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        amount_from: 3999.5,
        currency_from: "usd",
        currency_to: "btc",
        estimated_amount: 0.17061637,
      })
    );
    const client = new NowPaymentsClient({ fetch, headers: { "x-api-key": "k" } });
    const price = await client.getEstimatedPrice({
      amount: "3999.5000",
      currency_from: "usd",
      currency_to: "btc",
    });
    expect(price.estimated_amount).toBe(0.17061637);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nowpayments.io");
    expect(url.pathname).toBe("/v1/estimate");
    expect(url.searchParams.get("amount")).toBe("3999.5000");
    expect(url.searchParams.get("currency_to")).toBe("btc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("k");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMinimumPaymentAmount and getListOfPayments hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/v1/min-amount"
        ? json({
            currency_from: "eth",
            currency_to: "trx",
            fiat_equivalent: 35.4,
            min_amount: 0.0078999,
          })
        : json({ data: [samplePayment], limit: 10, page: 0, pagesCount: 6, total: 59 })
    );
    const client = createClient({ fetch });
    const min = await client.getMinimumPaymentAmount({ currency_from: "eth", currency_to: "trx" });
    expect(min.min_amount).toBe(0.0078999);
    const list = await client.getListOfPayments({ limit: "10", page: "0", sortBy: "created_at" });
    expect(list.total).toBe(59);
    expect(list.data[0]?.payment_status).toBe("finished");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/payment/");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("sortBy")).toBe("created_at");
  });

  test("getPaymentStatus encodes the payment id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayment));
    const client = new NowPaymentsClient({ fetch });
    const payment = await client.getPaymentStatus("5524759814");
    expect(payment.payment_id).toBe(5524759814);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/payment/5524759814");
  });

  test("verifyPayout posts a JSON body to the payout path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("OK", { status: 200 }));
    const client = new NowPaymentsClient({ fetch });
    const result = await client.verifyPayout("5000000191", { verification_code: "123456" });
    expect(result).toBe("OK");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/payout/5000000191/verify");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ verification_code: "123456" });
  });

  test("getUpdatePaymentEstimate posts without a body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        expiration_estimate_date: "2022-08-12T13:14:28.536Z",
        id: "4455667788",
        pay_amount: 0.04671013,
        token_id: "5566778899",
      })
    );
    const client = new NowPaymentsClient({ fetch });
    const estimate = await client.getUpdatePaymentEstimate("4455667788");
    expect(estimate.id).toBe("4455667788");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/payment/4455667788/update-merchant-estimate"
    );
  });
});
