import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupContract,
  type UserContract,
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

const GROUP_ID = "5a58baeea40f7ef2e05bcf5a";
const USER_ID = "5a58bae8a40f7ef2e05bcda5";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /groups",
      "DELETE /groups/{groupId}",
      "GET /groups/{groupId}",
      "PATCH /groups/{groupId}",
      "PUT /groups/{groupId}",
      "GET /groups/{groupId}/users",
      "DELETE /groups/{groupId}/users/{uid}",
      "PUT /groups/{groupId}/users/{uid}",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Group_List",
      "Group_Delete",
      "Group_Get",
      "Group_Update",
      "Group_CreateOrUpdate",
      "GroupUser_List",
      "GroupUser_Delete",
      "GroupUser_Create",
    ]);
  });
});

describe("OrchidClient", () => {
  test("groupList forwards OData paging and sends api-version", async () => {
    const payload = { count: 1, nextLink: "", value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.groupList({ filter: "name eq 'g1'", top: 10, skip: 5 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/groups");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'g1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("groupGet encodes path parameters and sends the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/groups/g1", name: "g1" }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.groupGet({ groupId: "g 1/2" });
    expect(result.name).toBe("g1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/groups/g%201%2F2");
    expect(calls[0]?.headers.get("Authorization")).toBe("secret-key");
  });

  test("groupDelete resolves for 204 responses and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.groupDelete({ groupId: GROUP_ID, ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("groupUpdate sends a PATCH with the JSON body and If-Match header", async () => {
    const body = { name: "renamed" };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.groupUpdate({ groupId: GROUP_ID, ifMatch: "etag-1", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("groupCreateOrUpdate sends a PUT with the create body and returns the entity", async () => {
    const body = { name: "g1", description: "partner group" };
    const created: GroupContract = { id: "/groups/g1", name: "g1", type: "custom" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.groupCreateOrUpdate({ groupId: GROUP_ID, body });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/groups/${GROUP_ID}`);
  });

  test("groupUserList returns the paged users payload", async () => {
    const payload = { count: 1, value: [{ id: "/users/u1", firstName: "Ada", state: "active" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.groupUserList({ groupId: GROUP_ID, top: 2 });
    expect(result.value?.[0]?.firstName).toBe("Ada");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/groups/${GROUP_ID}/users`);
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("groupUserCreate and groupUserDelete hit the member path", async () => {
    const member: UserContract = { id: `/users/${USER_ID}`, firstName: "Ada" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(member, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.groupUserCreate({ groupId: GROUP_ID, uid: USER_ID });
    await client.groupUserDelete({ groupId: GROUP_ID, uid: USER_ID });
    expect(created?.firstName).toBe("Ada");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/groups/${GROUP_ID}/users/${USER_ID}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/groups/${GROUP_ID}/users/${USER_ID}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.groupList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.groupGet({ groupId: GROUP_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.groupList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.groupList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/groups")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.expandPath("/groups/{groupId}", { groupId: "" })).toThrow(
      "Missing path parameter: groupId"
    );
  });

  test("rejects CRLF injected header values", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(client.groupList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.groupList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("group_list handler executes the SDK call", async () => {
    const payload = { value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_list");
    if (!tool) {
      throw new Error("group_list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("group_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_get", { groupId: GROUP_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("group_delete and group_update handlers return acknowledgements", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("group_delete", { groupId: GROUP_ID, ifMatch: "*" });
    expect(deleted.isError, deleted.content[0]?.text).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("group_update", {
      groupId: GROUP_ID,
      ifMatch: "*",
      body: { name: "renamed" },
    });
    expect(updated.isError, updated.content[0]?.text).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("group_create_or_update handler returns the created entity", async () => {
    const created: GroupContract = { id: "/groups/g1", name: "g1", type: "custom" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_create_or_update", {
      groupId: GROUP_ID,
      body: { name: "g1" },
    });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(created));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("group member tools list, add and remove users", async () => {
    const payload = { value: [{ id: "/users/u1", firstName: "Ada" }] };
    const member: UserContract = { id: "/users/u1", firstName: "Ada" };
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1 && url.pathname.endsWith("/users")) return json(payload);
      if (call === 2) return json(member, 201);
      return new Response(null, { status: 204 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("group_user_list", { groupId: GROUP_ID });
    expect(listed.isError, listed.content[0]?.text).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(payload));
    const added = await server.callTool("group_user_create", { groupId: GROUP_ID, uid: USER_ID });
    expect(added.content[0]?.text).toBe(JSON.stringify(member));
    const removed = await server.callTool("group_user_delete", {
      groupId: GROUP_ID,
      uid: USER_ID,
    });
    expect(removed.content[0]?.text).toBe("removed");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
