import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const subscriptionId = "00000000-0000-0000-0000-000000000000";
const resourceGroupName = "contoso";
const accountName = "contososports";

const sampleAccount = {
  id: `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}`,
  location: "South Central US",
  name: accountName,
  properties: {
    mediaServiceId: "42bea25f-1aa9-4f7a-82af-5a417592f22d",
    storageAccounts: [{ id: "/subscriptions/x/storageAccounts/contososportsstore", type: "Primary" }],
  },
  tags: { key1: "value1" },
  type: "Microsoft.Media/mediaservices",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Media/operations",
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability`,
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediaServicesClient", () => {
  test("operationsList hits the provider operations path with the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Media/operations/read" }] }));
    const client = new MediaServicesClient({ fetch, accessToken: "token-1" });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Media/operations/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Media/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("mediaservicesList addresses the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleAccount] }));
    const client = createClient({ fetch });
    const collection = await client.mediaservicesList(resourceGroupName, subscriptionId);
    expect(collection.value?.[0]?.name).toBe(accountName);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices`
    );
  });

  test("mediaservicesListBySubscription and GetBySubscription decode their envelopes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/mediaservices") ? json({ value: [sampleAccount] }) : json(sampleAccount)
    );
    const client = new MediaServicesClient({ fetch });
    const list = await client.mediaservicesListBySubscription(subscriptionId);
    expect(list.value).toHaveLength(1);
    const one = await client.mediaservicesGetBySubscription(subscriptionId, accountName);
    expect(one.properties?.mediaServiceId).toBe("42bea25f-1aa9-4f7a-82af-5a417592f22d");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${subscriptionId}/providers/Microsoft.Media/mediaservices`,
      `/subscriptions/${subscriptionId}/providers/Microsoft.Media/mediaservices/${accountName}`,
    ]);
  });

  test("mediaservicesGet, CreateOrUpdate and Update share the account path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAccount));
    const client = new MediaServicesClient({ fetch });
    const got = await client.mediaservicesGet(resourceGroupName, accountName, subscriptionId);
    expect(got.location).toBe("South Central US");
    const body = { location: "South Central US", tags: { key1: "value1" } };
    const created = await client.mediaservicesCreateOrUpdate(
      resourceGroupName,
      accountName,
      subscriptionId,
      body
    );
    expect(created.name).toBe(accountName);
    const updated = await client.mediaservicesUpdate(
      resourceGroupName,
      accountName,
      subscriptionId,
      body
    );
    expect(updated.tags).toEqual({ key1: "value1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}`,
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}`,
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("mediaservicesDelete and SyncStorageKeys return void", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new MediaServicesClient({ fetch });
    await expect(
      client.mediaservicesDelete(resourceGroupName, accountName, subscriptionId)
    ).resolves.toBeUndefined();
    await expect(
      client.mediaservicesSyncStorageKeys(resourceGroupName, accountName, subscriptionId, {
        id: "/subscriptions/x/storageAccounts/contososportsstore",
      })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `DELETE /subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}`,
      `POST /subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Media/mediaservices/${accountName}/syncStorageKeys`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      id: "/subscriptions/x/storageAccounts/contososportsstore",
    });
  });

  test("locationsCheckNameAvailability posts the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "", nameAvailable: true, reason: "None" }));
    const client = new MediaServicesClient({ fetch });
    const output = await client.locationsCheckNameAvailability(subscriptionId, "japaneast", {
      name: "contososports",
      type: "MediaServices",
    });
    expect(output.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "contososports",
      type: "MediaServices",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${subscriptionId}/providers/Microsoft.Media/locations/japaneast/checkNameAvailability`
    );
  });

  test("rejects path traversal, invalid names and missing parameters", () => {
    const client = new MediaServicesClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new MediaServicesClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("normalizes the base path and skips empty query values", () => {
    const client = new MediaServicesClient({ baseUrl: "https://example.test/root/", apiVersion: "v1" });
    expect(client.buildUrl("/providers/x").toString()).toBe(
      "https://example.test/root/providers/x?api-version=v1"
    );
    expect(client.buildUrl("/providers/x", {}, { extra: "a", empty: "" }).toString()).toBe(
      "https://example.test/root/providers/x?api-version=v1&extra=a"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new MediaServicesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new MediaServicesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new MediaServicesClient({ fetch, maxRetries: 3 });
    await expect(
      client.mediaservicesGet(resourceGroupName, accountName, subscriptionId)
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MediaServicesClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MediaServicesClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new MediaServicesClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("mediaservices_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleAccount));
    const tools = createMcpTools(new MediaServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "mediaservices_get");
    if (!tool) {
      throw new Error("mediaservices_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId,
      resourceGroupName,
      accountName,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(accountName);
  });

  test("mediaservices_get validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new MediaServicesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("mediaservices_get", {
      subscriptionId: "not a subscription",
      resourceGroupName,
      accountName,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("mediaservices_get", {
      subscriptionId,
      resourceGroupName,
      accountName,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update, delete and sync handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncStorageKeys") || url.pathname.endsWith(`${accountName}`)
        ? json(sampleAccount)
        : json({})
    );
    const server = createMcpServer(new MediaServicesClient({ fetch }));
    const created = await server.callTool("mediaservices_create_or_update", {
      subscriptionId,
      resourceGroupName,
      accountName,
      body: { location: "South Central US", tags: { key1: "value1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(accountName);
    const deleted = await server.callTool("mediaservices_delete", {
      subscriptionId,
      resourceGroupName,
      accountName,
    });
    expect(deleted.content[0]?.text).toBe(`{"deleted":"${accountName}"}`);
    const synced = await server.callTool("mediaservices_sync_storage_keys", {
      subscriptionId,
      resourceGroupName,
      accountName,
      id: "/subscriptions/x/storageAccounts/contososportsstore",
    });
    expect(synced.content[0]?.text).toBe(`{"synchronized":"${accountName}"}`);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "POST"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new MediaServicesClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-mediaservices-accounts-2018-07-01-swagger");
    expect(server.version).toBe("2018-07-01");
  });
});
