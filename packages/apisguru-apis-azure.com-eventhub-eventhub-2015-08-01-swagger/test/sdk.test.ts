import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityResult,
  type EventHubResource,
  type FetchLike,
  type NamespaceResource,
  type ResourceListKeys,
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

const NAMESPACE: NamespaceResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/ns",
  location: "West US",
  name: "ns",
  properties: { provisioningState: "Succeeded", status: "Active" },
  sku: { capacity: 1, name: "Standard", tier: "Standard" },
  type: "Microsoft.EventHub/namespaces",
};

const EVENTHUB: EventHubResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/ns/eventhubs/eh",
  name: "eh",
  properties: { messageRetentionInDays: 7, partitionCount: 4, status: "Active" },
  type: "Microsoft.EventHub/EventHubs",
};

const KEYS: ResourceListKeys = {
  keyName: "RootManageSharedAccessKey",
  primaryKey: "primary",
  secondaryKey: "secondary",
};

const NS_ARGS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  namespaceName: "sdk-Namespace",
};

const EH_ARGS = { ...NS_ARGS, eventHubName: "sdk-EventHub" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    expect(keys).toContain("GET /providers/Microsoft.EventHub/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/ListKeys"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.EventHub/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventHub/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespacesCheckNameAvailability posts the body and encodes the subscription", async () => {
    const payload: CheckNameAvailabilityResult = { nameAvailable: true, reason: "None" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.namespacesCheckNameAvailability({
      subscriptionId: "sub id",
      body: { name: "sdk-Namespace" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.EventHub/CheckNameAvailability"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "sdk-Namespace" });
  });

  test("namespacesGet builds the ARM path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.namespacesGet(NS_ARGS);
    expect(result).toEqual(NAMESPACE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/sdk-Namespace"
    );
  });

  test("namespacesCreateOrUpdate, Update and Delete use PUT, PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NAMESPACE)
    );
    const client = new OrchidClient({ fetch });
    await client.namespacesCreateOrUpdate({ ...NS_ARGS, body: { location: "West US" } });
    await client.namespacesUpdate({ ...NS_ARGS, body: { tags: { env: "test" } } });
    await client.namespacesDelete(NS_ARGS);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("eventHubsListAll and consumerGroupsListAll hit nested collection paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/consumergroups") ? json({ value: [] }) : json({ value: [EVENTHUB] })
    );
    const client = new OrchidClient({ fetch });
    const hubs = await client.eventHubsListAll(NS_ARGS);
    const groups = await client.consumerGroupsListAll(EH_ARGS);
    expect(hubs.value).toHaveLength(1);
    expect(groups.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/sdk-Namespace/eventhubs"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/sdk-Namespace/eventhubs/sdk-EventHub/consumergroups"
    );
  });

  test("eventHubsListKeys posts to the capitalised ListKeys path", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.eventHubsListKeys({ ...EH_ARGS, authorizationRuleName: "rule" });
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventHub/namespaces/sdk-Namespace/eventhubs/sdk-EventHub/authorizationRules/rule/ListKeys"
    );
  });

  test("consumerGroupsCreateOrUpdate puts the body and returns the resource", async () => {
    const payload = { name: "cg", properties: { userMetadata: "meta" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.consumerGroupsCreateOrUpdate({
      ...EH_ARGS,
      consumerGroupName: "cg",
      body: { location: "West US", properties: { userMetadata: "meta" } },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { userMetadata: "meta" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NAMESPACE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.namespacesGet(NS_ARGS)).resolves.toEqual(NAMESPACE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.EventHub/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() => client.namespacesGet({ ...NS_ARGS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const { fetch } = mockFetch(() => json({}));
    const crlf = new OrchidClient({ fetch, accessToken: "bad\r\nvalue" });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    expect(keys).toContain("GET /providers/Microsoft.EventHub/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.EventHub/namespaces/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("namespaces_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("namespaces_get", NS_ARGS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("event_hubs_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(EVENTHUB)).fetch }));
    const ok = await server.callTool("event_hubs_get", EH_ARGS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(EVENTHUB));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });

  test("consumer_groups_delete deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "consumer_groups_delete");
    if (!tool) {
      throw new Error("consumer_groups_delete tool missing");
    }
    const result = await tool.handler({ ...EH_ARGS, consumerGroupName: "cg" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("regenerate keys tools forward the policy key", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_hubs_regenerate_keys");
    if (!tool) {
      throw new Error("event_hubs_regenerate_keys tool missing");
    }
    const result = await tool.handler({
      ...EH_ARGS,
      authorizationRuleName: "rule",
      policykey: "PrimaryKey",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policykey: "PrimaryKey" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/regenerateKeys")).toBe(true);
  });
});
