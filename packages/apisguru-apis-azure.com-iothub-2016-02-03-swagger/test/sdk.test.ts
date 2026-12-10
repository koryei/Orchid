import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotHubClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type IotHubDescription,
  type IotHubDescriptionListResult,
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

const HUB: IotHubDescription = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1",
  location: "westus",
  name: "hub-1",
  resourcegroup: "rg-1",
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  subscriptionid: "sub-1",
  type: "Microsoft.Devices/IotHubs",
};

const HUB_LIST: IotHubDescriptionListResult = { value: [HUB] };

const HUB_PARAMS = { resourceGroupName: "rg-1", resourceName: "hub-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("IotHubClient", () => {
  test("listBySubscription expands the subscription and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1", accessToken: "token-value" });
    const result = await client.listBySubscription();
    expect(result).toEqual(HUB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Devices/IotHubs");
    expect(url.searchParams.get("api-version")).toBe("2016-02-03");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get fills every path parameter and encodes the segments", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.get({ resourceGroupName: "rg 1", resourceName: "hub/1" });
    expect(result.name).toBe("hub-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.Devices/IotHubs/hub%2F1"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.createOrUpdate(HUB, HUB_PARAMS);
    expect(result.sku.name).toBe("S1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(HUB);
  });

  test("checkNameAvailability posts OperationInputs", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "Invalid" }));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.checkNameAvailability({ Name: "hub-1" });
    expect(result.nameAvailable).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Devices/checkNameAvailability"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "hub-1" });
  });

  test("consumer group operations use the nested path and all verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 200 }) : json({ name: "cg-1" })
    );
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1" });
    const params = { ...HUB_PARAMS, eventHubEndpointName: "events", name: "cg-1" };
    await client.listEventHubConsumerGroups({ ...HUB_PARAMS, eventHubEndpointName: "events" });
    await client.getEventHubConsumerGroup(params);
    await client.createEventHubConsumerGroup(params);
    const deleted = await client.deleteEventHubConsumerGroup(params);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Devices/IotHubs/hub-1/eventHubEndpoints/events/ConsumerGroups"
    );
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/ConsumerGroups/cg-1")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "slow down" }, 429, { "Retry-After": "0" }) : json(HUB_LIST)
    );
    const client = new IotHubClient({
      fetch,
      subscriptionId: "sub-1",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listBySubscription()).resolves.toEqual(HUB_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "down" }, 503));
    const client = new IotHubClient({
      fetch,
      subscriptionId: "sub-1",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.getStats(HUB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "missing" }, 404));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.getValidSkus(HUB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IotHubClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.listJobs(HUB_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new IotHubClient({ baseUrl: "ftp://example.test", subscriptionId: "sub-1" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    await expect(client.get({ resourceGroupName: "", resourceName: "hub-1" })).rejects.toThrow(
      "Missing required path parameter"
    );
    const noSubscription = new IotHubClient();
    await expect(noSubscription.listBySubscription()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(HUB_LIST));
    const client = new IotHubClient({
      fetch,
      subscriptionId: "sub-1",
      accessToken: "a\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.listBySubscription()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IotHubClient({
      fetch: fetchImpl,
      subscriptionId: "sub-1",
      maxRetries: 0,
    });
    await expect(client.listBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("iot_hub_resource_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const tools = createMcpTools(new IotHubClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "iot_hub_resource_get");
    if (!tool) {
      throw new Error("iot_hub_resource_get tool missing");
    }
    const result = await tool.handler(HUB_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HUB));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ Message: "unauthorized" }, 401));
    const server = createMcpServer(new IotHubClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("iot_hub_resource_get", { resourceGroupName: "rg-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("iot_hub_resource_get", HUB_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const server = createMcpServer(new IotHubClient({ fetch, subscriptionId: "sub-1" }));
    const ok = await server.callTool("iot_hub_resource_create_or_update", {
      ...HUB_PARAMS,
      body: HUB,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("delete handler serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new IotHubClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "iot_hub_resource_delete");
    if (!tool) {
      throw new Error("iot_hub_resource_delete tool missing");
    }
    const result = await tool.handler(HUB_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
