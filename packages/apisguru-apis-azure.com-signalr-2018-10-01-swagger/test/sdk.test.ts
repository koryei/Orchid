import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationList,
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
const RG = "myResourceGroup";
const NAME = "mySignalRService";

const OPERATION_LIST: OperationList = {
  nextLink: "providers/Microsoft.SignalRService?$skipToken={opaqueString}",
  value: [
    {
      name: "Microsoft.SignalRService/SignalR/read",
      display: {
        provider: "Microsoft.SignalRService",
        resource: "SignalR",
        operation: "Manage SignalR (read-only)",
        description: "View the SignalR's settings and configurations",
      },
      properties: {},
    },
  ],
};

const KEYS: SignalRKeys = {
  primaryKey: "primaryAccessKey",
  secondaryKey: "secondaryAccessKey",
  primaryConnectionString: "Endpoint=https://yourServiceName.service.signalr.net;AccessKey=primaryAccessKey;Version=1.0",
  secondaryConnectionString:
    "Endpoint=https://yourServiceName.service.signalr.net;AccessKey=secondaryAccessKey;Version=1.0",
};

const RESOURCE: SignalRResource = {
  id: `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.SignalRService/SignalR/${NAME}`,
  name: NAME,
  type: "Microsoft.SignalRService/SignalR",
  location: "eastus",
  sku: { name: "Standard_S1", tier: "Standard", size: "S1", capacity: 1 },
  tags: { key1: "value1" },
  properties: {
    provisioningState: "Succeeded",
    hostName: "mysignalrservice.service.signalr.net",
    externalIP: "10.0.0.1",
    publicPort: 443,
    serverPort: 443,
    version: "1.0",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.SignalRService/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}/restart",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATION_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.SignalRService/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listKeys posts to the listKeys path of the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = createClient({ fetch });
    const result = await client.listKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.primaryKey).toBe("primaryAccessKey");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.SignalRService/SignalR/${NAME}/listKeys`
    );
  });

  test("checkNameAvailability sends the JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nameAvailable: false, reason: "AlreadyExists", message: "The leaf is already used" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: SUB,
      location: "eastus",
      body: { name: NAME, type: "Microsoft.SignalRService/SignalR" },
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: NAME,
      type: "Microsoft.SignalRService/SignalR",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.SignalRService/locations/eastus/checkNameAvailability`
    );
  });

  test("getResource encodes path segments and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.getResource({
      subscriptionId: SUB,
      resourceGroupName: "my group/rg",
      resourceName: NAME,
    });
    expect(result).toEqual(RESOURCE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group%2Frg/providers/Microsoft.SignalRService/signalR/${NAME}`
    );
  });

  test("createOrUpdate issues PUT with a JSON body and updateResource issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { location: "eastus", sku: { name: "Standard_S1" } },
    });
    await client.updateResource({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      sku: { name: "Standard_S1" },
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("deleteResource and restart tolerate empty 202/204 bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, resourceName: NAME };
    await expect(client.deleteResource(params)).resolves.toBeUndefined();
    await expect(client.restart(params)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/restart")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" }) : json(OPERATION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages({ subscriptionId: SUB, location: "eastus" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBySubscription({ subscriptionId: SUB })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.SignalRService/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.listKeys({ subscriptionId: "", resourceGroupName: RG, resourceName: NAME })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("GET /providers/Microsoft.SignalRService/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATION_LIST));
  });

  test("signalr_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("signalr_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("signalr_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("signalr_list_keys returns keys and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("signalr_list_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(KEYS);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("signalr_delete handler deletes and serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "signalr_delete");
    if (!tool) {
      throw new Error("signalr_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("signalr_create_or_update rejects a body without location", async () => {
    const { fetch } = mockFetch(() => json(RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "signalr_create_or_update");
    if (!tool) {
      throw new Error("signalr_create_or_update tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: NAME,
      body: { sku: { name: "Standard_S1" } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("location");
  });
});
