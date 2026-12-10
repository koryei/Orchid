import { describe, expect, test } from "bun:test";
import { NowPaymentsClient } from "../src/client";
import { json, mockFetch } from "./mock-http";
import { samplePlan, sampleTransfer } from "./subscriptions.snippet";

describe("sub-partner endpoints", () => {
  test("balance, transfer, transfers and partners share the client", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/v1/sub-partner/balance/111394288") {
        return json({
          result: {
            balances: { usdtbsc: { amount: 1.0001341847350678, pendingAmount: 0 } },
            subPartnerId: "111394288",
          },
        });
      }
      if (url.pathname === "/v1/sub-partner/transfer/327209161") {
        return json({ result: { ...sampleTransfer, id: "327209161" } });
      }
      if (url.pathname === "/v1/sub-partner/transfers") {
        return json({ count: 1, result: [sampleTransfer] });
      }
      return json({ count: 1, result: [] });
    });
    const client = new NowPaymentsClient({ fetch });
    const balance = await client.getSubPartnerBalance("111394288");
    expect(balance.result.balances.usdtbsc?.amount).toBe(1.0001341847350678);
    const transfer = await client.getTransfer("327209161");
    expect(transfer.result.id).toBe("327209161");
    expect(transfer.result.status).toBe("FINISHED");
    const transfers = await client.getAllTransfers({ status: "FINISHED", order: "ASC" });
    expect(transfers.result[0]?.from_sub_id).toBe("5209391548");
    const partners = await client.getSubPartners({ limit: "10", order: "DESC" });
    expect(partners.count).toBe(1);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/sub-partner/balance/111394288",
      "/v1/sub-partner/transfer/327209161",
      "/v1/sub-partner/transfers",
      "/v1/sub-partner",
    ]);
  });
});

describe("subscription endpoints", () => {
  test("list, get, patch and delete recurring payments and plans", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      const method = init?.method ?? "GET";
      if (method === "PATCH" || method === "DELETE") {
        return json({ result: "ok" });
      }
      if (url.pathname === "/v1/subscriptions") {
        return json({ count: 1, result: [{ id: "1515573197", status: "PAID", is_active: true }] });
      }
      if (url.pathname === "/v1/subscriptions/plans") {
        return json({ count: 2, result: [samplePlan] });
      }
      const id = url.pathname.split("/").pop() ?? "";
      return json({ result: { ...samplePlan, id } });
    });
    const client = new NowPaymentsClient({ fetch });
    const subscriptions = await client.getManyRecurringPayments({ status: "PAID", limit: "10" });
    expect(subscriptions.count).toBe(1);
    const plans = await client.getManyPlans({ limit: "10", offset: "3" });
    expect(plans.result[0]?.cancel_url).toBeNull();
    const plan = await client.getOnePlan("76215585");
    expect(plan.result.id).toBe("76215585");
    const updated = await client.updatePlan("76215585", {
      amount: 2,
      currency: "usd",
      interval_day: 1,
    });
    expect(updated.result).toBe("ok");
    const removed = await client.deleteRecurringPayment("1515573197");
    expect(removed.result).toBe("ok");
    const single = await client.getOneRecurringPayment("1515573197");
    expect(single.result.id).toBe("1515573197");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/subscriptions",
      "GET /v1/subscriptions/plans",
      "GET /v1/subscriptions/plans/76215585",
      "PATCH /v1/subscriptions/plans/76215585",
      "DELETE /v1/subscriptions/1515573197",
      "GET /v1/subscriptions/1515573197",
    ]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({
      amount: 2,
      currency: "usd",
      interval_day: 1,
    });
  });
});

describe("client hardening", () => {
  test("rejects path traversal and missing path parameters", async () => {
    const client = new NowPaymentsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPaymentStatus("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPaymentStatus("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/subscriptions/{sub_id}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and resolves relative to a base path", () => {
    expect(() =>
      new NowPaymentsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/estimate")
    ).toThrow("Unsupported protocol");
    const client = new NowPaymentsClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/estimate").toString()).toBe("https://example.test/api/v1/estimate");
  });
});
