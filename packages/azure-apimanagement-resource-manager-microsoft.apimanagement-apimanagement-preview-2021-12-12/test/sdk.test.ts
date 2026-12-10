import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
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

const ids = {
  subscriptionId: "sub-123",
  resourceGroupName: "rg-apim",
  serviceName: "apim-prod",
};

const params = {
  ...ids,
  body: { destination: { address: "example.com", port: 443 }, protocol: "HTTPS" as const },
};

const toolInput = {
  ...ids,
  destination: { address: "example.com", port: 443 },
  protocol: "HTTPS" as const,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PerformConnectivityCheckAsync");
  });
});

describe("OrchidClient", () => {
  test("performConnectivityCheckAsync builds the ARM path, api-version and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected", hops: [] }));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.performConnectivityCheckAsync(params);
    expect(result).toEqual({ connectionStatus: "Connected", hops: [] });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-apim/providers/Microsoft.ApiManagement/service/apim-prod/connectivityCheck"
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(params.body);
  });

  test("honours an apiVersion override and a token provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected" }));
    const client = createClient({
      fetch,
      baseUrl: "https://management.example.test/",
      tokenProvider: () => "dynamic-token",
    });
    await client.performConnectivityCheckAsync({ ...params, apiVersion: "2099-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("encodes path parameters instead of allowing path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected" }));
    const client = new OrchidClient({ fetch });
    await client.performConnectivityCheckAsync({ ...params, serviceName: "apim/../../evil" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("service/apim%2F..%2F..%2Fevil/connectivityCheck");
  });

  test("returns the long-running operation handle on 202", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/op/1", "Retry-After": "7" },
        })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.performConnectivityCheckAsync(params);
    expect(result).toEqual({ status: 202, location: "https://management.azure.com/op/1", retryAfterSeconds: 7 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ connectionStatus: "Connected" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.performConnectivityCheckAsync(params)).resolves.toEqual({ connectionStatus: "Connected" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.performConnectivityCheckAsync(params).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.performConnectivityCheckAsync(params)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.performConnectivityCheckAsync(params)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.performConnectivityCheckAsync(params, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injecting = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injecting.performConnectivityCheckAsync(params)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("perform_connectivity_check handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ connectionStatus: "Connected", probesSent: 4 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "perform_connectivity_check");
    if (!tool) {
      throw new Error("perform_connectivity_check tool missing");
    }
    const result = await tool.handler(toolInput);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ connectionStatus: "Connected", probesSent: 4 }));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      destination: { address: "example.com", port: 443 },
      protocol: "HTTPS",
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("perform_connectivity_check", {
      ...toolInput,
      destination: { address: "", port: 0 },
    });
    expect(invalid.isError).toBe(true);
    const traversal = await server.callTool("perform_connectivity_check", { ...toolInput, serviceName: "../escape" });
    expect(traversal.isError).toBe(true);
    const failure = await server.callTool("perform_connectivity_check", toolInput);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
