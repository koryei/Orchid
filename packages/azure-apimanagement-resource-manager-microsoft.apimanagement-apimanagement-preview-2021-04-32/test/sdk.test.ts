import { describe, expect, test } from "bun:test";
import {
  ApiError,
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

const SETTINGS_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/settings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings/{settingsType}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTenantSettings expands path parameters and sends the api-version", async () => {
    const body = { value: [{ name: "delegation", properties: { settingsType: "delegation" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" });
    expect(result).toEqual(body);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SETTINGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listTenantSettings forwards an explicit subscription id and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listTenantSettings({
      subscriptionId: "sub-2",
      resourceGroupName: "rg-2",
      serviceName: "svc-2",
      filter: "settingsType eq 'signup'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/rg-2/providers/Microsoft.ApiManagement/service/svc-2/settings"
    );
    expect(url.searchParams.get("$filter")).toBe("settingsType eq 'signup'");
  });

  test("getTenantSettings requests a single settings type", async () => {
    const body = { id: "setting-1", name: "signup", properties: { settingsType: "signup", value: "true" } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", apiVersion: "2021-04-01-preview" });
    const result = await client.getTenantSettings({
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      settingsType: "signup",
    });
    expect(result).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SETTINGS_PATH}/signup`);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1", settingsType: "delegation" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(
      client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(
      client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(
      client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "sub-1" });
    expect(() => client.buildUrl("/settings")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://example.test", subscriptionId: "sub-1" });
    expect(() =>
      httpClient.getTenantSettings({ resourceGroupName: "..", serviceName: "svc-1", settingsType: "signup" })
    ).toThrow("traversal blocked");
  });

  test("requires a subscription id", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    await expect(
      client.listTenantSettings({ resourceGroupName: "rg-1", serviceName: "svc-1" })
    ).rejects.toThrow("Missing subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "signup" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "tenant_settings_list_by_service");
    if (!tool) {
      throw new Error("tenant_settings_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", serviceName: "svc-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"signup\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("tenant_settings_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("tenant_settings_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_settings_get", {
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      settingsType: "signup",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
