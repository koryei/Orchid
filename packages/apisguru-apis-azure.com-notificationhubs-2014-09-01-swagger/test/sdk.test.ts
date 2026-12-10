import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "0000-1111";
const RG = "my-rg";
const NS = "my-ns";
const HUB = "my-hub";
const NS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NotificationHubs/namespaces/${NS}`;
const HUB_PATH = `${NS_PATH}/notificationHubs/${HUB}`;
const NS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}";

const NAMESPACE: NamespaceResource = {
  id: NS_PATH,
  name: NS,
  type: "Microsoft.NotificationHubs/namespaces",
  location: "West US",
  properties: { name: NS, namespaceType: "NotificationHub", enabled: true },
};

const KEYS: ResourceListKeys = {
  primaryConnectionString: "Endpoint=sb://example/;SharedAccessKeyName=DefaultFullSharedAccessSignature",
  secondaryConnectionString: "Endpoint=sb://example/;SharedAccessKeyName=Secondary",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain(`GET ${NS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${NS_TEMPLATE}/AuthorizationRules/{authorizationRuleName}`);
    expect(keys).toContain("GET /{operationStatusLink}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("namespacesListAll targets the subscription namespace collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NAMESPACE] }));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesListAll({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.NotificationHubs/namespaces`);
    expect(url.searchParams.get("api-version")).toBe("2014-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespacesCheckAvailability posts the availability body", async () => {
    const payload = { name: NS, isAvailiable: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.namespacesCheckAvailability({
      subscriptionId: SUB,
      body: { name: NS, location: "West US" },
    });
    expect(result.isAvailiable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NS, location: "West US" });
  });

  test("namespacesGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.namespacesGet({
      subscriptionId: SUB,
      resourceGroupName: "rg with space",
      namespaceName: NS,
      apiVersion: "2014-09-01",
    });
    expect(result.name).toBe(NS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.NotificationHubs/namespaces/${NS}`
    );
  });

  test("namespacesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE, 201));
    const client = new OrchidClient({ fetch });
    await client.namespacesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      body: { location: "West US", properties: { namespaceType: "NotificationHub" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { namespaceType: "NotificationHub" },
    });
  });

  test("namespacesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("namespacesListKeys posts to the listKeys path", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesListKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      authorizationRuleName: "DefaultFullSharedAccessSignature",
    });
    expect(result.primaryConnectionString).toBe(KEYS.primaryConnectionString);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${NS_PATH}/AuthorizationRules/DefaultFullSharedAccessSignature/listKeys`
    );
  });

  test("notificationHubsGetPnsCredentials targets the hub pnsCredentials path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: HUB, properties: { name: HUB } }));
    const client = new OrchidClient({ fetch });
    const result = await client.notificationHubsGetPnsCredentials({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      notificationHubName: HUB,
    });
    expect(result.name).toBe(HUB);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${HUB_PATH}/pnsCredentials`);
  });

  test("operation status poller accepts the absolute link returned by a begin operation", async () => {
    const link = "https://management.azure.com/subscriptions/0/providers/Microsoft.NotificationHubs/operationResults/abc";
    const { fetch, calls } = mockFetch(() => json({ status: "Succeeded" }));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesGetLongRunningOperationStatus({ operationStatusLink: link });
    expect(result).toEqual({ status: "Succeeded" });
    expect(calls[0]?.url).toBe(link);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NAMESPACE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.namespacesGet({ subscriptionId: SUB, resourceGroupName: RG, namespaceName: NS })
    ).resolves.toEqual(NAMESPACE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .namespacesListAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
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
    await expect(client.namespacesListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.namespacesListAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.namespacesListAll({ subscriptionId: "" })).toThrow("Missing required path parameter");
    expect(() =>
      client.namespacesGetLongRunningOperationStatus({ operationStatusLink: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.namespacesListAll({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.namespacesListAll({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(mcpKeys).size).toBe(mcpKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("namespaces_list_all handler executes the SDK call", async () => {
    const payload = { value: [NAMESPACE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "namespaces_list_all");
    if (!tool) {
      throw new Error("namespaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("notification_hubs_list_keys validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("notification_hubs_list_keys", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("notification_hubs_list_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      notificationHubName: HUB,
      authorizationRuleName: "rule",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("namespaces_delete returns serialized null and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("namespaces_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });

  test("namespaces_get_long_running_operation_status polls the supplied link", async () => {
    const link = "https://management.azure.com/subscriptions/0/operationResults/1";
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "namespaces_get_long_running_operation_status");
    if (!tool) {
      throw new Error("operation status tool missing");
    }
    const result = await tool.handler({ operationStatusLink: link });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe(link);
  });
});
