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

const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/microsoft.insights/queryPacks";
const RESOURCE_GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks";
const ITEM_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/{queryPackName}`;

const SUBSCRIPTION_PATH = "/subscriptions/subid/providers/microsoft.insights/queryPacks";
const RESOURCE_GROUP_PATH = "/subscriptions/subid/resourceGroups/my-group/providers/microsoft.insights/queryPacks";
const ITEM_PATH = `${RESOURCE_GROUP_PATH}/my-querypack`;

const subscriptionScope = { subscriptionId: "subid" };
const resourceGroupScope = { subscriptionId: "subid", resourceGroupName: "my-group" };
const packScope = { ...resourceGroupScope, queryPackName: "my-querypack" };

const pack = {
  id: ITEM_PATH,
  location: "southcentralus",
  name: "my-querypack",
  properties: {
    provisioningState: "Succeeded",
    queryPackId: "d1c8fc00-2b68-441e-8f9b-ded8748dc6aa",
    timeCreated: "2019-08-04T12:37:56.8543652Z",
    timeModified: "2019-08-04T12:37:56.8543652Z",
  },
  tags: {},
  type: "microsoft.insights/querypacks",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${RESOURCE_GROUP_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "QueryPacks_List",
      "QueryPacks_ListByResourceGroup",
      "QueryPacks_Delete",
      "QueryPacks_Get",
      "QueryPacks_UpdateTags",
      "QueryPacks_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listQueryPacks hits the subscription path with api-version", async () => {
    const payload = { value: [pack] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listQueryPacks(subscriptionScope);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listQueryPacksByResourceGroup hits the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listQueryPacksByResourceGroup(resourceGroupScope)).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOURCE_GROUP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getQueryPack hits the item path and decodes the pack", async () => {
    const { fetch, calls } = mockFetch(() => json(pack));
    const client = createClient({ fetch });
    await expect(client.getQueryPack(packScope)).resolves.toEqual(pack);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteQueryPack issues a DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteQueryPack(packScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("updateQueryPackTags patches a tags body", async () => {
    const updated = { ...pack, tags: { Tag1: "Value1" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const body = { tags: { Tag1: "Value1" } };
    await expect(client.updateQueryPackTags(packScope, body)).resolves.toEqual(updated);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateQueryPack puts the full resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(pack));
    const client = new OrchidClient({ fetch });
    await expect(client.createOrUpdateQueryPack(packScope, pack)).resolves.toEqual(pack);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(pack);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQueryPacks(subscriptionScope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getQueryPack(packScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteQueryPack(packScope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueryPacks(subscriptionScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listQueryPacks(subscriptionScope)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("blocks path traversal, missing params and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQueryPacks(subscriptionScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${RESOURCE_GROUP_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("query_packs_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [pack] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_packs_list");
    if (!tool) {
      throw new Error("query_packs_list tool missing");
    }
    const result = await tool.handler(subscriptionScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [pack] }));
  });

  test("query_packs_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_packs_create_or_update", { ...packScope, body: { location: 42 } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missingScope = await server.callTool("query_packs_create_or_update", { body: pack });
    expect(missingScope.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("query_packs_create_or_update", { ...packScope, body: pack });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("query_packs_get, delete and update_tags run against the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(pack));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("query_packs_get", packScope);
    const deleted = await server.callTool("query_packs_delete", packScope);
    const patched = await server.callTool("query_packs_update_tags", { ...packScope, body: { tags: { a: "b" } } });
    expect(got.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
    expect(patched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("list_by_resource_group tool maps to the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_packs_list_by_resource_group", resourceGroupScope);
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOURCE_GROUP_PATH);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
