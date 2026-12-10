import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const domain: Record<string, unknown> = {
  id: "1234",
  domain: "234.hs-sites.com",
  isResolving: true,
  isUsedForBlogPost: true,
  isUsedForEmail: false,
  isUsedForKnowledge: false,
  isUsedForLandingPage: false,
  isUsedForSitePage: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /cms/v3/domains/",
      "GET /cms/v3/domains/{domainId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDomains decodes the paged envelope and forwards filters", async () => {
    const payload = { results: [domain], total: 1, paging: { next: { after: "abc" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const page = await client.listDomains({
      limit: 5,
      archived: false,
      sort: ["createdAt", "domain"],
      after: "cursor",
    });
    expect(page.total).toBe(1);
    expect(page.results).toHaveLength(1);
    expect(page.paging?.next?.after).toBe("abc");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.hubapi.com");
    expect(url.pathname).toBe("/cms/v3/domains/");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("archived")).toBe("false");
    expect(url.searchParams.get("after")).toBe("cursor");
    expect(url.searchParams.getAll("sort")).toEqual(["createdAt", "domain"]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDomain interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(domain));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.getDomain("1234/5678");
    expect(result.domain).toBe("234.hs-sites.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/cms/v3/domains/1234%2F5678");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getDomain rejects an empty domain id without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(domain));
    const client = new OrchidClient({ fetch });
    await expect(client.getDomain("")).rejects.toThrow("domainId must be a non-empty string");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(domain)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getDomain("1234");
    expect(result.id).toBe("1234");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDomains().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listDomains()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDomain("1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDomains({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/cms/v3/domains/")).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/cms/v3/domains/{domainId}")).toThrow(
      "Missing path parameter: domainId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /cms/v3/domains/", "GET /cms/v3/domains/{domainId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_domains handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [domain], total: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_domains");
    if (!tool) {
      throw new Error("list_domains tool missing");
    }
    const result = await tool.handler({ limit: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ results: [domain], total: 1 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("2");
  });

  test("get_domain handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_domain", { domainId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_domain", { domainId: "1234" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const success = await server.callTool("get_domain", {});
    expect(success.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
