import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientStatusResponse,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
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

const statusPayload: ClientStatusResponse = {
  config: [
    {
      node: { id: "envoy-1", cluster: "edge", userAgentName: "envoy" },
      xdsConfig: [{ status: "SYNCED" }, { status: "STALE" }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v2/discovery:client_status",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("trafficdirector.discovery.client_status");
  });
});

describe("OrchidClient", () => {
  test("clientStatus posts the request body and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(statusPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.clientStatus({
      body: { nodeMatchers: [{ nodeId: { exact: "envoy-1" } }] },
    });
    expect(result).toEqual(statusPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://trafficdirector.googleapis.com/v2/discovery:client_status");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      nodeMatchers: [{ nodeId: { exact: "envoy-1" } }],
    });
  });

  test("clientStatus forwards Google query parameters using wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({ config: [] }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.clientStatus({
      query: { alt: "json", prettyPrint: true, quotaUser: "quota-1", xgafv: "2" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("per-call query key overrides the client API key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      apiKey: "client-key",
      baseUrl: "https://example.test/api/",
    });
    await client.clientStatus({ query: { key: "call-key" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/discovery:client_status");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json(statusPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.clientStatus();
    expect(result).toEqual(statusPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.clientStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.clientStatus()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.clientStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.clientStatus({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://trafficdirector.googleapis.com" });
    expect(client.buildUrl("/v2/discovery:client_status").origin).toBe(
      "https://trafficdirector.googleapis.com"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v2/discovery:client_status"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("discovery_client_status handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(statusPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "discovery_client_status");
    if (!tool) {
      throw new Error("discovery_client_status tool missing");
    }
    const result = await tool.handler({ nodeMatchers: [{ nodeId: { prefix: "envoy" } }] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(statusPayload);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      nodeMatchers: [{ nodeId: { prefix: "envoy" } }],
    });
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("discovery_client_status", { nodeMatchers: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("discovery_client_status", {});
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
