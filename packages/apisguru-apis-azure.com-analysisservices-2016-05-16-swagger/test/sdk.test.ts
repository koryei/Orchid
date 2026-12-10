import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION,
  NAME_CHECK,
  OPERATION_STATUS,
  RESOURCE_GROUP,
  SERVER,
  SERVER_LIST,
  SERVER_NAME,
  SERVER_PATH,
  SKUS_EXISTING,
  SKUS_NEW,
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

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices";
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `POST ${SUBSCRIPTION_PATH}/locations/{location}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PATH}/locations/{location}/operationresults/{operationId}`,
      `GET ${SUBSCRIPTION_PATH}/locations/{location}/operationstatuses/{operationId}`,
      `GET ${SUBSCRIPTION_PATH}/servers`,
      `GET ${SUBSCRIPTION_PATH}/skus`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers`,
      `DELETE ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
      `POST ${SERVER_TEMPLATE}/resume`,
      `GET ${SERVER_TEMPLATE}/skus`,
      `POST ${SERVER_TEMPLATE}/suspend`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(13);
  });
});

describe("OrchidClient", () => {
  test("listServers hits the subscription servers path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listServers();
    expect(result).toEqual(SERVER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/servers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-05-16");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getDetails interpolates resource group and server name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getDetails(SERVER_PARAMS);
    expect(result.sku).toEqual({ name: "S1", tier: "Standard" });
    expect(calls[0]?.url.pathname).toBe(SERVER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.create(SERVER_PARAMS, { location: LOCATION, sku: { name: "S1" } });
    expect(created.name).toBe(SERVER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: LOCATION, sku: { name: "S1" } });
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER, 202)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(SERVER_PARAMS, { sku: { name: "S2", tier: "Standard" } });
    expect(updated.location).toBe(LOCATION);
    const deleted = await client.deleteServer(SERVER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("resume and suspend post to the lifecycle sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.resume(SERVER_PARAMS);
    await client.suspend(SERVER_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${SERVER_PATH}/resume`, `${SERVER_PATH}/suspend`]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("checkNameAvailability posts the request body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability(LOCATION, { name: SERVER_NAME });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/locations/${LOCATION}/checkNameAvailability`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: SERVER_NAME });
  });

  test("listOperationStatuses and listOperationResults read the operation sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("operationstatuses") ? json(OPERATION_STATUS) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const status = await client.listOperationStatuses({ location: LOCATION, operationId: "op-1" });
    expect(status.status).toBe("Succeeded");
    const result = await client.listOperationResults({ location: LOCATION, operationId: "op-1" });
    expect(result).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/locations/${LOCATION}/operationstatuses/op-1`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.AnalysisServices/locations/${LOCATION}/operationresults/op-1`,
    ]);
  });

  test("listSkusForNew and listSkusForExisting return typed SKU enumerations", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("resourceGroups") ? SKUS_EXISTING : SKUS_NEW)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fresh = await client.listSkusForNew();
    expect(fresh.value?.[0]?.name).toBe("B1");
    const existing = await client.listSkusForExisting(SERVER_PARAMS);
    expect(existing.value?.[0]?.sku?.tier).toBe("Standard");
    expect(calls[1]?.url.pathname).toBe(`${SERVER_PATH}/skus`);
  });

  test("listByResourceGroup scopes the servers listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AnalysisServices/servers`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDetails(SERVER_PARAMS)).resolves.toEqual(SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers().catch((err: unknown) => err);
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
    await expect(client.getDetails(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServers()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getDetails(SERVER_PARAMS);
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

  test("servers_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SERVER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "servers_list");
    if (!tool) {
      throw new Error("servers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVER_LIST));
  });

  test("servers_get_details validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("servers_get_details", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_get_details", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("servers_create, servers_update and servers_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    const created = await server.callTool("servers_create", {
      ...base,
      server: { location: LOCATION, sku: { name: "S1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SERVER_NAME);
    const updated = await server.callTool("servers_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("servers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("lifecycle and SKU tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus") ? json(SKUS_EXISTING) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    await server.callTool("servers_resume", base);
    await server.callTool("servers_suspend", base);
    const skus = await server.callTool("servers_list_skus_for_existing", base);
    expect(skus.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVER_PATH}/resume`,
      `${SERVER_PATH}/suspend`,
      `${SERVER_PATH}/skus`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
