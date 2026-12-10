import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GoDaddyDomainsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://api.ote.test";

describe("SDK endpoint manifest", () => {
  test("declares 53 unique operations covering every OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS.length).toBe(53);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(53);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /v1/domains")).toBe(true);
    expect(keys.has("DELETE /v1/domains/{domain}/records/{type}/{name}")).toBe(true);
    expect(keys.has("POST /v2/customers/{customerId}/domains/{domain}/transferOutReject")).toBe(true);
  });
});

describe("GoDaddyDomainsClient", () => {
  test("lists domains and serializes array query parameters as comma lists", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ domain: "a.com", domainId: 1, status: "ACTIVE" }]) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const domains = await client.listDomains({ statuses: ["ACTIVE", "EXPIRED"], includes: ["authCode"], limit: 5, marker: "a.com" });
    expect(domains.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/domains");
    expect(url.searchParams.get("statuses")).toBe("ACTIVE,EXPIRED");
    expect(url.searchParams.get("includes")).toBe("authCode");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("marker")).toBe("a.com");
  });

  test("posts a bulk availability body and parses the JSON response", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ domains: [{ domain: "a.com", available: true, definitive: true }] }) },
    ]);
    const client = new GoDaddyDomainsClient({ baseUrl: BASE, fetch });
    const result = await client.checkAvailabilityBulk(["a.com", "b.com"], "FULL");
    expect(result.domains[0]?.available).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(["a.com", "b.com"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("checkType")).toBe("FULL");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ domain: "a b.com" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getDomain("a b.com");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/domains/a%20b.com");
    expect(() => buildUrl(BASE, "/v1/domains/{domain}", { domain: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/domains/{domain}", {})).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify([{ name: "com", type: "GENERIC" }]) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const tlds = await client.listTlds();
    expect(tlds).toEqual([{ name: "com", type: "GENERIC" }]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 and then gives up with an ApiError", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: JSON.stringify({ code: "TOO_MANY_REQUESTS" }), headers: { "retry-after": "0" } },
      { status: 429, body: JSON.stringify({ code: "TOO_MANY_REQUESTS" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 1 });
    const failure = client.getMaintenance("m-1");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and parsed body for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: "NOT_FOUND", message: "nope" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    try {
      await client.getDomain("missing.com");
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ code: "NOT_FOUND", message: "nope" });
    }
  });

  test("sends sso-key authorization and shopper header", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "key", apiSecret: "secret", shopperId: "12345" });
    await client.cancelDomain("a.com");
    expect(calls[0]?.headers.get("authorization")).toBe("sso-key key:secret");
    expect(calls[0]?.headers.get("x-shopper-id")).toBe("12345");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listTlds()).rejects.toThrow();
  });

  test("treats a 203 partial success as a successful response", async () => {
    const { fetch } = mockFetch([{ status: 203, body: JSON.stringify({ domains: [], errors: [{ code: "E" }] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.checkAvailabilityBulk(["a.com"]);
    expect(result.errors?.length).toBe(1);
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and executable handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ domain: "chat.com", domainId: "1" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("godaddy_getV2", { customerId: "c1", domain: "chat.com" }, context);
    expect(result).toEqual({ domain: "chat.com", domainId: "1" });
    expect(calls[0]?.url.endsWith("/v2/customers/c1/domains/chat.com")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("godaddy_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("godaddy_getV2", { customerId: "", domain: "a.com" }, context)).rejects.toThrow();
    await expect(callTool("godaddy_tlds", { extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("godaddy_domainsForwardsGet", {}, context)).rejects.toThrow();
  });

  test("passes a forwarding rule through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "godaddy_domainsForwardsPut",
      { customerId: "c1", fqdn: "www.a.com", type: "MASKED", url: "https://a.com" },
      context
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.endsWith("/v2/customers/c1/domains/forwards/www.a.com")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").type).toBe("MASKED");
  });

  test("serializes array query parameters for notification opt-in", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool("godaddy_optInNotificationTypes", { customerId: "c1", types: ["EXPIRY", "RENEW"] }, context);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/customers/c1/domains/notifications/optIn");
    expect(url.searchParams.get("types")).toBe("EXPIRY,RENEW");
  });
});
