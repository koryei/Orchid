import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  GROUP_PARAMS,
  MEMBER_PARAMS,
  SCHEMAS,
  SYNC_MEMBER_LIST,
  SYNC_MEMBER_PATH,
  SYNC_MEMBER_REQUEST,
  SYNC_MEMBER_RESOURCE,
  SYNC_MEMBERS_PATH,
} from "./fixtures";

const SYNC_MEMBERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/syncMembers";
const SYNC_MEMBER_TEMPLATE = `${SYNC_MEMBERS_TEMPLATE}/{syncMemberName}`;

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids).toEqual(
      new Set([
        "SyncMembers_ListBySyncGroup",
        "SyncMembers_Delete",
        "SyncMembers_Get",
        "SyncMembers_Update",
        "SyncMembers_CreateOrUpdate",
        "SyncMembers_RefreshMemberSchema",
        "SyncMembers_ListMemberSchemas",
      ])
    );
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${SYNC_MEMBERS_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${SYNC_MEMBER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${SYNC_MEMBER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PATCH ${SYNC_MEMBER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${SYNC_MEMBER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`POST ${SYNC_MEMBER_TEMPLATE}/refreshSchema`)).toBe(true);
    expect(keys.has(`GET ${SYNC_MEMBER_TEMPLATE}/schemas`)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("syncMembersListBySyncGroup hits the sync group collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(SYNC_MEMBER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.syncMembersListBySyncGroup(GROUP_PARAMS);
    expect(result).toEqual(SYNC_MEMBER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SYNC_MEMBERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("syncMembersGet and syncMembersDelete target the member path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SYNC_MEMBER_RESOURCE)
    );
    const client = createClient({ fetch });
    const member = await client.syncMembersGet(MEMBER_PARAMS);
    expect(member.properties?.syncState).toBe("UnProvisioned");
    const deleted = await client.syncMembersDelete(MEMBER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SYNC_MEMBER_PATH, SYNC_MEMBER_PATH]);
  });

  test("syncMembersCreateOrUpdate uses PUT and syncMembersUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(SYNC_MEMBER_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    await client.syncMembersCreateOrUpdate(MEMBER_PARAMS, SYNC_MEMBER_REQUEST);
    await client.syncMembersUpdate(MEMBER_PARAMS, SYNC_MEMBER_REQUEST);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SYNC_MEMBER_PATH, SYNC_MEMBER_PATH]);
    expect(calls.map((call) => call.headers.get("Content-Type"))).toEqual([
      "application/json",
      "application/json",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SYNC_MEMBER_REQUEST);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(SYNC_MEMBER_REQUEST);
  });

  test("refresh and schema endpoints use their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/schemas") ? json(SCHEMAS) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    await client.syncMembersRefreshMemberSchema(MEMBER_PARAMS);
    const schemas = await client.syncMembersListMemberSchemas(MEMBER_PARAMS);
    expect(schemas.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SYNC_MEMBER_PATH}/refreshSchema`,
      `${SYNC_MEMBER_PATH}/schemas`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SYNC_MEMBER_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.syncMembersGet(MEMBER_PARAMS)).resolves.toEqual(SYNC_MEMBER_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.syncMembersListBySyncGroup(GROUP_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.syncMembersGet(MEMBER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.syncMembersGet(MEMBER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/syncMembers", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/syncMembers")).toThrow(
      "Unsupported protocol"
    );
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "srv",
      databaseName: "db",
      syncGroupName: "group",
    };
    expect(client.buildUrl(SYNC_MEMBERS_TEMPLATE, params).origin).toBe("https://management.azure.com");
    expect(client.buildUrl(SYNC_MEMBERS_TEMPLATE, params).pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/syncGroups/group/syncMembers"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const { fetch } = mockFetch(() => json(SYNC_MEMBER_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.syncMembersListBySyncGroup(GROUP_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.syncMembersListBySyncGroup(GROUP_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sync_members_list_by_sync_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SYNC_MEMBER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sync_members_list_by_sync_group");
    if (!tool) {
      throw new Error("sync_members_list_by_sync_group tool missing");
    }
    const result = await tool.handler(GROUP_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SYNC_MEMBER_LIST));
  });

  test("sync_members_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sync_members_get", { ...MEMBER_PARAMS, syncMemberName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sync_members_get", MEMBER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SYNC_MEMBER_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("sync_members_create_or_update", {
      ...MEMBER_PARAMS,
      body: SYNC_MEMBER_REQUEST,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SYNC_MEMBER_RESOURCE.name);
    const deleted = await server.callTool("sync_members_delete", MEMBER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("refresh and schema tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/schemas") ? json(SCHEMAS) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const refresh = await server.callTool("sync_members_refresh_member_schema", MEMBER_PARAMS);
    expect(refresh.isError).toBeUndefined();
    const schemas = await server.callTool("sync_members_list_member_schemas", MEMBER_PARAMS);
    expect(schemas.isError).toBeUndefined();
    expect(JSON.parse(schemas.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-sql-syncmembers-2015-05-01-preview-swagger");
  });
});
