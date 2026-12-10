import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiagnosticSettingsClient,
  SDK_ENDPOINTS,
  createClient,
  type DiagnosticSettingsResource,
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
  "subscriptions/11111111-2222-3333-4444-555555555555/resourcegroups/rg1/providers/microsoft.logic/workflows/wf1";
const SETTING_NAME = "mysetting";
const SETTINGS_BASE = `/${RESOURCE_URI}/providers/microsoft.insights/diagnosticSettings`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings",
      "DELETE /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
      "GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
      "PUT /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DiagnosticSettingsClient", () => {
  test("listDiagnosticSettings targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: "/diagnosticSettings/mysetting", name: SETTING_NAME, properties: { workspaceId: "" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DiagnosticSettingsClient({ fetch, token: "secret-token" });
    const result = await client.listDiagnosticSettings(RESOURCE_URI);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SETTINGS_BASE);
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getDiagnosticSetting keeps the multi-segment resourceUri and encodes the name", async () => {
    const setting: DiagnosticSettingsResource = { name: SETTING_NAME, id: "id-1", type: "" };
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = createClient({ fetch });
    const result = await client.getDiagnosticSetting(RESOURCE_URI, "my setting/1");
    expect(result).toEqual(setting);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SETTINGS_BASE}/my%20setting%2F1`);
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
  });

  test("createOrUpdateDiagnosticSetting sends a JSON body", async () => {
    const body: DiagnosticSettingsResource = {
      properties: {
        eventHubName: "myeventhub",
        logs: [{ category: "WorkflowRuntime", enabled: true, retentionPolicy: { days: 0, enabled: false } }],
        metrics: [{ category: "WorkflowMetrics", enabled: true, retentionPolicy: { days: 0, enabled: false } }],
        storageAccountId: "/subscriptions/s/resourceGroups/r/providers/Microsoft.Storage/storageAccounts/a",
        workspaceId: "",
      },
    };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateDiagnosticSetting(RESOURCE_URI, SETTING_NAME, body);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SETTINGS_BASE}/${SETTING_NAME}`);
  });

  test("deleteDiagnosticSetting resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteDiagnosticSetting(RESOURCE_URI, SETTING_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: SETTING_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new DiagnosticSettingsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDiagnosticSettings(RESOURCE_URI)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DiagnosticSettingsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listDiagnosticSettings(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DiagnosticSettingsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getDiagnosticSetting("subscriptions/../secrets", SETTING_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new DiagnosticSettingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listDiagnosticSettings(RESOURCE_URI)).rejects.toThrow("Malformed JSON response");

    expect(() => new DiagnosticSettingsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and forwards AbortSignal cancellation", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new DiagnosticSettingsClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.listDiagnosticSettings(RESOURCE_URI)).rejects.toThrow("Invalid CRLF sequence");

    const controller = new AbortController();
    controller.abort();
    const aborting = new DiagnosticSettingsClient({
      fetch: async (_input, init) => {
        if (init?.signal?.aborted) {
          throw new DOMException("aborted", "AbortError");
        }
        return json({});
      },
      maxRetries: 0,
    });
    await expect(aborting.listDiagnosticSettings(RESOURCE_URI, { signal: controller.signal })).rejects.toThrow(
      "aborted"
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

  test("diagnostic_settings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new DiagnosticSettingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_settings_list");
    if (!tool) {
      throw new Error("diagnostic_settings_list tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("diagnostic_settings_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DiagnosticSettingsClient({ fetch }));
    const invalid = await server.callTool("diagnostic_settings_get", { resourceUri: "", name: SETTING_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("diagnostic_settings_get", {
      resourceUri: RESOURCE_URI,
      name: SETTING_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("diagnostic_settings_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SETTING_NAME }));
    const server = createMcpServer(new DiagnosticSettingsClient({ fetch }));
    const result = await server.callTool("diagnostic_settings_create_or_update", {
      resourceUri: RESOURCE_URI,
      name: SETTING_NAME,
      body: { properties: { workspaceId: "" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { workspaceId: "" } });

    const deleted = await server.callTool("diagnostic_settings_delete", {
      resourceUri: RESOURCE_URI,
      name: SETTING_NAME,
    });
    expect(deleted.isError).toBeUndefined();

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
