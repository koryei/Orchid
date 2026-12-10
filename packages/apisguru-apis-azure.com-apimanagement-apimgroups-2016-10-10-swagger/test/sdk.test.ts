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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const SERVICE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SERVICE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/groups`,
      `DELETE ${SERVICE_TEMPLATE}/groups/{groupId}`,
      `GET ${SERVICE_TEMPLATE}/groups/{groupId}`,
      `PATCH ${SERVICE_TEMPLATE}/groups/{groupId}`,
      `PUT ${SERVICE_TEMPLATE}/groups/{groupId}`,
      `GET ${SERVICE_TEMPLATE}/groups/{groupId}/users`,
      `DELETE ${SERVICE_TEMPLATE}/groups/{groupId}/users/{uid}`,
      `PUT ${SERVICE_TEMPLATE}/groups/{groupId}/users/{uid}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("groupsList forwards OData paging and sends api-version", async () => {
    const payload = { count: 1, nextLink: "", value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.groupsList({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "name eq 'g1'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/groups`);
    expect(url.searchParams.get("api-version")).toBe("2016-10-10");
    expect(url.searchParams.get("$filter")).toBe("name eq 'g1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("groupGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/groups/g1", name: "g1" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.groupGet({ ...SERVICE, groupId: "g 1/2" });
    expect(result.name).toBe("g1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/groups/g%201%2F2`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("groupDelete resolves for 204 responses and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.groupDelete({ ...SERVICE, groupId: "g1", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("groupUpdate sends a PATCH with the JSON body and If-Match header", async () => {
    const body = { name: "renamed" };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.groupUpdate({ ...SERVICE, groupId: "g1", ifMatch: "etag-1", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("groupCreateOrUpdate sends a PUT with the create body", async () => {
    const body = { name: "g1", description: "partner group" };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.groupCreateOrUpdate({ ...SERVICE, groupId: "g1", body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/groups/g1`);
  });

  test("groupUsersList returns the paged users payload", async () => {
    const payload = {
      count: 1,
      value: [{ id: "/users/u1", firstName: "Ada", state: "Active" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.groupUsersList({ ...SERVICE, groupId: "g1", top: 2 });
    expect(result.value?.[0]?.firstName).toBe("Ada");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/groups/g1/users`);
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("groupUserCreate and groupUserDelete hit the member path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.groupUserCreate({ ...SERVICE, groupId: "g1", uid: "u1" });
    await client.groupUserDelete({ ...SERVICE, groupId: "g1", uid: "u1" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/groups/g1/users/u1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/groups/g1/users/u1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.groupsList(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .groupGet({ ...SERVICE, groupId: "g1" })
      .catch((err: unknown) => err);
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
    await expect(client.groupsList(SERVICE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.groupsList(SERVICE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/groups")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/groups", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF injected header values", async () => {
    const crlfClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(crlfClient.groupsList(SERVICE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.groupsList(SERVICE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("groups_list_by_service handler executes the SDK call", async () => {
    const payload = { value: [{ id: "/groups/g1", name: "g1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "groups_list_by_service");
    if (!tool) {
      throw new Error("groups_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE, top: 1 });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("groups_get", { groupId: "g1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("groups_get", { ...SERVICE, groupId: "g1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("groups_delete and groups_update handlers return acknowledgements", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("groups_delete", {
      ...SERVICE,
      groupId: "g1",
      ifMatch: "*",
    });
    expect(deleted.isError, deleted.content[0]?.text).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("groups_update", {
      ...SERVICE,
      groupId: "g1",
      ifMatch: "*",
      body: { name: "renamed" },
    });
    expect(updated.isError, updated.content[0]?.text).toBeUndefined();
    expect(updated.content[0]?.text).toBe("updated");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("groups_create_or_update handler returns the acknowledgement", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("groups_create_or_update", {
      ...SERVICE,
      groupId: "g1",
      body: { name: "g1" },
    });
    expect(result.isError, result.content[0]?.text).toBeUndefined();
    expect(result.content[0]?.text).toBe("created-or-updated");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("group member tools list, add and remove users", async () => {
    const payload = { value: [{ id: "/users/u1", firstName: "Ada" }] };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/users") && calls.length === 1
        ? json(payload)
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("group_users_list_by_groups", {
      ...SERVICE,
      groupId: "g1",
    });
    expect(listed.isError, listed.content[0]?.text).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(payload));
    const added = await server.callTool("group_users_create", {
      ...SERVICE,
      groupId: "g1",
      uid: "u1",
    });
    expect(added.content[0]?.text).toBe("added");
    const removed = await server.callTool("group_users_delete", {
      ...SERVICE,
      groupId: "g1",
      uid: "u1",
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
