import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionDiagnosticSettingsResource,
  type SubscriptionDiagnosticSettingsResourceCollection,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const SETTING: SubscriptionDiagnosticSettingsResource = {
  id: "/subscriptions/sub/providers/microsoft.insights/diagnosticSettings/ds4",
  location: "global",
  name: "ds4",
  type: "Microsoft.Insights/diagnosticSettings",
  properties: {
    eventHubAuthorizationRuleId: "/subscriptions/sub/resourceGroups/rg/providers/microsoft.eventhub/namespaces/ns",
    logs: [
      { category: "Security", enabled: true },
      { category: "Administrative", enabled: true },
    ],
    storageAccountId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa",
    workspaceId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.OperationalInsights/workspaces/ws",
  },
};

const COLLECTION: SubscriptionDiagnosticSettingsResourceCollection = { value: [SETTING] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings",
      "DELETE /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
      "PUT /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("subscriptionDiagnosticSettingsList hits the settings path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionDiagnosticSettingsList({ subscriptionId: "sub" });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/microsoft.insights/diagnosticSettings");
    expect(url.searchParams.get("api-version")).toBe("2017-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionDiagnosticSettingsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.subscriptionDiagnosticSettingsGet({ subscriptionId: "sub id", name: "ds 4" });
    expect(result).toEqual(SETTING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/microsoft.insights/diagnosticSettings/ds%204");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.method).toBe("GET");
  });

  test("subscriptionDiagnosticSettingsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionDiagnosticSettingsCreateOrUpdate({
      subscriptionId: "sub",
      name: "ds4",
      body: SETTING,
    });
    expect(result).toEqual(SETTING);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(SETTING));
  });

  test("subscriptionDiagnosticSettingsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionDiagnosticSettingsDelete({ subscriptionId: "sub", name: "ds4" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SETTING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.subscriptionDiagnosticSettingsGet({ subscriptionId: "sub", name: "ds4" })
    ).resolves.toEqual(SETTING);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionDiagnosticSettingsList({ subscriptionId: "sub" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.subscriptionDiagnosticSettingsList({ subscriptionId: "sub" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionDiagnosticSettingsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/microsoft.insights/diagnosticSettings")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.subscriptionDiagnosticSettingsGet({ subscriptionId: "", name: "ds4" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.subscriptionDiagnosticSettingsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_diagnostic_settings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_diagnostic_settings_list");
    if (!tool) {
      throw new Error("subscription_diagnostic_settings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("subscription_diagnostic_settings_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_diagnostic_settings_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("subscription_diagnostic_settings_get", {
      subscriptionId: "sub",
      name: "ds4",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler accepts a body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("subscription_diagnostic_settings_create_or_update", {
      subscriptionId: "sub",
      name: "ds4",
      body: { properties: { logs: [{ category: "Security", enabled: true }] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SETTING));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("subscription_diagnostic_settings_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_diagnostic_settings_delete");
    if (!tool) {
      throw new Error("subscription_diagnostic_settings_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", name: "ds4" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
