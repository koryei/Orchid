import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DynamicsTelemetryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Operation,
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

const OPERATIONS: readonly Operation[] = [
  {
    name: "microsoft.dynamicstelemetry/tenants/providers/Microsoft.Insights/logDefinitions/read",
    isDataAction: false,
    origin: "system",
    display: {
      provider: "Microsoft Dynamics Telemetry",
      resource: "Log definition",
      operation: "Read tenants log definitions",
      description: "Gets the available logs for tenants",
    },
    properties: {
      serviceSpecification: {
        logSpecifications: [{ name: "TenantLog", displayName: "Tenant log", blobDuration: "PT1H" }],
      },
    },
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.DynamicsTelemetry/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DynamicsTelemetryClient", () => {
  test("listOperations targets the management host with api-version and decodes the array payload", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new DynamicsTelemetryClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DynamicsTelemetry/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-24");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("listOperations maps 204 No Content to an empty operation list", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual([]);
  });

  test("a caller supplied AbortSignal aborts the in-flight request", async () => {
    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new DynamicsTelemetryClient({ fetch: hanging, maxRetries: 0 });
    const pending = client.listOperations({ signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new DynamicsTelemetryClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DynamicsTelemetryClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, path traversal and non-http base URLs", async () => {
    const malformed = new DynamicsTelemetryClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const traversal = new DynamicsTelemetryClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => traversal.resolvePath("/tenants/{tenantId}", { tenantId: ".." })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => traversal.resolvePath("/tenants/{tenantId}", {})).toThrow(
      "Missing path parameter: tenantId"
    );

    expect(() =>
      new DynamicsTelemetryClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });

  test("refuses to send CRLF-injected header values", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new DynamicsTelemetryClient({
      fetch,
      headers: { "X-Trace": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new DynamicsTelemetryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("callTool reports HTTP failures and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DynamicsTelemetryClient({ fetch }));
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
