import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BASE_URL,
  OPERATIONS_FIRST_PAGE,
  OPERATIONS_PAGE,
  OPERATIONS_SECOND_PAGE,
  OPERATIONS_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

function pagedFetch(): { fetch: FetchLike; calls: Recorded[] } {
  return mockFetch((url) =>
    url.searchParams.get("$skiptoken") === "page2" ? json(OPERATIONS_SECOND_PAGE) : json(OPERATIONS_FIRST_PAGE)
  );
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${OPERATIONS_TEMPLATE}`]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe(BASE_URL);
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_TEMPLATE);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("operationsList honours an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAGE));
    const client = createClient({ fetch });
    await client.operationsList({ apiVersion: "2019-06-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    await client.operationsList({}, { apiVersion: "2020-01-01" });
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("operationsListAll follows nextLink and reuses paging query parameters", async () => {
    const { fetch, calls } = pagedFetch();
    const client = new OrchidClient({ fetch });
    const all = await client.operationsListAll();
    expect(all).toHaveLength(4);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[1]?.url.searchParams.get("$skiptoken")).toBe("page2");
  });

  test("operationsListAll refuses a nextLink pointing at another origin", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.example.com/providers/Microsoft.Network/operations" })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.operationsListAll()).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAGE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.operationsList();
    await client.operationsList();
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthenticationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/{provider}/operations", { provider: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/providers/{provider}/operations", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes a tool for the OpenAPI operation with strict Zod schemas", () => {
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2018-01-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS_PAGE));
  });

  test("operations_summary flattens display metadata", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("operations_summary", {});
    expect(result.isError).toBeUndefined();
    const summary = JSON.parse(result.content[0]?.text ?? "{}") as {
      count: number;
      nextLink: string | null;
      operations: { name: string | null; provider: string | null }[];
    };
    expect(summary.count).toBe(3);
    expect(summary.nextLink).toBeNull();
    expect(summary.operations[0]?.name).toBe("Microsoft.Network/localnetworkgateways/read");
    expect(summary.operations[0]?.provider).toBe("Microsoft Network");
  });

  test("operations_list_all follows nextLink and honours maxOperations", async () => {
    const { fetch, calls } = pagedFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("operations_list_all", { maxOperations: 2 });
    expect(result.isError).toBeUndefined();
    const operations = JSON.parse(result.content[0]?.text ?? "[]") as { name?: string }[];
    expect(operations).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("operations_list", { apiVersion: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(OPERATIONS_PAGE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
