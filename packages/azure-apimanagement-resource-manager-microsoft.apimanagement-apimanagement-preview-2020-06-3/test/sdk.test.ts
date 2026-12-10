import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  GROUPS_PATH,
  GROUP_PATH,
  GROUP_USERS_PATH,
  GROUP_USER_PATH,
  SDK_ENDPOINTS,
  createClient,
  type ServiceScope,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  createOrUpdateGroupInput,
  findTool,
  listGroupsInput,
  updateGroupInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "GET", path: GROUPS_PATH },
  { method: "HEAD", path: GROUP_PATH },
  { method: "GET", path: GROUP_PATH },
  { method: "PUT", path: GROUP_PATH },
  { method: "PATCH", path: GROUP_PATH },
  { method: "DELETE", path: GROUP_PATH },
  { method: "GET", path: GROUP_USERS_PATH },
  { method: "HEAD", path: GROUP_USER_PATH },
  { method: "PUT", path: GROUP_USER_PATH },
  { method: "DELETE", path: GROUP_USER_PATH },
];

const SCOPE: ServiceScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const GROUP_SCOPE = { ...SCOPE, groupId: "group-1" };
const GROUP_USER_SCOPE = { ...GROUP_SCOPE, userId: "user-1" };

const PATH_VALUES: Record<string, string> = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  groupId: "group-1",
  userId: "user-1",
};

function concretePath(template: string): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => PATH_VALUES[key] ?? match);
}

const GROUP_CONTRACT = { id: "g1", name: "group-1", properties: { displayName: "Developers" } };
const USER_CONTRACT = { id: "u1", name: "user-1", properties: { email: "dev@example.test" } };

/** Minimal valid input per MCP tool name, used to exercise every handler. */
function validInput(name: string): unknown {
  switch (name) {
    case "listGroups":
      return { ...SCOPE, top: 5 };
    case "listGroupUsers":
      return { ...GROUP_SCOPE, top: 5 };
    case "createOrUpdateGroup":
      return { ...GROUP_SCOPE, body: { properties: { displayName: "Developers" } } };
    case "updateGroup":
      return { ...GROUP_SCOPE, ifMatch: "etag-1", body: { properties: { displayName: "Renamed" } } };
    case "deleteGroup":
      return { ...GROUP_SCOPE, ifMatch: "etag-1" };
    case "checkGroupUserEntityExists":
    case "addUserToGroup":
    case "removeUserFromGroup":
      return GROUP_USER_SCOPE;
    default:
      return GROUP_SCOPE;
  }
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Group_ListByService",
      "Group_GetEntityTag",
      "Group_Get",
      "Group_CreateOrUpdate",
      "Group_Update",
      "Group_Delete",
      "GroupUser_List",
      "GroupUser_CheckEntityExists",
      "GroupUser_Create",
      "GroupUser_Delete",
    ]);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("ApiManagementClient", () => {
  test("listGroups targets the service scope with api-version and bearer auth", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      accessToken: "token-1",
      fetch: mockFetch(() => jsonResponse({ value: [GROUP_CONTRACT], count: 1 }), captured),
    });
    const result = await client.listGroups(SCOPE, { filter: "name eq 'x'", top: 10, skip: 2 });
    expect(result.value.length).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(`${url.origin}${url.pathname}`).toBe(
      `${DEFAULT_BASE_URL}/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/groups`
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("every SDK method hits its own (method, path) pair", async () => {
    const captured: Captured[] = [];
    const client = new ApiManagementClient({
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ value: [] })
            : call === 2
              ? new Response(null, { status: 200 })
              : jsonResponse(GROUP_CONTRACT),
        captured
      ),
    });
    await client.listGroups(SCOPE);
    await client.getGroupEntityTag(GROUP_SCOPE);
    await client.getGroup(GROUP_SCOPE);
    await client.createOrUpdateGroup(GROUP_SCOPE, { properties: { displayName: "D" } });
    await client.updateGroup(GROUP_SCOPE, { properties: { displayName: "D" } }, "etag");
    await client.deleteGroup(GROUP_SCOPE, "etag");
    await client.listGroupUsers(GROUP_SCOPE);
    await client.checkGroupUserEntityExists(GROUP_USER_SCOPE);
    await client.addUserToGroup(GROUP_USER_SCOPE);
    await client.removeUserFromGroup(GROUP_USER_SCOPE);
    expect(captured.map((c) => ({ method: c.method, path: new URL(c.url).pathname }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: concretePath(e.path) }))
    );
  });

  test("createOrUpdateGroup sends the JSON body and If-Match header", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(() => jsonResponse(GROUP_CONTRACT, 201), captured) });
    const result = await client.createOrUpdateGroup(
      GROUP_SCOPE,
      { properties: { displayName: "Developers", description: "desc" } },
      "W/\"etag-1\""
    );
    expect(result.id).toBe("g1");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      properties: { displayName: "Developers", description: "desc" },
    });
  });

  test("getGroupEntityTag surfaces the ETag response header", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } })),
    });
    expect(await client.getGroupEntityTag(GROUP_SCOPE)).toEqual({ etag: "W/\"abc\"" });
  });

  test("checkGroupUserEntityExists reports membership from HEAD status codes", async () => {
    const member = createClient({ fetch: mockFetch(() => new Response(null, { status: 204 })) });
    expect(await member.checkGroupUserEntityExists(GROUP_USER_SCOPE)).toBe(true);
    const outsider = createClient({ fetch: mockFetch(() => new Response(null, { status: 404 })) });
    expect(await outsider.checkGroupUserEntityExists(GROUP_USER_SCOPE)).toBe(false);
  });

  test("deleteGroup accepts 204 and removeUserFromGroup accepts 200", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch((_c, call) => new Response(null, { status: call === 1 ? 204 : 200 }), captured),
    });
    await client.deleteGroup(GROUP_SCOPE, "etag");
    await client.removeUserFromGroup(GROUP_USER_SCOPE);
    expect(captured.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("throws ApiError with the service error payload", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ error: { code: "ResourceNotFound", message: "missing" } }, 404)),
    });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const err = error as ApiError;
    expect(err.status).toBe(404);
    expect((err.body as { error?: { code?: string } }).error?.code).toBe("ResourceNotFound");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ error: {} }, 429, { "Retry-After": "0" }) : jsonResponse(GROUP_CONTRACT)),
        captured
      ),
    });
    const result = await client.getGroup(GROUP_SCOPE);
    expect(result.name).toBe("group-1");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 503", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ error: {} }, 503), captured),
    });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ accessToken: "tok\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGroup(GROUP_SCOPE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  test("rejects missing path parameters", async () => {
    const client = createClient({ fetch: mockFetch(() => jsonResponse({})) });
    const error = await client.getGroup({ ...GROUP_SCOPE, groupId: "" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toContain("Missing path parameter");
  });

  test("honours a custom base URL and extra headers", async () => {
    const captured: Captured[] = [];
    const client = new ApiManagementClient({
      baseUrl: "https://management.example.test/",
      headers: { "x-ms-client-request-id": "req-1" },
      fetch: mockFetch(() => jsonResponse(USER_CONTRACT), captured),
    });
    const result = await client.addUserToGroup(GROUP_USER_SCOPE);
    expect(result.properties?.email).toBe("dev@example.test");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.url.startsWith("https://management.example.test/subscriptions/sub-1/")).toBe(true);
    expect(call.headers.get("x-ms-client-request-id")).toBe("req-1");
  });
});

