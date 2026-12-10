import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION,
  SUB_ID,
  USAGES_PAGE_ONE,
  USAGES_PAGE_TWO,
  USAGES_PATH,
  USAGES_TEMPLATE,
  VIRTUAL_NETWORKS_USAGE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers the single OpenAPI path and method", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([`GET ${USAGES_TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_List");
  });
});

describe("OrchidClient", () => {
  test("listUsages hits the location path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE_ONE));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listUsages({ location: LOCATION });
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(USAGES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAllUsages follows nextLink across pages", async () => {
    const { fetch, calls } = mockFetch((_url, call) => json(call === 1 ? USAGES_PAGE_ONE : USAGES_PAGE_TWO));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const usages = await client.listAllUsages({ location: LOCATION });
    expect(usages.map((usage) => usage.name?.value)).toEqual([
      "VirtualNetworks",
      "PublicIPAddresses",
      "NetworkWatchers",
    ]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.searchParams.get("$skiptoken")).toBe("page2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(USAGES_PAGE_ONE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listUsages({ location: LOCATION });
    expect(result.value?.length).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages({ location: LOCATION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listUsages({ location: LOCATION })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listUsages({ location: LOCATION })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(USAGES_TEMPLATE, { location: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(USAGES_TEMPLATE, { location: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(USAGES_TEMPLATE, { location: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/usages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(USAGES_PAGE_ONE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listUsages({ location: LOCATION })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects a nextLink pointing at another origin", async () => {
    const { fetch } = mockFetch(() => json(USAGES_PAGE_ONE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.getNextPage("https://evil.example.com/steal")).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listUsages({ location: LOCATION }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE_ONE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listUsages({ location: LOCATION });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes tools for the OpenAPI operation with strict Zod schemas", () => {
    const endpointKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(endpointKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(endpointKeys);
  });

  test("usages_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(USAGES_PAGE_ONE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGES_PAGE_ONE));
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("usages_list", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", { subscriptionId: SUB_ID, location: LOCATION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("usages_quota_pressure summarizes usages at or above 80% of their limit", async () => {
    const { fetch } = mockFetch((_url, call) => json(call === 1 ? USAGES_PAGE_ONE : USAGES_PAGE_TWO));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("usages_quota_pressure", { subscriptionId: SUB_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    const summary = JSON.parse(result.content[0]?.text ?? "{}");
    expect(summary.total).toBe(3);
    expect(summary.nearLimit.map((entry: { name: string }) => entry.name)).toEqual([
      "NetworkWatchers",
      "PublicIPAddresses",
    ]);
    expect(summary.byName.VirtualNetworks).toBe(1);
  });

  test("usages_list_all returns every page and unknown tools error", async () => {
    const { fetch } = mockFetch((_url, call) => json(call === 1 ? USAGES_PAGE_ONE : USAGES_PAGE_TWO));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("usages_list_all", { subscriptionId: SUB_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    const usages = JSON.parse(result.content[0]?.text ?? "[]");
    expect(usages[0]).toEqual(VIRTUAL_NETWORKS_USAGE);
    expect(usages).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
