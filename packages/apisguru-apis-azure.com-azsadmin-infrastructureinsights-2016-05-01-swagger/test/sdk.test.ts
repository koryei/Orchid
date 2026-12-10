import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  InfrastructureInsightsClient,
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

const OPERATIONS_PAYLOAD = {
  value: [
    {
      name: "Microsoft.InfrastructureInsights.Admin/operations/read",
      display: {
        provider: "Microsoft Infrastructure Insights",
        resource: "Operations",
        operation: "Read Operations",
        description: "Read the list of supported operations.",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.InfrastructureInsights.Admin/operations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("InfrastructureInsightsClient", () => {
  test("operationsList hits the management root and returns the operation list", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new InfrastructureInsightsClient({ fetch });
    const result = await client.operationsList();
    expect(JSON.stringify(result)).toBe(JSON.stringify(OPERATIONS_PAYLOAD));
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe("/providers/Microsoft.InfrastructureInsights.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsList forwards an explicit api-version and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://stack.test/suffix",
      apiVersion: "2019-01-01",
    });
    await client.operationsList({ apiVersion: "2015-06-01-preview" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://stack.test");
    expect(url.pathname).toBe("/providers/Microsoft.InfrastructureInsights.Admin/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("defaults api-version from the client options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "next" }));
    const client = new InfrastructureInsightsClient({ fetch, apiVersion: "2018-07-01" });
    const result = await client.operationsList({});
    expect(result.nextLink).toBe("next");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-07-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAYLOAD)
    );
    const client = new InfrastructureInsightsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value?.length).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new InfrastructureInsightsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new InfrastructureInsightsClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new InfrastructureInsightsClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new InfrastructureInsightsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new InfrastructureInsightsClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/providers/Microsoft.InfrastructureInsights.Admin/operations")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new InfrastructureInsightsClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /providers/Microsoft.InfrastructureInsights.Admin/operations"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new InfrastructureInsightsClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("operations tool missing");
    }
    const result = await tool.handler({ apiVersion: "2016-05-01" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(OPERATIONS_PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("rejects api-version values that do not match the date pattern", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new InfrastructureInsightsClient({ fetch }));
    const invalid = await server.callTool("infrastructure_insights_operations_list", {
      apiVersion: "latest",
    });
    expect(invalid.isError).toBe(true);
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new InfrastructureInsightsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("infrastructure_insights_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new InfrastructureInsightsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
