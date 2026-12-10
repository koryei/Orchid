import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceDiagnosticSettingsClient,
  createClient,
  type FetchLike,
  type ServiceDiagnosticSettingsResource,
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

const RESOURCE_URI =
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.Logic/workflows/wf1";

const SETTINGS: ServiceDiagnosticSettingsResource = {
  id: `${RESOURCE_URI}/diagnosticSettings/service`,
  location: "",
  name: "service",
  properties: {
    logs: [{ category: "WorkflowRuntime", enabled: true, retentionPolicy: { days: 0, enabled: false } }],
    metrics: [{ enabled: true, retentionPolicy: { days: 0, enabled: false }, timeGrain: "PT1M" }],
    storageAccountId:
      "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.Storage/storageAccounts/sa1",
    workspaceId: "",
  },
  type: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service",
      "PATCH /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service",
      "PUT /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceDiagnosticSettingsClient", () => {
  test("getServiceDiagnosticSettings targets the management host with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS));
    const client = new ServiceDiagnosticSettingsClient({ fetch, token: "secret-token" });
    const result = await client.getServiceDiagnosticSettings(RESOURCE_URI);
    expect(result).toEqual(SETTINGS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettings/service`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("updateServiceDiagnosticSettings PATCHes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS));
    const client = createClient({ fetch });
    const patch = { properties: { workspaceId: "" }, tags: { env: "test" } };
    const result = await client.updateServiceDiagnosticSettings(RESOURCE_URI, patch);
    expect(result).toEqual(SETTINGS);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(patch);
  });

  test("createOrUpdateServiceDiagnosticSettings PUTs the full resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateServiceDiagnosticSettings(RESOURCE_URI, SETTINGS);
    expect(result).toEqual(SETTINGS);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SETTINGS);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("retries 429 honouring Retry-After and surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SETTINGS)
    );
    const client = new ServiceDiagnosticSettingsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getServiceDiagnosticSettings(RESOURCE_URI)).resolves.toEqual(SETTINGS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceDiagnosticSettingsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getServiceDiagnosticSettings(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ServiceDiagnosticSettingsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getServiceDiagnosticSettings("/subscriptions/../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ServiceDiagnosticSettingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getServiceDiagnosticSettings(RESOURCE_URI)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(
      () => new ServiceDiagnosticSettingsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");

    const headerInjection = new ServiceDiagnosticSettingsClient({
      fetch: mockFetch(() => json(SETTINGS)).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(headerInjection.getServiceDiagnosticSettings(RESOURCE_URI)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("service_diagnostic_settings_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SETTINGS));
    const tools = createMcpTools(new ServiceDiagnosticSettingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_diagnostic_settings_get");
    if (!tool) {
      throw new Error("service_diagnostic_settings_get tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SETTINGS));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceDiagnosticSettingsClient({ fetch }));
    const invalid = await server.callTool("service_diagnostic_settings_update", {
      resourceUri: "",
      body: {},
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_diagnostic_settings_update", {
      resourceUri: RESOURCE_URI,
      body: { tags: { env: "test" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS));
    const server = createMcpServer(new ServiceDiagnosticSettingsClient({ fetch }));
    const result = await server.callTool("service_diagnostic_settings_create_or_update", {
      resourceUri: RESOURCE_URI,
      body: { location: "", properties: { workspaceId: "" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "", properties: { workspaceId: "" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
