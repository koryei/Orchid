import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkManagementClient,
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

const operationsPayload = {
  value: [
    {
      name: "Microsoft.Network/localnetworkgateways/read",
      display: {
        provider: "Microsoft Network",
        resource: "LocalNetworkGateway",
        operation: "Get LocalNetworkGateway",
        description: "Gets LocalNetworkGateway",
      },
      origin: "user,system",
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?page=2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Network/operations",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("NetworkManagementClient", () => {
  test("operationsList hits the operations path with the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json(operationsPayload));
    const client = new NetworkManagementClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe(
      "https://management.azure.com/providers/Microsoft.Network/operations?page=2"
    );
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("a custom api-version and base URL are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.operationsList("2019-01-01");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new NetworkManagementClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/providers/Microsoft.Network/operations"
      )
    ).toThrow("Unsupported protocol");
    const client = new NetworkManagementClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/providers/Microsoft.Network/operations").toString()).toBe(
      "https://example.test/providers/Microsoft.Network/operations"
    );
    expect(() => client.buildUrl("/{missing}")).toThrow("Missing required path parameter");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const client = new NetworkManagementClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/{name}", { name: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{name}", { name: "a/b" })).toThrow("Unsafe path parameter");
    const injected = new NetworkManagementClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NetworkManagementClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkManagementClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new NetworkManagementClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.operationsList(undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(operationsPayload));
    const tools = createMcpTools(new NetworkManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(operationsPayload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-07-01");
  });

  test("list_operations validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new NetworkManagementClient({ fetch, maxRetries: 0 }));
    const invalidVersion = await server.callTool("list_operations", { "api-version": "not-a-date" });
    expect(invalidVersion.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("list_operations", { "api-version": "2018-07-01" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new NetworkManagementClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-operation-2018-07-01-swagger");
    expect(server.version).toBe("2018-07-01");
  });
});
