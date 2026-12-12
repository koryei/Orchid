import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TimeoutError, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { ChaosServer, oauthTokenSource } from "./chaos-server";

const BASE = "https://acme.vtexcommercestable.com.br/api";
const SELLER = "/api/seller-register/pvt/sellers/{sellerId}";
const PRODUCT = "/api/offer-manager/pvt/product/{productId}";
const LEADS = "/api/seller-register/pvt/seller-leads";

function fastClient(
  server: ChaosServer,
  extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}
): OrchidClient {
  return new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2, accountName: "acme", ...extra });
}

const lead = {
  sellerEmail: "seller@email.com",
  sellerName: "Seller",
  sellerAccountName: "seller123",
  salesChannel: "1",
  email: "admin@email.com",
  sellerType: 1,
  accountId: "account-1",
  document: "12345671000",
  hasAcceptedLegalTerms: true,
  address: {
    postalcode: "12345678",
    complement: "c",
    street: "s",
    number: "1",
    neighborhood: "n",
    state: "RJ",
    city: "Rio",
  },
  accountable: { name: "Jane", email: "jane@email.com", phone: "1" },
};

const commission = {
  categoryId: "6",
  categoryFullPath: null,
  productCommissionPercentage: 9.85,
  freightCommissionPercentage: 2.43,
};

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 carrying Retry-After and then succeeds", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 429, headers: { "Retry-After": "0" }, body: { message: "slow" } })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).resolves.toEqual({ id: "s1" });
    expect(server.hits("GET", SELLER)).toBe(2);
  });

  test("honours an HTTP-date Retry-After without waiting forever", async () => {
    const soon = new Date(Date.now() + 20).toUTCString();
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 429, headers: { "Retry-After": soon } })
      .always("GET", SELLER, { status: 200, body: [] });
    const started = Date.now();
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).resolves.toEqual([]);
    expect(Date.now() - started).toBeLessThan(800);
  });

  test("two consecutive 429s are both retried", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 429, headers: { "Retry-After": "0" } }, { status: 429, headers: { "Retry-After": "0" } })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).resolves.toEqual({ id: "s1" });
    expect(server.hits("GET", SELLER)).toBe(3);
  });

  test("a persistent 429 surfaces ApiError after the retry budget", async () => {
    const server = new ChaosServer().always("GET", SELLER, {
      status: 429,
      headers: { "Retry-After": "0" },
      body: { message: "too many" },
    });
    const error = await fastClient(server).getSeller({ sellerId: "s1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "too many" });
    }
    expect(server.hits("GET", SELLER)).toBe(3);
  });

  test("a garbage Retry-After falls back to linear backoff", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 429, headers: { "Retry-After": "soon" } })
      .always("GET", SELLER, { status: 200, body: { ok: true } });
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).resolves.toEqual({ ok: true });
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} until the service recovers`, async () => {
      const server = new ChaosServer()
        .on("GET", LEADS, { status }, { status })
        .always("GET", LEADS, { status: 200, body: [{ id: "lead" }] });
      await expect(fastClient(server).listSellerLeads({ limit: 5 })).resolves.toEqual([{ id: "lead" }]);
      expect(server.hits("GET", LEADS)).toBe(3);
    });
  }

  test("a network failure is retried like an outage", async () => {
    const server = new ChaosServer()
      .on("GET", "/api/offer-manager/pvt/offers", { networkError: "ECONNRESET" })
      .always("GET", "/api/offer-manager/pvt/offers", { status: 200, body: [] });
    await expect(fastClient(server).listMatchedOffers()).resolves.toEqual([]);
  });

  test("retries reuse the exact same URL, query and headers", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 503 })
      .always("GET", SELLER, { status: 200, body: {} });
    await fastClient(server, { appKey: "k" }).getSeller({ sellerId: "s1", sc: "2" });
    expect(server.requests).toHaveLength(2);
    expect(server.requests[0]?.url.toString()).toBe(server.requests[1]?.url.toString());
    expect(server.requests[1]?.headers.get("X-VTEX-API-AppKey")).toBe("k");
    expect(server.requests[1]?.url.searchParams.get("sc")).toBe("2");
  });

  test("maxRetries 0 stops at the first 503", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 503 });
    const error = await fastClient(server, { maxRetries: 0 })
      .getSeller({ sellerId: "s1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits("GET", SELLER)).toBe(1);
  });

  test("a 500 is not retried", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 500 });
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).rejects.toThrow("HTTP 500");
    expect(server.hits("GET", SELLER)).toBe(1);
  });

  test("a non-JSON error body is kept verbatim on the ApiError", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 500, text: "<html>boom</html>" });
    const error = await fastClient(server).getSeller({ sellerId: "s1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("a 400 keeps its parsed body and is never retried", async () => {
    const server = new ChaosServer().always("POST", "/api/seller-register/pvt/sellers", {
      status: 400,
      body: { error: "invalid seller" },
    });
    const error = await fastClient(server)
      .upsertSeller({ id: "s1", name: "n" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: "invalid seller" });
    }
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is cut by timeoutMs", async () => {
    const server = new ChaosServer().always("GET", PRODUCT, { hang: true });
    const started = Date.now();
    const error = await fastClient(server, { timeoutMs: 20, maxRetries: 0 })
      .getProductOffers({ productId: "1" })
      .catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timedOut).toBe(true);
      expect(error.message).toBe("Request timed out");
    }
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("a timeout is reported instead of being retried forever", async () => {
    const server = new ChaosServer().always("GET", PRODUCT, { hang: true });
    await expect(
      fastClient(server, { timeoutMs: 10, maxRetries: 2 }).getProductOffers({ productId: "1" })
    ).rejects.toThrow("Request timed out");
    expect(server.hits("GET", PRODUCT)).toBe(1);
  });

  test("the timeout is per attempt: a slow but bounded answer succeeds", async () => {
    const server = new ChaosServer().always("GET", PRODUCT, { status: 200, body: { id: 1 }, delayMs: 10 });
    await expect(
      fastClient(server, { timeoutMs: 500 }).getProductOffers({ productId: "1" })
    ).resolves.toEqual({ id: 1 });
  });

  test("the caller signal aborts a hanging request", async () => {
    const server = new ChaosServer().always("GET", SELLER, { hang: true });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await fastClient(server)
      .getSeller({ sellerId: "s1" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timedOut).toBe(false);
      expect(error.message).toBe("Request aborted by caller");
    }
  });

  test("an already aborted signal never reaches the network", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 200, body: {} });
    const controller = new AbortController();
    controller.abort();
    await expect(
      fastClient(server).getSeller({ sellerId: "s1" }, { signal: controller.signal })
    ).rejects.toThrow("Request aborted by caller");
    expect(server.requests).toHaveLength(0);
  });

  test("aborting during the backoff wait stops the retry loop", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 503, headers: { "Retry-After": "1" } });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 15);
    const started = Date.now();
    const error = await fastClient(server, { maxRetries: 3 })
      .getSeller({ sellerId: "s1" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    expect(Date.now() - started).toBeLessThan(700);
    expect(server.hits("GET", SELLER)).toBe(1);
  });

  test("the per-attempt signal is forwarded to fetch", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      signals.push(init?.signal ?? undefined);
      return new Response("{}", { status: 200 });
    };
    await new OrchidClient({ fetch: fetchImpl }).getSeller({ sellerId: "s1" });
    expect(signals[0] instanceof AbortSignal).toBe(true);
    expect(signals[0]?.aborted).toBe(false);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is an ApiError and is not retried", async () => {
    const server = new ChaosServer().always("GET", PRODUCT, { status: 200, text: "{not-json" });
    const error = await fastClient(server).getProductOffers({ productId: "1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
    expect(server.hits("GET", PRODUCT)).toBe(1);
  });

  test("malformed JSON on a 503 keeps the raw text and still retries", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 503, text: "<html>down</html>" })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    await expect(fastClient(server).getSeller({ sellerId: "s1" })).resolves.toEqual({ id: "s1" });
    expect(server.hits("GET", SELLER)).toBe(2);
  });

  test("empty 204 responses resolve to undefined", async () => {
    const server = new ChaosServer().always("DELETE", "/api/seller-register/pvt/seller-leads/{sellerLeadId}", {
      status: 204,
    });
    await expect(fastClient(server).removeSellerLead({ sellerLeadId: "lead-1" })).resolves.toBeUndefined();
  });

  test("empty 200 bodies resolve to undefined instead of throwing", async () => {
    const server = new ChaosServer().always("POST", "/api/notificator/{id}/changenotification/{id}/inventory", {
      status: 200,
    });
    await expect(
      fastClient(server).notifyInventoryChange({ sellerId: "s1", skuId: "9" })
    ).resolves.toBeUndefined();
  });

  test("a JSON null body is preserved", async () => {
    const server = new ChaosServer().always("GET", PRODUCT, { status: 200, text: "null" });
    await expect(fastClient(server).getProductOffers({ productId: "1" })).resolves.toBeNull();
  });

  test("an empty token endpoint body is refused by the token source", async () => {
    const server = new ChaosServer().onToken({ status: 200, text: "" });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    await expect(client.getSeller({ sellerId: "s1" })).rejects.toThrow("no access_token");
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("ten concurrent calls trigger exactly one token refresh", async () => {
    const server = new ChaosServer()
      .onToken({ delayMs: 15 })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    const results = await Promise.all(
      Array.from({ length: 10 }, (_value, index) => client.getSeller({ sellerId: `s${index}` }))
    );
    expect(results).toHaveLength(10);
    expect(server.tokenCalls).toBe(1);
    expect(server.requests).toHaveLength(10);
    const auth = new Set(server.requests.map((request) => request.authorization));
    expect(auth.size).toBe(1);
    expect([...auth][0]).toBe("Bearer token-1");
  });

  test("a later burst refreshes again instead of reusing the old token", async () => {
    const server = new ChaosServer().onToken({}, {}).always("GET", SELLER, { status: 200, body: {} });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    await client.getSeller({ sellerId: "s1" });
    await client.getSeller({ sellerId: "s2" });
    expect(server.tokenCalls).toBe(2);
    expect(server.requests.map((request) => request.authorization)).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("a failed refresh is shared by every waiter and then retried", async () => {
    const server = new ChaosServer()
      .onToken({ status: 500, body: { message: "boom" } })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    const failures = await Promise.all(
      Array.from({ length: 4 }, () => client.getSeller({ sellerId: "s1" }).catch((err: unknown) => err))
    );
    expect(failures.every((error) => error instanceof Error)).toBe(true);
    expect(server.tokenCalls).toBe(1);
    expect(server.requests).toHaveLength(0);
    await expect(client.getSeller({ sellerId: "s1" })).resolves.toEqual({ id: "s1" });
    expect(server.tokenCalls).toBe(2);
  });

  test("a retried request does not refresh the token again", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 503 })
      .always("GET", SELLER, { status: 200, body: {} });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    await client.getSeller({ sellerId: "s1" });
    expect(server.hits("GET", SELLER)).toBe(2);
    expect(server.tokenCalls).toBe(1);
  });

  test("an empty token from the source is refused", async () => {
    const client = new OrchidClient({ fetch: new ChaosServer().fetch, tokenSource: { getToken: async () => "" } });
    await expect(client.getAccessToken()).rejects.toThrow("empty token");
  });

  test("getAccessToken without a token source explains itself", async () => {
    await expect(new OrchidClient().getAccessToken()).rejects.toThrow("No token source configured");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a tool survives a 503 retry storm", async () => {
    const server = new ChaosServer()
      .on("GET", SELLER, { status: 503 }, { status: 502 })
      .always("GET", SELLER, { status: 200, body: { id: "s1" } });
    const result = await createMcpServer(fastClient(server)).callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "s1" });
  });

  test("a timeout becomes an isError result, not a crash", async () => {
    const server = new ChaosServer().always("GET", SELLER, { hang: true });
    const mcp = createMcpServer(fastClient(server, { timeoutMs: 10, maxRetries: 0 }));
    const result = await mcp.callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request timed out");
  });

  test("a 204 delete returns ok for the seller lead tool", async () => {
    const server = new ChaosServer().always("DELETE", "/api/seller-register/pvt/seller-leads/{sellerLeadId}", {
      status: 204,
    });
    const result = await createMcpServer(fastClient(server)).callTool("remove_seller_lead", {
      sellerLeadId: "lead-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("a body-carrying tool forwards its JSON body", async () => {
    const server = new ChaosServer().always("PUT", "/api/seller-register/pvt/sellers/{id}/sales-channel/mapping", {
      status: 200,
      body: [{ marketplaceSalesChannel: 1, sellerChannel: "GCB" }],
    });
    const mcp = createMcpServer(fastClient(server));
    const result = await mcp.callTool("upsert_sales_channel_mapping", {
      sellerId: "s1",
      body: [{ marketplaceSalesChannel: 1, sellerChannel: "GCB" }],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(server.requests[0]?.body ?? "[]")).toEqual([
      { marketplaceSalesChannel: 1, sellerChannel: "GCB" },
    ]);
  });

  test("a malformed 200 makes the tool an error result", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 200, text: "oops" });
    const result = await createMcpServer(fastClient(server)).callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("every tool handler rejects hostile input without touching the network", async () => {
    const server = new ChaosServer();
    const mcp = createMcpServer(fastClient(server));
    for (const tool of mcp.tools) {
      const result = await tool.handler({
        sellerId: "../etc/passwd",
        sellerLeadId: "../x",
        categoryId: "../y",
        productId: "../z",
        skuId: "../w",
      });
      expect(result.isError).toBe(true);
    }
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: body and query edge cases", () => {
  test("a large but bounded commission batch is sent once", async () => {
    const server = new ChaosServer().always(
      "PUT",
      "/api/seller-register/pvt/sellers/{id}/commissions/categories",
      { status: 200, body: { ok: true } }
    );
    const batch = Array.from({ length: 400 }, (_value, index) => ({ ...commission, categoryId: String(index) }));
    await fastClient(server).bulkUpsertSellerCommissions({ sellerId: "s1" }, batch);
    const sent = JSON.parse(server.requests[0]?.body ?? "[]") as unknown[];
    expect(sent).toHaveLength(400);
    expect(server.requests).toHaveLength(1);
  });

  test("an oversized body is refused before the request", async () => {
    const server = new ChaosServer().always("POST", "/api/seller-register/pvt/sellers", { status: 200, body: {} });
    const huge = { id: "s1", name: "n", blob: "x".repeat(300_000) };
    await expect(fastClient(server).upsertSeller(huge)).rejects.toThrow("too large");
    expect(server.requests).toHaveLength(0);
  });

  test("the tenant query params are always forwarded", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 200, body: {} });
    await fastClient(server).getSeller({ sellerId: "s1", accountName: "other", environment: "vtexcommercestable" });
    const url = server.requests[0]?.url;
    expect(url?.searchParams.get("accountName")).toBe("other");
    expect(url?.searchParams.get("environment")).toBe("vtexcommercestable");
  });

  test("numeric query params are stringified", async () => {
    const server = new ChaosServer().always("GET", "/api/offer-manager/pvt/offers", { status: 200, body: [] });
    await fastClient(server).listMatchedOffers({ rows: 20, start: 40, sort: "availability,desc" });
    const params = server.requests[0]?.url.searchParams;
    expect(params?.get("rows")).toBe("20");
    expect(params?.get("start")).toBe("40");
    expect(params?.get("sort")).toBe("availability,desc");
  });

  test("a seller lead payload is serialized exactly once", async () => {
    const server = new ChaosServer().always("POST", LEADS, { status: 201, body: { id: "lead-1" } });
    await fastClient(server).createSellerLead(lead);
    expect(server.requests).toHaveLength(1);
    expect(JSON.parse(server.requests[0]?.body ?? "{}")).toMatchObject({ sellerName: "Seller" });
  });

  test("GET requests carry no body and no content type", async () => {
    const server = new ChaosServer().always("GET", SELLER, { status: 200, body: {} });
    await fastClient(server).getSeller({ sellerId: "s1" });
    expect(server.requests[0]?.body).toBeUndefined();
    expect(server.requests[0]?.headers.get("Content-Type")).toBeNull();
  });
});

describe("chaos: fetch contract", () => {
  test("every request carries the auth headers and a JSON accept", async () => {
    const server = new ChaosServer().always("GET", "/api/seller-register/pvt/sellers", { status: 200, body: [] });
    await fastClient(server, { appKey: "key", appToken: "tok" }).listSellers({ isActive: true });
    const request = server.requests[0];
    expect(request?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(request?.headers.get("X-VTEX-API-AppToken")).toBe("tok");
    expect(request?.headers.get("Accept")).toBe("application/json");
    expect(request?.url.searchParams.get("isActive")).toBe("true");
  });

  test("the injected fetch is the only network used", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    };
    await new OrchidClient({ fetch: fetchImpl }).getSeller({ sellerId: "s1" });
    expect(calls).toHaveLength(1);
  });

  test("a 404 from an unknown route is reported as an ApiError", async () => {
    const server = new ChaosServer();
    const error = await fastClient(server).getSeller({ sellerId: "s1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });
});

describe("chaos: token endpoint edge cases", () => {
  test("an empty access_token is refused before any API call", async () => {
    const server = new ChaosServer()
      .onToken({ status: 200, body: { access_token: "" } })
      .always("GET", SELLER, { status: 200, body: {} });
    const client = fastClient(server, { baseUrl: BASE, tokenSource: oauthTokenSource(server, BASE) });
    await expect(client.getSeller({ sellerId: "s1" })).rejects.toThrow("no access_token");
    expect(server.requests).toHaveLength(0);
  });
});
