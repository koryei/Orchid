import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GroupClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupCollection,
  type GroupContract,
  type UserCollection,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const GROUPS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";
const GROUP_TEMPLATE = `${GROUPS_TEMPLATE}/{groupId}`;
const GROUP_USERS_TEMPLATE = `${GROUP_TEMPLATE}/users`;
const GROUP_USER_TEMPLATE = `${GROUP_USERS_TEMPLATE}/{userId}`;
const GROUPS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/groups";
const GROUP_PATH = `${GROUPS_PATH}/tempgroup`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/59307d350af58404d8a26300`;

const SAMPLE_GROUP: GroupContract = {
  id: GROUP_PATH,
  name: "tempgroup",
  type: "Microsoft.ApiManagement/service/groups",
  properties: { displayName: "temp group", type: "custom" },
};

const SAMPLE_PAGE: GroupCollection = { nextLink: "", value: [SAMPLE_GROUP] };

const SAMPLE_USER_PAGE: UserCollection = {
  nextLink: "",
  value: [
    {
      id: GROUP_USER_PATH,
      name: "armTemplateUser1",
      type: "Microsoft.ApiManagement/service/groups/users",
      properties: { email: "user1@live.com", firstName: "user1", state: "active" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${GROUPS_TEMPLATE}`,
      `HEAD ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `PUT ${GROUP_TEMPLATE}`,
      `PATCH ${GROUP_TEMPLATE}`,
      `DELETE ${GROUP_TEMPLATE}`,
      `GET ${GROUP_USERS_TEMPLATE}`,
      `HEAD ${GROUP_USER_TEMPLATE}`,
      `PUT ${GROUP_USER_TEMPLATE}`,
      `DELETE ${GROUP_USER_TEMPLATE}`,
    ]);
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
});

describe("GroupClient", () => {
  test("groupListByService decodes the paged payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new GroupClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.groupListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GROUPS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("list forwards $filter, $top and $skip for groups and group users", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/users") ? json(SAMPLE_USER_PAGE) : json({ value: [] })
    );
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.groupListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'tempgroup'",
      top: 10,
      skip: 5,
    });
    await client.groupUserList({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
      filter: "email eq 'user1@live.com'",
      top: 3,
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("$filter")).toBe("name eq 'tempgroup'");
    expect(first.searchParams.get("$top")).toBe("10");
    expect(first.searchParams.get("$skip")).toBe("5");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(GROUP_USERS_PATH);
    expect(second.searchParams.get("$filter")).toBe("email eq 'user1@live.com'");
    expect(second.searchParams.get("$top")).toBe("3");
    expect(second.searchParams.get("$skip")).toBeNull();
  });

  test("group CRUD operations hit the right verbs and headers", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      return json(SAMPLE_GROUP);
    });
    const client = new GroupClient({ fetch, subscriptionId: "subid" });

    const got = await client.groupGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
    });
    expect(got).toEqual(SAMPLE_GROUP);

    const etag = await client.groupGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
    });
    expect(etag).toEqual({ status: 200, etag: "etag-1" });

    const created = await client.groupCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
      body: { properties: { displayName: "temp group" } },
    });
    expect(created).toEqual(SAMPLE_GROUP);

    const updated = await client.groupUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.status).toBe(204);

    const deleted = await client.groupDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
      ifMatch: "*",
    });
    expect(deleted.status).toBe(204);

    expect(calls.map((c) => c.method)).toEqual(["GET", "HEAD", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(GROUP_PATH);
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2018-06-01-preview");
    }
    expect(calls[2]?.headers.get("If-Match")).toBeNull();
    expect(calls[3]?.headers.get("If-Match")).toBe("*");
    expect(calls[3]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
    expect(calls[4]?.headers.get("If-Match")).toBe("*");
  });

  test("group user membership operations use the nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json({ id: GROUP_USER_PATH, properties: { state: "active" } });
    });
    const client = new GroupClient({ fetch, subscriptionId: "subid" });
    const params = {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      groupId: "tempgroup",
      userId: "59307d350af58404d8a26300",
    };

    const exists = await client.groupUserCheckEntityExists(params);
    expect(exists.status).toBe(204);
    const added = await client.groupUserCreate(params);
    expect(added.id).toBe(GROUP_USER_PATH);
    const removed = await client.groupUserDelete(params);
    expect(removed.status).toBe(200);

    expect(calls.map((c) => c.method)).toEqual(["HEAD", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(GROUP_USER_PATH);
    }
  });

  test("delete requires an If-Match value", async () => {
    const client = new GroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.groupDelete({ resourceGroupName: "rg1", serviceName: "svc", groupId: "g1" })
    ).rejects.toThrow("If-Match header is required");
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GroupClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "s/1",
    });
    await client.groupGet({ resourceGroupName: "rg one", serviceName: "svc", groupId: "a/b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/groups/a%2Fb")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new GroupClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    const page = await client.groupListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new GroupClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .groupListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new GroupClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.groupGet({ resourceGroupName: "rg1", serviceName: "svc", groupId: "g1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GroupClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.groupGet({ resourceGroupName: "rg1", serviceName: "svc", groupId: "g1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GroupClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.groupListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new GroupClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/groups")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new GroupClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.groupListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${GROUPS_TEMPLATE}`,
      `HEAD ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `PUT ${GROUP_TEMPLATE}`,
      `PATCH ${GROUP_TEMPLATE}`,
      `DELETE ${GROUP_TEMPLATE}`,
      `GET ${GROUP_USERS_TEMPLATE}`,
      `HEAD ${GROUP_USER_TEMPLATE}`,
      `PUT ${GROUP_USER_TEMPLATE}`,
      `DELETE ${GROUP_USER_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls for every endpoint", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "e" } });
      }
      if (init?.method === "DELETE" || init?.method === "PATCH") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/users")) {
        return json(SAMPLE_USER_PAGE);
      }
      if (url.pathname.includes("/users/")) {
        return json({ id: GROUP_USER_PATH, properties: { state: "active" } });
      }
      if (init?.method === "PUT" || url.pathname.endsWith("/tempgroup")) {
        return json(SAMPLE_GROUP);
      }
      return json(SAMPLE_PAGE);
    });
    const tools = createMcpTools(new GroupClient({ fetch, subscriptionId: "subid" }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const call = async (name: string, input: unknown) => {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`tool ${name} missing`);
      }
      return tool.handler(input);
    };
    const base = { resourceGroupName: "rg1", serviceName: "apimService1", groupId: "tempgroup" };
    const member = { ...base, userId: "59307d350af58404d8a26300" };

    const list = await call("group_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);

    const head = await call("group_get_entity_tag", base);
    expect(JSON.parse(head.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "e" });

    const got = await call("group_get", base);
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(SAMPLE_GROUP);

    const created = await call("group_create_or_update", {
      ...base,
      body: { properties: { displayName: "temp group" } },
    });
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(SAMPLE_GROUP);

    const updated = await call("group_update", {
      ...base,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}")).toEqual({ status: 204, etag: null });

    const deleted = await call("group_delete", { ...base, ifMatch: "*" });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ status: 204, etag: null });

    const users = await call("group_user_list", base);
    expect(JSON.parse(users.content[0]?.text ?? "{}")).toEqual(SAMPLE_USER_PAGE);

    const exists = await call("group_user_check_entity_exists", member);
    expect(JSON.parse(exists.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "e" });

    const added = await call("group_user_create", member);
    expect(JSON.parse(added.content[0]?.text ?? "{}").id).toBe(GROUP_USER_PATH);

    const removed = await call("group_user_delete", member);
    expect(JSON.parse(removed.content[0]?.text ?? "{}")).toEqual({ status: 204, etag: null });

    expect(calls.map((c) => c.method)).toEqual([
      "GET",
      "HEAD",
      "GET",
      "PUT",
      "PATCH",
      "DELETE",
      "GET",
      "HEAD",
      "PUT",
      "DELETE",
    ]);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new GroupClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("group_list_by_service", {
      resourceGroupName: "",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new GroupClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
