import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "Default-ResourceGroup";
const NAME = "SampleDiagSetting";
const BASE_PATH = `/subscriptions/${SUB}/resourcegroups/${RG}/providers/microsoft.insights/guestDiagnosticSettings/${NAME}`;
const RESOURCE = {
  id: BASE_PATH,
  location: "West US",
  name: NAME,
  type: "Microsoft.Insights/guestDiagnosticSettings",
  properties: {
    osType: "Windows" as const,
    dataSources: [
      {
        kind: "PerformanceCounter" as const,
        configuration: { perfCounters: [{ name: "\\Process(_Total)\\%Processor Time", samplingPeriod: "PT1M" }] },
        sinks: [{ kind: "LogAnalytics" as const }],
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`PUT ${SDK_ENDPOINTS[5]?.path ?? ""}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings"
    );
  });
});

describe("OrchidClient", () => {
  test("list sends api-version and decodes the payload", async () => {
    const payload = { value: [RESOURCE], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.list(SUB)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/microsoft.insights/guestDiagnosticSettings`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup uses the resourceGroups casing of the spec", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listByResourceGroup(RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/guestDiagnosticSettings`
    );
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdate(RG, NAME, RESOURCE);
    expect(result.name).toBe(NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RESOURCE);
  });

  test("update PATCHes a partial body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...RESOURCE, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.update(RG, NAME, { tags: { env: "test" } });
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("get and delete address the resource-scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RESOURCE) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const fetched = await client.get(RG, NAME);
    expect(fetched.properties.osType).toBe("Windows");
    await expect(client.delete(RG, NAME)).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE_PATH);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, CRLF path segments and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.list()).toThrow("subscriptionId");
    const scoped = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB });
    expect(() => scoped.get("rg\r\nInjected: 1", NAME)).toThrow("CRLF");
    expect(() => scoped.get("../etc/passwd", NAME)).toThrow("Unsafe path parameter");
    expect(() => scoped.get(RG, NAME, undefined)).toBeDefined();
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "guest_diagnostics_settings_get");
    if (!tool) {
      throw new Error("guest_diagnostics_settings_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, diagnosticSettingsName: NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RESOURCE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE_PATH);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("guest_diagnostics_settings_create_or_update", {
      resourceGroupName: RG,
      diagnosticSettingsName: NAME,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("guest_diagnostics_settings_create_or_update", {
      resourceGroupName: RG,
      diagnosticSettingsName: NAME,
      body: RESOURCE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("list handler forwards the subscription and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("guest_diagnostics_settings_list", { subscriptionId: SUB });
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/microsoft.insights/guestDiagnosticSettings`
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
