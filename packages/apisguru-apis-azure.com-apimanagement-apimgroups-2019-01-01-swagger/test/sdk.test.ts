import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupCollection,
  type GroupContract,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const GROUP_ID = "59306a29e4bbd510dc24e5f9";
const USER_ID = "59307d350af58404d8a26300";

const TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const TPL_GROUPS = `${TEMPLATE}/groups`;
const TPL_GROUP = `${TPL_GROUPS}/{groupId}`;
const TPL_GROUP_USERS = `${TPL_GROUP}/users`;
const TPL_GROUP_USER = `${TPL_GROUP_USERS}/{userId}`;

const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const GROUPS = `${BASE}/groups`;
const GROUP = `${GROUPS}/${GROUP_ID}`;
const GROUP_USERS = `${GROUP}/users`;
const GROUP_USER = `${GROUP_USERS}/${USER_ID}`;

const service = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };
const group = { ...service, groupId: GROUP_ID };
const groupUser = { ...group, userId: USER_ID };

const GROUP_CONTRACT: GroupContract = {
  id: GROUP,
  name: GROUP_ID,
  type: "Microsoft.ApiManagement/service/groups",
  properties: {
    builtIn: false,
    description: "awesome group of people",
    displayName: "AwesomeGroup",
    externalId: "aad://samiraad.onmicrosoft.com/groups/3773adf4",
    type: "external",
  },
};

const GROUP_PAGE: GroupCollection = {
  value: [GROUP_CONTRACT],
  nextLink: "https://management.azure.com/next",
};

const USER_CONTRACT = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/users/${USER_ID}`,
  name: USER_ID,
  properties: { email: "testuser1@live.com", firstName: "test", lastName: "user", state: "active" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TPL_GROUPS}`,
      `DELETE ${TPL_GROUP}`,
      `GET ${TPL_GROUP}`,
      `HEAD ${TPL_GROUP}`,
      `PATCH ${TPL_GROUP}`,
      `PUT ${TPL_GROUP}`,
      `GET ${TPL_GROUP_USERS}`,
      `DELETE ${TPL_GROUP_USER}`,
      `HEAD ${TPL_GROUP_USER}`,
      `PUT ${TPL_GROUP_USER}`,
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
  test("listGroups hits the groups collection with api-version and OData params", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listGroups({ ...service, filter: "name eq 'g'", top: 10, skip: 5 });
    expect(result.value?.[0]?.properties?.displayName).toBe("AwesomeGroup");
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(GROUPS);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'g'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getGroup reads a single group", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_CONTRACT, 200, { ETag: "etag-1" }));
    const client = createClient({ fetch });
    const result = await client.getGroup(group);
    expect(result.properties?.type).toBe("external");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getGroupEntityTag issues a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: 'W/"tag-9"' }));
    const result = await new OrchidClient({ fetch }).getGroupEntityTag(group);
    expect(result.etag).toBe('W/"tag-9"');
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP);
  });

  test("deleteGroup sends If-Match and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    await new OrchidClient({ fetch }).deleteGroup({ ...group, ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBeNull();
  });

  test("updateGroup PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    await new OrchidClient({ fetch }).updateGroup({
      ...group,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "renamed" } });
  });

  test("createOrUpdateGroup PUTs the body and omits If-Match when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_CONTRACT, 201));
    const result = await new OrchidClient({ fetch }).createOrUpdateGroup({
      ...group,
      body: { properties: { displayName: "temp group" } },
    });
    expect(result.name).toBe(GROUP_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "temp group" } });
  });

  test("createOrUpdateGroup forwards If-Match when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_CONTRACT, 200));
    await new OrchidClient({ fetch }).createOrUpdateGroup({
      ...group,
      ifMatch: "etag-2",
      body: { properties: { displayName: "temp group" } },
    });
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("listGroupUsers pages users of a group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [USER_CONTRACT], nextLink: "" }, 200));
    const result = await new OrchidClient({ fetch }).listGroupUsers({ ...group, top: 1 });
    expect(result.value?.[0]?.properties?.email).toBe("testuser1@live.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GROUP_USERS);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("deleteGroupUser removes a membership", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    await new OrchidClient({ fetch }).deleteGroupUser(groupUser);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_USER);
  });

  test("checkGroupUserExists returns the HEAD status", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const result = await new OrchidClient({ fetch }).checkGroupUserExists(groupUser);
    expect(result.status).toBe(204);
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createGroupUser adds an existing user to a group", async () => {
    const { fetch, calls } = mockFetch(() => json(USER_CONTRACT, 201));
    const result = await new OrchidClient({ fetch }).createGroupUser(groupUser);
    expect(result.properties?.state).toBe("active");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_USER);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch }).listGroups(service, { apiVersion: "2020-06-01-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(GROUP_PAGE)
    );
    const client = new OrchidClient({ fetch, baselineMs: 1, maxRetries: 2 });
    const result = await client.listGroups(service);
    expect(result).toEqual(GROUP_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baselineMs: 1, maxRetries: 1 });
    const error = await client.listGroups(service).catch((err: unknown) => err);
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
    await expect(client.listGroups(service)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listGroups(service)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getGroup({ ...group, resourceGroupName: "../other" })).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects service names violating the OpenAPI pattern", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listGroups({ ...service, serviceName: "-bad-" })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listGroups(service)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listGroups(service, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call with paging", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_list_by_service");
    if (!tool) {
      throw new Error("group_list_by_service tool missing");
    }
    const result = await tool.handler({ ...service, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("get handler returns the group contract", async () => {
    const { fetch } = mockFetch(() => json(GROUP_CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_get", group);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(GROUP_ID);
  });

  test("create-or-update handler forwards displayName and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_CONTRACT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_create_or_update", {
      ...group,
      ifMatch: "*",
      body: { properties: { displayName: "temp group", type: "custom" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "temp group", type: "custom" },
    });
  });

  test("delete handler returns a confirmation payload", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_delete", { ...group, ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      groupId: GROUP_ID,
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("group-user handlers cover list, create, check and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET"
        ? json({ value: [USER_CONTRACT], nextLink: "" })
        : init?.method === "HEAD"
          ? empty(204)
          : init?.method === "DELETE"
            ? empty(204)
            : json(USER_CONTRACT, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));

    const listed = await server.callTool("group_user_list", group);
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);

    const created = await server.callTool("group_user_create", groupUser);
    expect(JSON.parse(created.content[0]?.text ?? "{}").properties.email).toBe("testuser1@live.com");

    const checked = await server.callTool("group_user_check_entity_exists", groupUser);
    expect(JSON.parse(checked.content[0]?.text ?? "{}").exists).toBe(true);

    const removed = await server.callTool("group_user_delete", groupUser);
    expect(JSON.parse(removed.content[0]?.text ?? "{}").removed).toBe(true);

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "HEAD", "DELETE"]);
  });

  test("entity-tag and update handlers execute against the service", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? empty(200, { ETag: "etag-7" }) : empty(204)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("group_get_entity_tag", group);
    expect(JSON.parse(tag.content[0]?.text ?? "{}").etag).toBe("etag-7");
    const updated = await server.callTool("group_update", {
      ...group,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(JSON.parse(updated.content[0]?.text ?? "{}").updated).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "PATCH"]);
  });

  test("handler validates input against the strict schema", async () => {
    const { fetch } = mockFetch(() => json(GROUP_PAGE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("group_get", group);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
