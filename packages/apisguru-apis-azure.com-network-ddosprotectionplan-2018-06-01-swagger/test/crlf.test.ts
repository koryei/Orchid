import { describe, expect, test } from "bun:test";
import { OrchidClient, type DdosProtectionPlanListResult, type FetchLike } from "../src/client";

const PLAN_LIST: DdosProtectionPlanListResult = { value: [] };

function mockFetch(handler: () => Response): { fetch: FetchLike; count: () => number } {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return handler();
  };
  return { fetch: fetchImpl, count: () => calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("header and URL hardening", () => {
  test("rejects CRLF sequences in header values before any request is sent", async () => {
    const mock = mockFetch(() => json(PLAN_LIST));
    const client = new OrchidClient({ fetch: mock.fetch, accessToken: "bad\r\nvalue", maxRetries: 0 });
    await expect(client.ddosProtectionPlansList({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.count()).toBe(0);
  });

  test("builds same-origin URLs and strips trailing slashes", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans");
    expect(url.toString()).toBe(
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/ddosProtectionPlans"
    );
  });

  test("omits empty query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/providers", { "api-version": "2018-06-01", empty: "" });
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(url.searchParams.has("empty")).toBe(false);
  });
});
