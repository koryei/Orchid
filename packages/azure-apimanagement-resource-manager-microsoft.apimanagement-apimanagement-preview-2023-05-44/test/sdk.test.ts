import { afterEach, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockServer {
  baseUrl: string;
  requests: RecordedRequest[];
  stop: () => void;
}

const servers: MockServer[] = [];

const startServer = (
  responder: (request: RecordedRequest, attempt: number) => Response
): MockServer => {
  const requests: RecordedRequest[] = [];
  const instance = Bun.serve({
    port: 0,
    async fetch(request) {
      const body = request.body ? await request.text() : undefined;
      const recorded: RecordedRequest = {
        url: request.url,
        method: request.method.toUpperCase(),
        headers: new Headers(request.headers),
        body,
      };
      requests.push(recorded);
      return responder(recorded, requests.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${instance.port}`,
    requests,
    stop: () => {
      instance.stop(true);
    },
  };
  servers.push(mock);
  return mock;
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const basePath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  quotaCounterKey: "counter key/1",
};

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("SDK client", () => {
  it("exposes a manifest covering every spec operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(ids).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
  });

  it("lists quota counters with encoded path params, api-version and bearer auth", async () => {
    const server = startServer(() => json({ value: [{ counterKey: "k", periodKey: "p" }] }));
    const client = createClient({ baseUrl: server.baseUrl, token: "token-1" });
    const response = await client.QuotaByCounterKeys_ListByService({ path: basePath });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const first = server.requests[0];
    expect(first?.method).toBe("GET");
    expect(first?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(first?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/quotas/counter%20key%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });

  it("gets a single quota period and rejects a missing path parameter", async () => {
    const server = startServer(() => json({ counterKey: "k", periodKey: "p" }));
    const client = createClient({ baseUrl: server.baseUrl });
    await client.QuotaByPeriodKeys_Get({ path: { ...basePath, quotaPeriodKey: "2023-05" } });
    const url = new URL(server.requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/quotas/counter%20key%2F1/periods/2023-05")).toBe(true);
    await expect(
      client.QuotaByPeriodKeys_Get({ path: { ...basePath, quotaPeriodKey: "" } })
    ).rejects.toThrow(/Missing path parameter "quotaPeriodKey"/);
  });

  it("patches quota counter values with a JSON body", async () => {
    const server = startServer(() => json({ value: [] }));
    const client = createClient({ baseUrl: server.baseUrl });
    const response = await client.QuotaByCounterKeys_Update({
      path: basePath,
      body: { properties: { callsCount: 12, kbTransferred: 3.5 } },
    });
    expect(response.status).toBe(200);
    const first = server.requests[0];
    expect(first?.method).toBe("PATCH");
    expect(first?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(first?.body ?? "{}")).toEqual({
      properties: { callsCount: 12, kbTransferred: 3.5 },
    });
  });

  it("retries 429 responses honoring Retry-After before succeeding", async () => {
    const server = startServer((_request, attempt) =>
      attempt === 1
        ? json({ error: "throttled" }, 429, { "retry-after": "0" })
        : json({ counterKey: "k", periodKey: "p" })
    );
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.QuotaByPeriodKeys_Get({
      path: { ...basePath, quotaPeriodKey: "2023-05" },
    });
    expect(response.ok).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  it("surfaces 503 failures with status metadata after the retry budget", async () => {
    const server = startServer(() => json({ error: "unavailable" }, 503));
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1, maxRetries: 1 });
    const failure = client.QuotaByCounterKeys_ListByService({ path: basePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    expect(server.requests).toHaveLength(2);
  });
});

describe("MCP server", () => {
  it("exposes one strictly validated tool with a handler per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ path: basePath, unexpected: true }).success
      ).toBe(false);
    }
  });

  it("runs a tool handler through the SDK against the mock server", async () => {
    const server = startServer(() => json({ counterKey: "k", periodKey: "p" }));
    const mcp = createMcpServer({ baseUrl: server.baseUrl });
    const response = await mcp.callTool("apimanagement_quota_by_period_keys_get", {
      path: { ...basePath, quotaPeriodKey: "2023-05" },
    });
    expect(response.status).toBe(200);
    const url = new URL(server.requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/periods/2023-05")).toBe(true);
    expect(server.requests[0]?.method).toBe("GET");
  });

  it("forwards update bodies and rejects unknown tools", async () => {
    const server = startServer(() => json({ value: [] }));
    const mcp = createMcpServer({ baseUrl: server.baseUrl });
    await mcp.callTool("apimanagement_quota_by_counter_keys_update", {
      path: basePath,
      body: { properties: { callsCount: 1 } },
    });
    expect(server.requests[0]?.method).toBe("PATCH");
    expect(JSON.parse(server.requests[0]?.body ?? "{}")).toEqual({
      properties: { callsCount: 1 },
    });
    await expect(mcp.callTool("missing_tool", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  it("lists tool metadata for MCP discovery", () => {
    const mcp = createMcpServer();
    const listed = mcp.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("apimanagement_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
