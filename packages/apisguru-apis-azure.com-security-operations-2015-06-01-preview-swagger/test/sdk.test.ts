import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityOperationsClient,
  createClient,
  type FetchLike,
  type OperationList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.Security/operations/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Security",
        resource: "Operations",
        operation: "Read Operations",
        description: "Reads available operations",
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Security/operations?page=2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Security/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityOperationsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new SecurityOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Security/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://api.example.test/", apiVersion: "2099-01-01" });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new SecurityOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(flaky.calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const down = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const failing = new SecurityOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF header injection and cross-origin base URLs", async () => {
    const malformed = new SecurityOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new SecurityOperationsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new SecurityOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("times out a hanging request via AbortController", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new SecurityOperationsClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("security_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new SecurityOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "security_operations_list");
    if (!tool) {
      throw new Error("security_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(OPERATIONS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Security/operations");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new SecurityOperationsClient({ fetch }));
    const invalid = await server.callTool("security_operations_list", { apiVersion: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("security_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue is complete", () => {
    const server = createMcpServer(new SecurityOperationsClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-security-operations-2015-06-01-preview-swagger");
    expect(server.version).toBe("0.0.1");
    return server.callTool("does_not_exist", {}).then((unknown) => {
      expect(unknown.isError).toBe(true);
      expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
    });
  });
});
