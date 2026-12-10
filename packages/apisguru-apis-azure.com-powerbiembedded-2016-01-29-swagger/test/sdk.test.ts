import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_KEYS,
  COLLECTION,
  COLLECTION_LIST,
  COLLECTION_NAME,
  COLLECTION_PATH,
  LOCATION,
  NAME_CHECK,
  OPERATIONS,
  RESOURCE_GROUP,
  SUB_ID,
  WORKSPACE_LIST,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const COLLECTION_PARAMS = { resourceGroupName: RESOURCE_GROUP, workspaceCollectionName: COLLECTION_NAME } as const;
const GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PowerBI/workspaceCollections`;
const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.PowerBI/workspaceCollections`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.PowerBI/operations",
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/locations/{location}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PATH.replace(SUB_ID, "{subscriptionId}")}`,
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      `GET ${GROUP_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}")}`,
      `DELETE ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}`,
      `GET ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}`,
      `PATCH ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}`,
      `PUT ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}`,
      `POST ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}/listKeys`,
      `POST ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}/regenerateKey`,
      `GET ${COLLECTION_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(COLLECTION_NAME, "{workspaceCollectionName}")}/workspaces`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient", () => {
  test("listCollectionsBySubscription hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listCollectionsBySubscription();
    expect(result).toEqual(COLLECTION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-01-29");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getAvailableOperations reads the provider operations path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getAvailableOperations();
    expect(result.value?.[0]?.display?.resource).toBe("Workspace Collection");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.PowerBI/operations");
  });

  test("getCollectionByName interpolates the collection path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getCollectionByName(COLLECTION_PARAMS);
    expect(result.sku).toEqual({ name: "S1", tier: "Standard" });
    expect(calls[0]?.url.pathname).toBe(COLLECTION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createCollection sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createCollection(COLLECTION_PARAMS, {
      location: LOCATION,
      sku: { name: "S1", tier: "Standard" },
    });
    expect(created.name).toBe(COLLECTION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      sku: { name: "S1", tier: "Standard" },
    });
  });

  test("updateCollection uses PATCH and deleteCollection tolerates a 202 response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateCollection(COLLECTION_PARAMS, { tags: { env: "test" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteCollection(COLLECTION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("access key endpoints post to listKeys and regenerateKey", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_KEYS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.getAccessKeys(COLLECTION_PARAMS);
    expect(keys.key1).toBe("primary-key-value");
    const regenerated = await client.regenerateKey(COLLECTION_PARAMS, { keyName: "key2" });
    expect(regenerated.key2).toBe("secondary-key-value");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${COLLECTION_PATH}/listKeys`,
      `${COLLECTION_PATH}/regenerateKey`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("listWorkspaces reads the workspaces sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listWorkspaces(COLLECTION_PARAMS);
    expect(result.value).toHaveLength(2);
    expect(calls[0]?.url.pathname).toBe(`${COLLECTION_PATH}/workspaces`);
  });

  test("checkNameAvailability posts the request body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability(LOCATION, { name: COLLECTION_NAME });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.PowerBI/locations/${LOCATION}/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: COLLECTION_NAME });
  });

  test("listCollectionsByResourceGroup and migrate scope to one resource group", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? new Response(null, { status: 200 }) : json(COLLECTION_LIST)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listCollectionsByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    const migrated = await client.migrate(RESOURCE_GROUP, {
      resources: [COLLECTION_PATH],
      targetResourceGroup: "TargetRG",
    });
    expect(migrated).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(GROUP_PATH);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/moveResources`
    );
    expect(calls[1]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCollectionByName(COLLECTION_PARAMS)).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCollectionsBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCollectionByName(COLLECTION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listCollectionsBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/workspaceCollections")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.listCollectionsBySubscription()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listCollectionsBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCollectionByName(COLLECTION_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("workspace_collections_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "workspace_collections_list_by_subscription");
    if (!tool) {
      throw new Error("workspace_collections_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION_LIST));
  });

  test("workspace_collections_get_by_name validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("workspace_collections_get_by_name", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceCollectionName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspace_collections_get_by_name", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceCollectionName: COLLECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(COLLECTION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceCollectionName: COLLECTION_NAME,
    };
    const created = await server.callTool("workspace_collections_create", {
      ...base,
      body: { location: LOCATION, sku: { name: "S1", tier: "Standard" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(COLLECTION_NAME);
    const updated = await server.callTool("workspace_collections_update", {
      ...base,
      body: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("workspace_collections_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("access key, workspaces and migrate tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/workspaces") ? json(WORKSPACE_LIST) : json(ACCESS_KEYS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceCollectionName: COLLECTION_NAME,
    };
    const keys = await server.callTool("workspace_collections_get_access_keys", base);
    expect(keys.isError).toBeUndefined();
    const regenerated = await server.callTool("workspace_collections_regenerate_key", {
      ...base,
      body: { keyName: "key1" },
    });
    expect(regenerated.isError).toBeUndefined();
    const workspaces = await server.callTool("workspaces_list", base);
    expect(workspaces.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${COLLECTION_PATH}/listKeys`,
      `${COLLECTION_PATH}/regenerateKey`,
      `${COLLECTION_PATH}/workspaces`,
    ]);
  });

  test("operations and name availability tools are wired", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATIONS) : json(NAME_CHECK)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    const check = await server.callTool("workspace_collections_check_name_availability", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      body: { name: COLLECTION_NAME },
    });
    expect(check.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
