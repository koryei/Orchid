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
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/microsoft.logic/workflows/wf1";
const SETTINGS_PATH = "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/service";

const SETTINGS_PAYLOAD: ServiceDiagnosticSettingsResource = {
  id: "diag-1",
  location: "",
  name: "service",
  type: "",
  properties: {
    logs: [{ category: "WorkflowRuntime", enabled: true, retentionPolicy: { days: 0, enabled: false } }],
    metrics: [{ enabled: true, retentionPolicy: { days: 0, enabled: false }, timeGrain: "PT1M" }],
    storageAccountId:
      "/subscriptions/df602c9c-7aa0-407d-a6fb-eb20c8bd1192/resourceGroups/apptest/providers/Microsoft.Storage/storageAccounts/appteststorage1",
    workspaceId: "",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SETTINGS_PATH}`,
      `PUT ${SETTINGS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceDiagnosticSettingsClient", () => {
  test("get targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS_PAYLOAD));
    const client = new ServiceDiagnosticSettingsClient({ fetch, token: "secret-token" });
    const result = await client.getServiceDiagnosticSettings(RESOURCE_URI);
    expect(result).toEqual(SETTINGS_PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettings/service`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-07-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdate sends a JSON body via PUT and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS_PAYLOAD));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateServiceDiagnosticSettings(RESOURCE_URI, SETTINGS_PAYLOAD);
    expect(result).toEqual(SETTINGS_PAYLOAD);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SETTINGS_PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2015-07-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SETTINGS_PAYLOAD)
    );
    const client = new ServiceDiagnosticSettingsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getServiceDiagnosticSettings(RESOURCE_URI)).resolves.toEqual(SETTINGS_PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceDiagnosticSettingsClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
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
    await expect(traversal.getServiceDiagnosticSettings("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ServiceDiagnosticSettingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getServiceDiagnosticSettings(RESOURCE_URI)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new ServiceDiagnosticSettingsClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/providers/microsoft.insights/diagnosticSettings/service"
      )
    ).toThrow("Unsupported protocol");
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
    const { fetch, calls } = mockFetch(() => json(SETTINGS_PAYLOAD));
    const tools = createMcpTools(new ServiceDiagnosticSettingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_diagnostic_settings_get");
    if (!tool) {
      throw new Error("service_diagnostic_settings_get tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SETTINGS_PAYLOAD));
    expect(calls[0]?.method).toBe("GET");
  });

  test("create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceDiagnosticSettingsClient({ fetch }));
    const invalid = await server.callTool("service_diagnostic_settings_create_or_update", {
      resourceUri: "",
      body: SETTINGS_PAYLOAD,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("service_diagnostic_settings_create_or_update", {
      resourceUri: RESOURCE_URI,
      body: SETTINGS_PAYLOAD,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
