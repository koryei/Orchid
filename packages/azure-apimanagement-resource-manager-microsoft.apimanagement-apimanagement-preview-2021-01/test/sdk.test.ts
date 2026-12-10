import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const service = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const group = { ...service, groupId: "developers" };
const groupUser = { ...group, userId: "alice@example.com" };

const SERVICE_ROOT =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUP_TEMPLATE = `${SERVICE_TEMPLATE}/groups/{groupId}`;

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations with unique operation ids", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}/groups`);
    expect(keys).toContain(`HEAD ${GROUP_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${GROUP_TEMPLATE}`);
    expect(keys).toContain(`GET ${GROUP_TEMPLATE}/users`);
    expect(keys).toContain(`DELETE ${GROUP_TEMPLATE}/users/{userId}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGroups sends the api-version, bearer token and paging parameters", async () => {
    const payload = { value: [{ name: "developers", properties: { displayName: "Developers" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, token: "token-123" });
    const result = await client.listGroups(service, { filter: "name eq 'developers'", top: 10, skip: 0 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/groups`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("name eq 'developers'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getGroup encodes path segments and returns the group contract", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "developers", properties: { displayName: "Developers" } }, 200, { ETag: '"abc"' })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getGroup({ ...group, groupId: "dev group/1" });
    expect(result.properties?.displayName).toBe("Developers");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/groups/dev%20group%2F1`);
  });

  test("getGroupEntityTag surfaces the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: 'W/"etag-1"' } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.getGroupEntityTag(group);
    expect(tag.etag).toBe('W/"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateGroup sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "developers" }, 201, { ETag: '"new"' }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateGroup(
      group,
      { properties: { displayName: "Devs", description: "team" } },
      '"old"'
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"old"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Devs", description: "team" },
    });
  });

  test("updateGroup uses PATCH with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "developers" }));
    const client = new OrchidClient({ fetch });
    await client.updateGroup(group, { properties: { displayName: "Renamed" } }, '"etag"');
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("deleteGroup tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteGroup(group, '"etag"')).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("listGroupUsers and addGroupUser/removeGroupUser hit the nested user paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ value: [{ name: "alice@example.com" }] });
      }
      if (call === 2) {
        return json({ name: "alice@example.com" }, 201);
      }
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    const users = await client.listGroupUsers(group, { top: 5 });
    expect(users.value?.[0]?.name).toBe("alice@example.com");
    const added = await client.addGroupUser(groupUser);
    expect(added.name).toBe("alice@example.com");
    await client.removeGroupUser(groupUser);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `${SERVICE_ROOT}/groups/developers/users/alice%40example.com`
    );
  });

  test("checkGroupUserExists returns the entity tag", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.checkGroupUserExists(groupUser)).resolves.toEqual({ etag: null });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups(service)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroup(group).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroup(group)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listGroups(service)).rejects.toThrow("Malformed JSON response");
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
      client.listGroups(service, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/groups")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/groups")).toThrow("URL origin mismatch");
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/groups")
    ).not.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listGroups(service)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires every path parameter to be present", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroup({ ...group, groupId: "" })).rejects.toThrow(
      "Missing path parameter: groupId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("group_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "developers" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_list_by_service");
    if (!tool) {
      throw new Error("group_list_by_service tool missing");
    }
    const result = await tool.handler({ ...service, top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"developers"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("group_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_create_or_update", { ...group, displayName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_create_or_update", {
      ...group,
      displayName: "Devs",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("group_user_create handler returns the created user", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "alice@example.com" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_user_create", groupUser);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"alice@example.com"}');
    expect(calls[0]?.method).toBe("PUT");
  });

  test("group_delete handler reports the deleted group", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_delete", { ...group, ifMatch: '"etag"' });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true,"groupId":"developers"}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
