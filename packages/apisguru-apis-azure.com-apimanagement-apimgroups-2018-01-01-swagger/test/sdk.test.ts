import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupCollection,
  type GroupContract,
  type UserContract,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const GID = "tempgroup";
const UID = "59307d350af58404d8a26300";
const GROUPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";
const GROUP = `${GROUPS}/{groupId}`;
const GROUP_USERS = `${GROUP}/users`;
const GROUP_USER = `${GROUP_USERS}/{uid}`;
const REAL_GROUPS = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/groups`;
const REAL_GROUP = `${REAL_GROUPS}/${GID}`;

const GROUP_ENTITY: GroupContract = {
  id: REAL_GROUP,
  name: GID,
  type: "Microsoft.ApiManagement/service/groups",
  properties: {
    displayName: "temp group",
    description: "awesome group of people",
    type: "custom",
    builtIn: false,
  },
};

const PAGE: GroupCollection = {
  nextLink: "",
  value: [GROUP_ENTITY],
};

const USER: UserContract = {
  id: `${REAL_GROUP}/users/${UID}`,
  name: UID,
  type: "Microsoft.ApiManagement/service/groups/users",
  properties: {
    email: "testuser1@live.com",
    firstName: "test",
    lastName: "user",
    state: "active",
    registrationDate: "2017-06-01T20:46:45.437Z",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${GROUPS}`,
      `DELETE ${GROUP}`,
      `GET ${GROUP}`,
      `HEAD ${GROUP}`,
      `PATCH ${GROUP}`,
      `PUT ${GROUP}`,
      `GET ${GROUP_USERS}`,
      `DELETE ${GROUP_USER}`,
      `HEAD ${GROUP_USER}`,
      `PUT ${GROUP_USER}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Group_ListByService",
      "Group_Delete",
      "Group_Get",
      "Group_GetEntityTag",
      "Group_Update",
      "Group_CreateOrUpdate",
      "GroupUser_List",
      "GroupUser_Delete",
      "GroupUser_CheckEntityExists",
      "GroupUser_Create",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the groups collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.properties?.displayName).toBe("temp group");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_GROUPS);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      filter: "name eq 'tempgroup'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'tempgroup'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get retrieves a single group", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(result.name).toBe(GID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_GROUP);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag issues a HEAD request and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(REAL_GROUP);
  });

  test("delete sends If-Match and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("update sends PATCH with a JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      ifMatch: "*",
      body: { properties: { displayName: "updated" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "updated" } });
  });

  test("createOrUpdate sends PUT and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_ENTITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      body: { properties: { displayName: "temp group" } },
    });
    expect(created.id).toBe(REAL_GROUP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "temp group" } });
  });

  test("listUsers hits the group members collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [USER] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listUsers({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      top: 1,
    });
    expect(result.value?.[0]?.properties?.email).toBe("testuser1@live.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REAL_GROUP}/users`);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("addUser, checkUser and removeUser target the member entity", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(USER, 201)
        : call === 2
          ? new Response(null, { status: 204 })
          : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      uid: UID,
    };
    const added = await client.addUser(params);
    expect(added.name).toBe(UID);
    await client.checkUser(params);
    await client.removeUser(params);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_GROUP}/users/${UID}`);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch });
    await client.listByService(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      { apiVersion: "2019-12-01" }
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, groupId: GID })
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, groupId: GID })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: "../other", serviceName: SERVICE })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, groupId: "../../x" })
    ).rejects.toThrow("Invalid groupId");
  });

  test("rejects values violating the OpenAPI patterns", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
    await expect(
      client.checkUser({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        groupId: GID,
        uid: "-bad-",
      })
    ).rejects.toThrow("Invalid uid");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByService(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get tool handler returns the entity payload", async () => {
    const { fetch } = mockFetch(() => json(GROUP_ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(GID);
  });

  test("delete tool handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("group_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("group_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      ifMatch: "*",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("create_or_update and update tool handlers send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(GROUP_ENTITY, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("group_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      body: { properties: { displayName: "temp group" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("group_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("user tools dispatch PUT, HEAD and DELETE requests", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(USER, 201) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
      uid: UID,
    };
    expect((await server.callTool("group_user_create", params)).isError).toBeUndefined();
    expect(
      (await server.callTool("group_user_check_entity_exists", params)).isError
    ).toBeUndefined();
    expect((await server.callTool("group_user_delete", params)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "DELETE"]);
  });

  test("user list tool handler returns the members page", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [USER] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_user_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${REAL_GROUP}/users`);
  });

  test("get_entity_tag tool handler issues a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_get_entity_tag", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("group_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      groupId: GID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
