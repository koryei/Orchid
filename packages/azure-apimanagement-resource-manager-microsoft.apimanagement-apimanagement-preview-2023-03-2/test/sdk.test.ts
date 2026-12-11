import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUP_TEMPLATE = `${SERVICE_TEMPLATE}/groups/{groupId}`;
const USER_TEMPLATE = `${GROUP_TEMPLATE}/users/{userId}`;
const SERVICE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/groups`,
      `HEAD ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `PUT ${GROUP_TEMPLATE}`,
      `PATCH ${GROUP_TEMPLATE}`,
      `DELETE ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}/users`,
      `HEAD ${USER_TEMPLATE}`,
      `PUT ${USER_TEMPLATE}`,
      `DELETE ${USER_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGroups encodes scope, OData filters and the api-version", async () => {
    const page = { value: [{ id: "/groups/1", name: "developers" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listGroups({ ...scope, filter: "name eq 'dev'", top: 5, skip: 2 });
    expect(result).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE}/groups`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'dev'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getGroupEntityTag reads the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = createClient({ fetch });
    await expect(client.getGroupEntityTag({ ...scope, groupId: "g1" })).resolves.toEqual({ etag: "W/\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE}/groups/g1`);
  });

  test("createOrUpdateGroup sends the JSON body and If-Match header", async () => {
    const created = { id: "/groups/g1", name: "g1", properties: { displayName: "Partners" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateGroup({
      ...scope,
      groupId: "g1",
      ifMatch: "W/\"1\"",
      parameters: { properties: { displayName: "Partners" } },
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Partners" } });
  });

  test("updateGroup uses PATCH and deleteGroup resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json({ id: "/groups/g1" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.updateGroup({ ...scope, groupId: "g1", ifMatch: "*", parameters: { properties: { description: "d" } } })
    ).resolves.toEqual({ id: "/groups/g1" });
    await expect(client.deleteGroup({ ...scope, groupId: "g1", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("checkGroupUserExists maps 404 to false and 204 to true", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 404 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.checkGroupUserExists({ ...scope, groupId: "g1", userId: "u1" })).resolves.toBe(false);
    await expect(client.checkGroupUserExists({ ...scope, groupId: "g1", userId: "u1" })).resolves.toBe(true);
  });

  test("addGroupUser and removeGroupUser hit the membership path", async () => {
    const user = { id: "/users/u1", name: "u1" };
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(user, 201) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.addGroupUser({ ...scope, groupId: "g1", userId: "u1" })).resolves.toEqual(user);
    await expect(client.removeGroupUser({ ...scope, groupId: "g1", userId: "u1" })).resolves.toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE}/groups/g1/users/u1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroupUsers({ ...scope, groupId: "g1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroup({ ...scope, groupId: "g1" }).catch((err: unknown) => err);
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
    await expect(client.getGroup({ ...scope, groupId: "g1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, CRLF headers and path traversal", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroup({ ...scope, groupId: "g1" })).rejects.toThrow("Malformed JSON response");
    expect(() => client.buildUrl("/groups", {})).not.toThrow();
    const traversal = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(traversal.getGroup({ ...scope, groupId: "g1" })).rejects.toThrow("Invalid CRLF sequence");
    await expect(client.getGroup({ ...scope, groupId: "../escape" })).rejects.toThrow("Invalid path parameter");
  });

  test("aborts via caller signal and rejects non-http base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listGroups(scope, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/groups")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("group_get handler executes the SDK call", async () => {
    const group = { id: "/groups/g1", name: "g1" };
    const { fetch, calls } = mockFetch(() => json(group));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_get");
    if (!tool) {
      throw new Error("group_get tool missing");
    }
    const result = await tool.handler({ ...scope, groupId: "g1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(group));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("group_user_check_entity_exists reports membership as JSON", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "group_user_check_entity_exists");
    if (!tool) {
      throw new Error("group_user_check_entity_exists tool missing");
    }
    const result = await tool.handler({ ...scope, groupId: "g1", userId: "u1" });
    expect(result.content[0]?.text).toBe("{\"exists\":true}");
  });

  test("group_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_update", { ...scope, groupId: "g1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_update", {
      ...scope,
      groupId: "g1",
      ifMatch: "*",
      parameters: { properties: { description: "d" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("group_delete returns a confirmation message", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("group_delete", { ...scope, groupId: "g1", ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Group g1 deleted");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