describe("MCP tools", () => {
  test("listGroups handler validates input and forwards paging options", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ value: [GROUP_CONTRACT] }), captured) });
    const tool = tools.find((t) => t.name === "listGroups");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ ...SCOPE, filter: "displayName eq 'x'", top: 3 })) as { value: unknown[] };
    expect(result.value.length).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    const url = new URL(call.url);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBeNull();
  });

  test("every MCP handler dispatches to its own SDK path", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(
        (_c, call) =>
          call === 1
            ? jsonResponse({ value: [] })
            : call === 2
              ? new Response(null, { status: 204 })
              : jsonResponse(GROUP_CONTRACT),
        captured
      ),
    });
    for (const tool of tools) {
      await tool.handler(validInput(tool.name));
    }
    expect(captured.map((c) => ({ method: c.method, path: new URL(c.url).pathname }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: concretePath(e.path) }))
    );
  });

  test("deleteGroup and removeUserFromGroup handlers report completion", async () => {
    const tools = createMcpTools({ fetch: mockFetch(() => new Response(null, { status: 204 })) });
    const del = tools.find((t) => t.name === "deleteGroup");
    const remove = tools.find((t) => t.name === "removeUserFromGroup");
    if (!del || !remove) throw new Error("tools missing");
    expect(await del.handler({ ...GROUP_SCOPE, ifMatch: "etag" })).toEqual({ deleted: true });
    expect(await remove.handler(GROUP_USER_SCOPE)).toEqual({ removed: true });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(listGroupsInput.safeParse({}).success).toBe(false);
    expect(listGroupsInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
    expect(listGroupsInput.safeParse({ ...SCOPE, top: 2 }).success).toBe(true);
    expect(createOrUpdateGroupInput.safeParse({ ...GROUP_SCOPE }).success).toBe(false);
    expect(
      createOrUpdateGroupInput.safeParse({ ...GROUP_SCOPE, body: { properties: { displayName: "" } } }).success
    ).toBe(false);
    expect(
      createOrUpdateGroupInput.safeParse({ ...GROUP_SCOPE, body: { properties: { displayName: "D" } } }).success
    ).toBe(true);
    expect(updateGroupInput.safeParse({ ...GROUP_SCOPE, body: {} }).success).toBe(false);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    expect(findTool("getGroup")?.path).toBe(GROUP_PATH);
    expect(findTool("missing")).toBeUndefined();
  });
});
