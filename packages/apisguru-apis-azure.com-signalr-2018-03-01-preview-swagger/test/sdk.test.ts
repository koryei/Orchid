import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SignalRClient,
  createClient,
  type FetchLike,
  type SignalRKeys,
  type SignalRResource,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const RESOURCE_NAME = "mySignalRService";

const KEYS: SignalRKeys = {
  primaryKey: "primaryAccessKey",
  secondaryKey: "secondaryAccessKey",
  primaryConnectionString: "Endpoint=https://my.service.signalr.net;AccessKey=primaryAccessKey;",
  secondaryConnectionString: "Endpoint=https://my.service.signalr.net;AccessKey=secondaryAccessKey;",
};

const SERVICE: SignalRResource = {
  id: `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.SignalRService/SignalR/${RESOURCE_NAME}`,
  location: "eastus",
  name: RESOURCE_NAME,
  type: "Microsoft.SignalRService/SignalR",
  sku: { capacity: 1, name: "Standard_S1", size: "S1", tier: "Standard" },
};

const SERVICE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.SignalRService/SignalR/${RESOURCE_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.SignalRService/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SignalRClient", () => {
  test("listOperations targets the management host with api-version and auth header", async () => {
    const payload = { value: [{ name: "Microsoft.SignalRService/SignalR/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SignalRClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.SignalRService/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listBySubscription and listByResourceGroup build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SERVICE] }));
    const client = createClient({ fetch });
    const bySubscription = await client.listBySubscription(SUBSCRIPTION);
    expect(bySubscription.value).toEqual([SERVICE]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.SignalRService/SignalR`
    );

    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.SignalRService/SignalR`
    );
  });

  test("checkNameAvailability posts the body and listUsages encodes the location", async () => {
    const availability = { nameAvailable: false, reason: "AlreadyExists", message: "in use" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(availability) : json({ value: [{ currentValue: 0, limit: 100 }] })
    );
    const client = new SignalRClient({ fetch });
    const checked = await client.checkNameAvailability(SUBSCRIPTION, "eastus", {
      name: RESOURCE_NAME,
      type: "Microsoft.SignalRService/SignalR",
    });
    expect(checked).toEqual(availability);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: RESOURCE_NAME,
      type: "Microsoft.SignalRService/SignalR",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.SignalRService/locations/eastus/checkNameAvailability`
    );

    const usages = await client.listUsages(SUBSCRIPTION, "eastus");
    expect(usages.value?.[0]?.limit).toBe(100);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.SignalRService/locations/eastus/usages`
    );
  });

  test("get, createOrUpdate and update hit the resource path with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? json(SERVICE, 202, { Location: "https://management.azure.com/operations/1" }) : json(SERVICE)
    );
    const client = new SignalRClient({ fetch });
    const got = await client.get(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME);
    expect(got.name).toBe(RESOURCE_NAME);

    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, {
      location: "eastus",
      sku: { name: "Standard_S1", tier: "Standard" },
    });
    expect(created.status).toBe(202);
    expect(created.location).toBe("https://management.azure.com/operations/1");

    const updated = await client.update(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, {
      tags: { key1: "value1" },
    });
    expect(updated.status).toBe(200);
    expect(updated.value?.name).toBe(RESOURCE_NAME);

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(SERVICE_PATH);
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "eastus",
      sku: { name: "Standard_S1", tier: "Standard" },
    });
  });

  test("delete resolves with the accepted status and listKeys/regenerateKey decode keys", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response(null, { status: 202 });
      }
      return json(KEYS);
    });
    const client = new SignalRClient({ fetch });
    const deleted = await client.delete(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME);
    expect(deleted.status).toBe(202);

    const listed = await client.listKeys(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME);
    expect(listed.primaryKey).toBe("primaryAccessKey");

    const regenerated = await client.regenerateKey(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, {
      keyType: "Primary",
    });
    expect(regenerated.secondaryKey).toBe("secondaryAccessKey");

    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/listKeys`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/regenerateKey`);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ keyType: "Primary" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SignalRClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SignalRClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new SignalRClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SignalRClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new SignalRClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("header injection is rejected before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SignalRClient({ fetch, token: "bad\r\nInjected: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new SignalRClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("signalr_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SignalRClient({ fetch }));
    const invalid = await server.callTool("signalr_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("signalr_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("signalr_regenerate_key tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new SignalRClient({ fetch }));
    const result = await server.callTool("signalr_regenerate_key", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      body: { keyType: "Secondary" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "Secondary" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
