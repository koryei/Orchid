import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkOperationsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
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

const OPERATIONS: OperationListResult = {
  value: [
    { name: "Microsoft.Network/localnetworkgateways/read", origin: "user" },
    { name: "Microsoft.Network/virtualNetworks/write", origin: "user" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Network/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("NetworkOperationsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new NetworkOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("listOperations honours an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = createClient({ fetch, apiVersion: "2018-06-01" });
    await client.listOperations({ apiVersion: "2019-02-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-02-01");
  });

  test("listAllOperations follows same-origin nextLink pagination", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === null
        ? json({ value: [{ name: "page-1" }], nextLink: "/providers/Microsoft.Network/operations?$skiptoken=abc" })
        : json({ value: [{ name: "page-2" }] })
    );
    const client = createClient({ fetch });
    const all = await client.listAllOperations();
    expect(all.map((entry) => entry.name)).toEqual(["page-1", "page-2"]);
    expect(calls).toHaveLength(2);
    const second = new URL(calls[1]?.url ?? "");
    expect(second.origin).toBe("https://management.azure.com");
    expect(second.searchParams.get("$skiptoken")).toBe("abc");
    expect(second.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("listAllOperations stops at maxPages and rejects cross-origin nextLink", async () => {
    const looping = mockFetch(() =>
      json({ value: [{ name: "again" }], nextLink: "/providers/Microsoft.Network/operations?page=2" })
    );
    const client = createClient({ fetch: looping.fetch });
    const capped = await client.listAllOperations({ maxPages: 2 });
    expect(capped).toHaveLength(2);
    expect(looping.calls).toHaveLength(2);

    const hostile = mockFetch(() => json({ value: [], nextLink: "https://attacker.example/steal" }));
    const guarded = createClient({ fetch: hostile.fetch });
    await expect(guarded.listAllOperations()).rejects.toThrow("URL origin mismatch (SSRF blocked)");
    expect(hostile.calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new NetworkOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, unsupported protocols and CRLF header injection", async () => {
    const malformed = new NetworkOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const injected = new NetworkOperationsClient({
      fetch: mockFetch(() => json(OPERATIONS)).fetch,
      headers: { "X-Trace": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the in-flight request when the caller signal fires", async () => {
    const slow: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }
        setTimeout(() => resolve(json(OPERATIONS)), 5_000);
      });
    const client = new NetworkOperationsClient({ fetch: slow, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listOperations({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const toolEndpoints = [...new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))];
    expect(toolEndpoints).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new NetworkOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_operations_list");
    if (!tool) {
      throw new Error("network_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("network_operations_list_all validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkOperationsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("network_operations_list_all", { maxPages: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });

  test("network_operations_list_all tool flattens paginated results", async () => {
    const { fetch } = mockFetch((url) =>
      url.searchParams.get("$skiptoken") === null
        ? json({ value: [{ name: "first" }], nextLink: "/providers/Microsoft.Network/operations?$skiptoken=2" })
        : json({ value: [{ name: "second" }] })
    );
    const server = createMcpServer(new NetworkOperationsClient({ fetch }));
    const result = await server.callTool("network_operations_list_all", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([{ name: "first" }, { name: "second" }]);
  });
});
