import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASSOCIATION,
  ASSOCIATION_NAME,
  ASSOCIATION_PATH,
  ASSOCIATIONS_LIST,
  MANIFEST,
  MANIFEST_LIST,
  OPERATIONS,
  PROVIDER_NAME,
  RESOURCE_GROUP,
  RP_PATH,
  SCOPE,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const PROVIDER_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceProviderName: PROVIDER_NAME } as const;
const ASSOCIATION_PARAMS = { scope: SCOPE, associationName: ASSOCIATION_NAME } as const;

const RP_COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomProviders/resourceProviders";
const RP_ITEM = `${RP_COLLECTION}/{resourceProviderName}`;
const ASSOCIATION_ITEM = "/{scope}/providers/Microsoft.CustomProviders/associations/{associationName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.CustomProviders/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomProviders/resourceProviders",
      `GET ${RP_COLLECTION}`,
      `DELETE ${RP_ITEM}`,
      `GET ${RP_ITEM}`,
      `PATCH ${RP_ITEM}`,
      `PUT ${RP_ITEM}`,
      "GET /{scope}/providers/Microsoft.CustomProviders/associations",
      `DELETE ${ASSOCIATION_ITEM}`,
      `GET ${ASSOCIATION_ITEM}`,
      `PUT ${ASSOCIATION_ITEM}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.CustomProviders/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listBySubscription and listByResourceGroup scope the provider collection", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listBySubscription();
    expect(all.value).toHaveLength(1);
    const grouped = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(grouped.value?.[0]?.name).toBe(PROVIDER_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.CustomProviders/resourceProviders`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.CustomProviders/resourceProviders`,
    ]);
  });

  test("get interpolates resource group and provider name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(PROVIDER_PARAMS);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(RP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(PROVIDER_PARAMS, {
      location: "East US",
      properties: { actions: [{ endpoint: "https://mytestendpoint/", name: "TestAction" }] },
    });
    expect(created.name).toBe(PROVIDER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US",
      properties: { actions: [{ endpoint: "https://mytestendpoint/", name: "TestAction" }] },
    });
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(MANIFEST, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(PROVIDER_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("East US");
    const deleted = await client.deleteResourceProvider(PROVIDER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("association list, get, put and delete hit the scope-scoped endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASSOCIATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listAssociations(SCOPE);
    await client.getAssociation(ASSOCIATION_PARAMS);
    await client.createOrUpdateAssociation(ASSOCIATION_PARAMS, { properties: { targetResourceId: SCOPE } });
    await client.deleteAssociation(ASSOCIATION_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SCOPE}/providers/Microsoft.CustomProviders/associations`,
      `GET ${ASSOCIATION_PATH}`,
      `PUT ${ASSOCIATION_PATH}`,
      `DELETE ${ASSOCIATION_PATH}`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { targetResourceId: SCOPE } });
  });

  test("listAssociations returns the typed association list", async () => {
    const { fetch } = mockFetch(() => json(ASSOCIATIONS_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listAssociations(SCOPE);
    expect(result.value?.[0]?.name).toBe(ASSOCIATION_NAME);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(MANIFEST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(PROVIDER_PARAMS)).resolves.toEqual(MANIFEST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscription().catch((err: unknown) => err);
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
    await expect(client.get(PROVIDER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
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
    expect(() => client.buildUrl("/{scope}/providers/x", { scope: "/a/../../b" })).toThrow("Unsafe scope");
    expect(() => client.buildUrl("/{scope}/providers/x", { scope: "/a\r\nb" })).toThrow("Unsafe scope");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(PROVIDER_PARAMS);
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

  test("operations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("custom_resource_provider_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("custom_resource_provider_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("custom_resource_provider_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderName: PROVIDER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("provider create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(MANIFEST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderName: PROVIDER_NAME,
    };
    const created = await server.callTool("custom_resource_provider_create_or_update", {
      ...base,
      manifest: { location: "East US", tags: { purpose: "test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PROVIDER_NAME);
    const updated = await server.callTool("custom_resource_provider_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("custom_resource_provider_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("association tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASSOCIATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { scope: SCOPE, associationName: ASSOCIATION_NAME };
    const listed = await server.callTool("associations_list_all", { scope: SCOPE });
    expect(listed.isError).toBeUndefined();
    const fetched = await server.callTool("associations_get", base);
    expect(fetched.isError).toBeUndefined();
    const put = await server.callTool("associations_create_or_update", {
      ...base,
      association: { properties: { targetResourceId: SCOPE } },
    });
    expect(put.isError).toBeUndefined();
    const removed = await server.callTool("associations_delete", base);
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SCOPE}/providers/Microsoft.CustomProviders/associations`,
      `GET ${ASSOCIATION_PATH}`,
      `PUT ${ASSOCIATION_PATH}`,
      `DELETE ${ASSOCIATION_PATH}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
