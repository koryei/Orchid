import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureBridgeClient,
  DEFAULT_API_VERSION,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const OPERATIONS_PAYLOAD = {
  value: [
    {
      name: "Microsoft.AzureBridge.Admin/operations/read",
      display: {
        provider: "Microsoft Azure Bridge",
        resource: "Operations",
        operation: "Get Operations",
        description: "Returns the list of support REST operations.",
      },
    },
  ],
  nextLink: "https://adminmanagement.local.azurestack.external/providers/Microsoft.AzureBridge.Admin/operations?page=2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the AzureBridge admin spec", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.AzureBridge.Admin/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AzureBridgeClient", () => {
  test("operationsList requests the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new AzureBridgeClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.AzureBridge.Admin/operations/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe("/providers/Microsoft.AzureBridge.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsList honours a per-call api-version and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "secret-token", baseUrl: "https://example.test/root/" });
    await client.operationsList({ apiVersion: "2016-05-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/root/providers/Microsoft.AzureBridge.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAllOperations follows nextLink pages and flattens the values", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second" }] })
        : json({ value: [{ name: "first" }], nextLink: `${url.origin}${url.pathname}?page=2` })
    );
    const client = new AzureBridgeClient({ fetch });
    const operations = await client.listAllOperations();
    expect(operations.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("listAllOperations refuses an off-origin nextLink (SSRF guard)", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new AzureBridgeClient({ fetch });
    await expect(client.listAllOperations()).rejects.toThrow("origin mismatch");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new AzureBridgeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AzureBridgeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new AzureBridgeClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AzureBridgeClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AzureBridgeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new AzureBridgeClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.AzureBridge.Admin/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /providers/Microsoft.AzureBridge.Admin/operations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ apiVersion: "not-a-version" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("operations tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new AzureBridgeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_bridge_operations_list");
    if (!tool) {
      throw new Error("azure_bridge_operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2016-01-01" });
    expect(result.isError).toBeUndefined();
    const parsed: unknown = JSON.parse(result.content[0]?.text ?? "null");
    expect(parsed).toEqual(OPERATIONS_PAYLOAD);
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new AzureBridgeClient({ fetch }));
    const invalid = await server.callTool("azure_bridge_operations_list", { apiVersion: "bad" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_bridge_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new AzureBridgeClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.listTools().map((entry) => entry.name)).toEqual(MCP_TOOLS.map((entry) => entry.name));
  });
});
