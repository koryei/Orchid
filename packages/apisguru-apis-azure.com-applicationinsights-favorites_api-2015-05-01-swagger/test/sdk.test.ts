import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  FAVORITE,
  FAVORITE_ID,
  FAVORITE_ID_PATH,
  FAVORITE_ID_TEMPLATE,
  FAVORITE_LIST,
  FAVORITE_PATH,
  FAVORITE_TEMPLATE,
  RESOURCE_GROUP,
  RESOURCE_NAME,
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

const COMPONENT = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
const FAVORITE_PARAMS = { ...COMPONENT, favoriteId: FAVORITE_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${FAVORITE_TEMPLATE}`,
      `DELETE ${FAVORITE_ID_TEMPLATE}`,
      `GET ${FAVORITE_ID_TEMPLATE}`,
      `PATCH ${FAVORITE_ID_TEMPLATE}`,
      `PUT ${FAVORITE_ID_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listFavorites hits the component path with api-version, filters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FAVORITE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listFavorites(COMPONENT, {
      favoriteType: "shared",
      canFetchContent: true,
      tags: ["SampleTag1", "SampleTag2"],
    });
    expect(result).toEqual(FAVORITE_LIST as never);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(FAVORITE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.url.searchParams.get("favoriteType")).toBe("shared");
    expect(calls[0]?.url.searchParams.get("canFetchContent")).toBe("true");
    expect(calls[0]?.url.searchParams.get("tags")).toBe("SampleTag1,SampleTag2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getFavorite interpolates the favorite id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(FAVORITE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const favorite = await client.getFavorite(FAVORITE_PARAMS);
    expect(favorite.Name).toBe(FAVORITE.Name);
    expect(calls[0]?.url.pathname).toBe(FAVORITE_ID_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("addFavorite sends the PUT body as JSON and updateFavorite uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(FAVORITE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.addFavorite(FAVORITE_PARAMS, { Name: "Blah Blah Blah", FavoriteType: "shared" });
    await client.updateFavorite(FAVORITE_PARAMS, { Name: "Derek Changed This" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "Blah Blah Blah", FavoriteType: "shared" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ Name: "Derek Changed This" });
  });

  test("deleteFavorite tolerates a 200 response without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteFavorite(FAVORITE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(FAVORITE_ID_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(FAVORITE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFavorite(FAVORITE_PARAMS)).resolves.toEqual(FAVORITE as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFavorites(COMPONENT).catch((err: unknown) => err);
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
    await expect(client.getFavorite(FAVORITE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listFavorites(COMPONENT)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/favorites")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listFavorites(COMPONENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(FAVORITE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getFavorite(FAVORITE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const endpointKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(endpointKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(endpointKeys);
  });

  test("favorites_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(FAVORITE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "favorites_list");
    if (!tool) {
      throw new Error("favorites_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      favoriteType: "user",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FAVORITE_LIST));
  });

  test("favorites_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("favorites_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("favorites_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      favoriteId: FAVORITE_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("favorites_add, favorites_update and favorites_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(FAVORITE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      favoriteId: FAVORITE_ID,
    };
    const created = await server.callTool("favorites_add", { ...base, favorite: { Name: "Blah Blah Blah" } });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").FavoriteId).toBe(FAVORITE_ID);
    const updated = await server.callTool("favorites_update", { ...base, favorite: { Tags: ["a"] } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("favorites_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("favorites_component_overview aggregates favorites by type and tag", async () => {
    const { fetch } = mockFetch(() => json(FAVORITE_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("favorites_component_overview", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      total: 2,
      byType: { shared: 2 },
      byTag: { SampleTag1: 1, SampleTag2: 2 },
    });
  });

  test("unknown tools return an error result and listTools enumerates every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
