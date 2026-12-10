import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupPathParams,
  type GroupUserPathParams,
  type ServicePathParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SERVICE: ServicePathParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const GROUP: GroupPathParams = { ...SERVICE, groupId: "developers" };

const GROUP_USER: GroupUserPathParams = { ...GROUP, userId: "user-1" };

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGroups expands path params, forwards filters and sets api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "developers" }], nextLink: null }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listGroups(SERVICE, { $top: 2, $skip: 1, $filter: "startswith(name,'dev')" });
    expect(result).toEqual({ value: [{ name: "developers" }], nextLink: null });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/groups"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("$filter")).toBe("startswith(name,'dev')");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getGroupEntityTag performs a HEAD request and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = createClient({ fetch });
    const tag = await client.getGroupEntityTag(GROUP);
    expect(tag).toBe("W/\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/groups/developers")).toBe(true);
  });

  test("checkGroupUserExists reports false on 404 instead of throwing", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 404 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.checkGroupUserExists(GROUP_USER)).resolves.toBe(false);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/groups/developers/users/user-1")).toBe(true);
  });

  test("createOrUpdateGroup sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "developers" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "Developers", type: "custom" } };
    await client.createOrUpdateGroup(GROUP, body, "W/\"etag-1\"");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateGroup and deleteGroup require If-Match and hit PATCH/DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "developers" })
    );
    const client = new OrchidClient({ fetch });
    await client.updateGroup(GROUP, { properties: { displayName: "Devs" } }, "W/\"e1\"");
    await client.deleteGroup(GROUP, "W/\"e1\"");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls.every((call) => call.headers.get("If-Match") === "W/\"e1\"")).toBe(true);
  });

  test("addGroupUser and removeGroupUser hit PUT/DELETE on the membership path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: "user-1" }, 201)
    );
    const client = new OrchidClient({ fetch });
    await client.addGroupUser(GROUP_USER);
    await client.removeGroupUser(GROUP_USER);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PUT /subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/groups/developers/users/user-1",
      "DELETE /subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/groups/developers/users/user-1",
    ]);
  });

  test("listGroupUsers forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: null }));
    const client = new OrchidClient({ fetch });
    await client.listGroupUsers(GROUP, { $top: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/groups/developers/users")).toBe(true);
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("getGroup surfaces ApiError with status and body on 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await client.getGroup(GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroup(GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroup(GROUP)).rejects.toThrow("Malformed JSON response");
  });

  test("missing path parameters and non-http base URLs are rejected", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/groups", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/groups", {})).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.getGroup(GROUP)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGroup(GROUP, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("group_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "administrators" }], nextLink: null }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_list_by_service");
    if (!tool) {
      throw new Error("group_list_by_service tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: "administrators" }],
      nextLink: null,
    });
  });

  test("group_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_get", GROUP);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("group_user_check_entity_exists reports membership", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_user_check_entity_exists", GROUP_USER);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Entity exists");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
