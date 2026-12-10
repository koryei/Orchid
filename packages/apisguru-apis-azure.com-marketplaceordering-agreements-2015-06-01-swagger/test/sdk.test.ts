import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AgreementTerms,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const TERMS: AgreementTerms = {
  id: "id",
  name: "planid",
  type: "Microsoft.MarketplaceOrdering/offertypes",
  properties: {
    accepted: true,
    licenseTextLink: "test.licenseLink",
    plan: "planid",
    privacyPolicyLink: "test.privacyPolicyLink",
    product: "offid",
    publisher: "pubid",
    retrieveDatetime: "2017-08-15T11:33:07.12132Z",
    signature: "ASDFSDAFWEFASDGWERLWER",
  },
};

const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.MarketplaceOrdering/agreements/read", display: { provider: "Microsoft.MarketplaceOrdering" } }],
};

const TUPLE = { subscriptionId: "sub", publisherId: "pubid", offerId: "offid", planId: "planid" };
const OFFER_TYPE_TUPLE = { ...TUPLE, offerType: "virtualmachine" as const };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.MarketplaceOrdering/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/cancel",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/sign",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MarketplaceOrdering/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("marketplaceAgreementsList interpolates the subscription and returns an array", async () => {
    const { fetch, calls } = mockFetch(() => json([TERMS]));
    const client = createClient({ fetch });
    const result = await client.marketplaceAgreementsList({ subscriptionId: "sub id" });
    expect(result).toEqual([TERMS]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.MarketplaceOrdering/agreements");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
  });

  test("getAgreement, cancel and sign target the tuple paths with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(TERMS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    expect(await client.marketplaceAgreementsGetAgreement(TUPLE)).toEqual(TERMS);
    expect(await client.marketplaceAgreementsCancel(TUPLE)).toEqual(TERMS);
    expect(await client.marketplaceAgreementsSign(TUPLE)).toEqual(TERMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST"]);
    const base = "/subscriptions/sub/providers/Microsoft.MarketplaceOrdering/agreements/pubid/offers/offid/plans/planid";
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([base, `${base}/cancel`, `${base}/sign`]);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("marketplaceAgreementsGet reads the current agreement of an offer type", async () => {
    const { fetch, calls } = mockFetch(() => json(TERMS));
    const client = new OrchidClient({ fetch });
    expect(await client.marketplaceAgreementsGet(OFFER_TYPE_TUPLE)).toEqual(TERMS);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.MarketplaceOrdering/offerTypes/virtualmachine/publishers/pubid/offers/offid/plans/planid/agreements/current"
    );
    expect(calls[0]?.body).toBeNull();
  });

  test("marketplaceAgreementsCreate issues PUT with the serialized body", async () => {
    const { fetch, calls } = mockFetch(() => json(TERMS));
    const client = new OrchidClient({ fetch });
    const result = await client.marketplaceAgreementsCreate(OFFER_TYPE_TUPLE, TERMS);
    expect(result).toEqual(TERMS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(TERMS);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TERMS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.marketplaceAgreementsGetAgreement(TUPLE)).resolves.toEqual(TERMS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.MarketplaceOrdering/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.marketplaceAgreementsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.marketplaceAgreementsGetAgreement({ ...TUPLE, planId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /providers/Microsoft.MarketplaceOrdering/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("marketplace_agreements_list validates input and returns serialized data", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([TERMS])).fetch }));
    const invalid = await server.callTool("marketplace_agreements_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("marketplace_agreements_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify([TERMS]));
    expect(server.listTools()).toHaveLength(7);
  });

  test("agreement tuple tools report HTTP failures with their status", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}, 401)).fetch }));
    for (const name of [
      "marketplace_agreements_get_agreement",
      "marketplace_agreements_cancel",
      "marketplace_agreements_sign",
    ]) {
      const failure = await server.callTool(name, TUPLE);
      expect(failure.isError).toBe(true);
      expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    }
  });

  test("marketplace_agreements_create forwards the body and rejects an invalid offer type", async () => {
    const { fetch, calls } = mockFetch(() => json(TERMS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "marketplace_agreements_create");
    if (!tool) {
      throw new Error("marketplace_agreements_create tool missing");
    }
    const result = await tool.handler({ ...OFFER_TYPE_TUPLE, body: TERMS });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(TERMS);
    const bad = await tool.handler({ ...OFFER_TYPE_TUPLE, offerType: "container", body: TERMS });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain("Invalid input");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(TERMS)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
