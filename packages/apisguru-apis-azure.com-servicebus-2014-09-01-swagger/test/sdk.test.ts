import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceBusClient,
  createClient,
  type CheckNameAvailabilityResult,
  type FetchLike,
  type NamespaceResource,
  type QueueResource,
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

const NAMESPACE: NamespaceResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-test-1",
  location: "westus",
  name: "ns-test-1",
  type: "Microsoft.ServiceBus/Namespaces",
  sku: { name: "Standard", tier: "Standard" },
  properties: { status: "Active", serviceBusEndpoint: "https://ns-test-1.servicebus.windows.net:443/" },
};

const QUEUE: QueueResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-test-1/queues/orders",
  location: "westus",
  name: "orders",
  properties: { status: "Active", maxDeliveryCount: 10, messageCount: 3 },
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns-test-1" };

describe("SDK endpoint manifest", () => {
  test("covers all 41 OpenAPI operations with operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(41);
    expect(keys).toContain("GET /providers/Microsoft.ServiceBus/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/topics/{topicName}/subscriptions/{subscriptionName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ServiceBusClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ServiceBus/namespaces/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ServiceBusClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceBus/operations");
    expect(url.searchParams.get("api-version")).toBe("2014-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespacesGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = createClient({ fetch });
    const result = await client.namespacesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      namespaceName: "ns-test-1",
    });
    expect(result).toEqual(NAMESPACE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.ServiceBus/namespaces/ns-test-1"
    );
    expect(url.searchParams.get("api-version")).toBe("2014-09-01");
  });

  test("namespacesCheckNameAvailability posts the name and sends the bearer token", async () => {
    const payload: CheckNameAvailabilityResult = { nameAvailable: true, reason: "None" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ServiceBusClient({ fetch, accessToken: "token-value" });
    const result = await client.namespacesCheckNameAvailability({ subscriptionId: "sub", name: "mynamespace" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "mynamespace" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ServiceBus/CheckNameAvailability"
    );
  });

  test("namespacesCreateOrUpdate issues PUT with the body and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE, 201));
    const client = new ServiceBusClient({ fetch });
    const body = { location: "westus", sku: { name: "Standard" as const, tier: "Standard" as const } };
    const result = await client.namespacesCreateOrUpdate(SCOPE, body);
    expect(result.name).toBe("ns-test-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("namespacesUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new ServiceBusClient({ fetch });
    await client.namespacesUpdate(SCOPE, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("queuesGet, queuesCreateOrUpdate and queuesDelete use the queue path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(QUEUE)
    );
    const client = new ServiceBusClient({ fetch });
    const queueParams = { ...SCOPE, queueName: "orders" };
    const got = await client.queuesGet(queueParams);
    expect(got.name).toBe("orders");
    const created = await client.queuesCreateOrUpdate(queueParams, { location: "westus" });
    expect(created.properties?.maxDeliveryCount).toBe(10);
    const deleted = await client.queuesDelete(queueParams);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-test-1/queues/orders"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NAMESPACE)
    );
    const client = new ServiceBusClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.namespacesGet(SCOPE)).resolves.toEqual(NAMESPACE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new ServiceBusClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topicsListAll(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new ServiceBusClient({ fetch, maxRetries: 3 });
    await expect(client.namespacesGet(SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ServiceBusClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const ftpClient = new ServiceBusClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.ServiceBus/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new ServiceBusClient();
    expect(client.buildUrl("/a/b", { x: 1, y: undefined, z: "" }).search).toBe("?x=1");
    await expect(client.queuesGet({ ...SCOPE, queueName: "" })).rejects.toThrow(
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
    const client = new ServiceBusClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(41);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(41);
    expect(keys).toContain("GET /providers/Microsoft.ServiceBus/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(41);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ServiceBus/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ServiceBusClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("namespaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new ServiceBusClient({ fetch }));
    const invalid = await server.callTool("namespaces_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const tooShort = await server.callTool("namespaces_get", { ...SCOPE, namespaceName: "ns1" });
    expect(tooShort.isError).toBe(true);
    expect(tooShort.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("namespaces_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("namespaces_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const payload = { value: [NAMESPACE] };
    const server = createMcpServer(new ServiceBusClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("namespaces_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(41);
  });

  test("queues_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new ServiceBusClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queues_delete");
    if (!tool) {
      throw new Error("queues_delete tool missing");
    }
    const result = await tool.handler({ ...SCOPE, queueName: "orders" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("subscriptions_create_or_update sends the body through the MCP handler", async () => {
    const payload = { name: "sub-1", properties: { status: "Active" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ServiceBusClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_create_or_update");
    if (!tool) {
      throw new Error("subscriptions_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      topicName: "events",
      subscriptionName: "sub-1",
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("namespaces_create_or_update rejects non-object bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const tools = createMcpTools(new ServiceBusClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "namespaces_create_or_update");
    if (!tool) {
      throw new Error("namespaces_create_or_update tool missing");
    }
    const result = await tool.handler({ ...SCOPE, body: ["not", "an", "object"] });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });
});
