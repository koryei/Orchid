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

const sub = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.IoTCentral/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/appTemplates",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.IoTCentral/apps/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.IoTCentral/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAppsBySubscription encodes the subscription and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.listAppsBySubscription({ subscriptionId: sub });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${sub}/providers/Microsoft.IoTCentral/IoTApps`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listTemplates posts without a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ manifestId: "iotc-default" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listTemplates({ subscriptionId: sub });
    expect(result.value?.[0]?.manifestId).toBe("iotc-default");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("checkNameAvailability serializes the OperationInputs body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: sub,
      body: { name: "my-iot-app" },
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "my-iot-app" });
  });

  test("checkSubdomainAvailability targets the subdomain path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "Taken" }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkSubdomainAvailability({
      subscriptionId: sub,
      body: { name: "my-iot-app", type: "IoTApps" },
    });
    expect(result.reason).toBe("Taken");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/providers/Microsoft.IoTCentral/checkSubdomainAvailability`
    );
  });

  test("listAppsByResourceGroup builds the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "app" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAppsByResourceGroup({ subscriptionId: sub, resourceGroupName: "resRg" });
    expect(result.value?.[0]?.name).toBe("app");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/resRg/providers/Microsoft.IoTCentral/IoTApps`
    );
  });

  test("getApp returns application metadata", async () => {
    const app = { location: "westus", sku: { name: "F1" }, name: "myIoTCentralApp" };
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new OrchidClient({ fetch });
    const result = await client.getApp({
      subscriptionId: sub,
      resourceGroupName: "resRg",
      resourceName: "myIoTCentralApp",
    });
    expect(result).toEqual(app);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${sub}/resourceGroups/resRg/providers/Microsoft.IoTCentral/IoTApps/myIoTCentralApp`
    );
  });

  test("updateApp patches with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", sku: { name: "F1" } }));
    const client = new OrchidClient({ fetch });
    await client.updateApp({
      subscriptionId: sub,
      resourceGroupName: "resRg",
      resourceName: "app1",
      body: { tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("createOrUpdateApp puts the full application payload", async () => {
    const app = { location: "westus", sku: { name: "S1" }, properties: { displayName: "Mine" } };
    const { fetch, calls } = mockFetch(() => json(app, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateApp({
      subscriptionId: sub,
      resourceGroupName: "resRg",
      resourceName: "app1",
      body: app,
    });
    expect(result.sku.name).toBe("S1");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("deleteApp tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteApp({ subscriptionId: sub, resourceGroupName: "resRg", resourceName: "app1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAppsBySubscription({ subscriptionId: sub })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.IoTCentral/operations")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal segments in resource names", async () => {
    const client = new OrchidClient();
    await expect(
      client.getApp({ subscriptionId: sub, resourceGroupName: "rg", resourceName: "../../etc" })
    ).rejects.toThrow("Invalid path parameter");
    await expect(
      client.deleteApp({ subscriptionId: sub, resourceGroupName: "", resourceName: "app1" })
    ).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listOperations()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("apps_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "nope" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("apps_get", { subscriptionId: sub });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("apps_get", {
      subscriptionId: sub,
      resourceGroupName: "rg",
      resourceName: "app1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("apps_create_or_update handler forwards the typed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", sku: { name: "F1" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("apps_create_or_update", {
      subscriptionId: sub,
      resourceGroupName: "rg",
      resourceName: "app1",
      body: { location: "westus", sku: { name: "F1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "F1" } });
  });

  test("apps_delete handler returns an empty object for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("apps_delete", {
      subscriptionId: sub,
      resourceGroupName: "rg",
      resourceName: "app1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
