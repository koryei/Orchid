import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TldLegalAgreementCollection,
  type TopLevelDomain,
  type TopLevelDomainCollection,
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

const DOMAIN: TopLevelDomain = {
  id: "/subscriptions/sub/providers/Microsoft.DomainRegistration/topLevelDomains/com",
  name: "com",
  properties: { privacy: true },
  type: "Microsoft.DomainRegistration/topLevelDomains",
};

const COLLECTION: TopLevelDomainCollection = {
  value: [DOMAIN, { name: "net", properties: { privacy: true } }],
};

const AGREEMENTS: TldLegalAgreementCollection = {
  value: [
    { agreementKey: "DNRA", content: "<p>terms</p>", title: "Domain Name Registration Agreement" },
    { agreementKey: "DNPA", content: "<p>proxy</p>", title: "Domain Name Proxy Agreement" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("topLevelDomainsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.topLevelDomainsList({ subscriptionId: "34adfa4f" });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/34adfa4f/providers/Microsoft.DomainRegistration/topLevelDomains"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topLevelDomainsGet interpolates and encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(DOMAIN));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.topLevelDomainsGet({ subscriptionId: "sub id", name: "co.uk" });
    expect(result).toEqual(DOMAIN);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.DomainRegistration/topLevelDomains/co.uk"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("topLevelDomainsListAgreements posts the agreement option as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(AGREEMENTS));
    const client = new OrchidClient({ fetch });
    const result = await client.topLevelDomainsListAgreements({
      subscriptionId: "sub",
      name: "in",
      agreementOption: { forTransfer: true, includePrivacy: false },
    });
    expect(result.value).toHaveLength(2);
    expect(result.value[0]?.agreementKey).toBe("DNRA");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ forTransfer: true, includePrivacy: false });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.DomainRegistration/topLevelDomains/in/listAgreements"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DOMAIN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.topLevelDomainsGet({ subscriptionId: "s", name: "com" })
    ).resolves.toEqual(DOMAIN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topLevelDomainsList({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Invalid" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.topLevelDomainsGet({ subscriptionId: "s", name: "com" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.topLevelDomainsList({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers")).toThrow("Unsupported protocol");
    expect(() => client.topLevelDomainsGet({ subscriptionId: "", name: "com" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.topLevelDomainsGet({ subscriptionId: "s", name: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(DOMAIN));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.topLevelDomainsGet({ subscriptionId: "s", name: "com" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.topLevelDomainsList({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(3);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("top_level_domains_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "top_level_domains_list");
    if (!tool) {
      throw new Error("top_level_domains_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("top_level_domains_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("top_level_domains_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("top_level_domains_get", {
      subscriptionId: "s",
      name: "com",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("top_level_domains_list_agreements returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(AGREEMENTS)).fetch }));
    const ok = await server.callTool("top_level_domains_list_agreements", {
      subscriptionId: "sub",
      name: "com",
      agreementOption: { includePrivacy: true },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(AGREEMENTS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
