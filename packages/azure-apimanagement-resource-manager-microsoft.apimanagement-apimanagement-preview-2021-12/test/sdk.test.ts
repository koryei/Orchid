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

const SERVICE = { resourceGroupName: "rg-orchid", serviceName: "apim-orchid" } as const;
const GROUP = { ...SERVICE, groupId: "devs" } as const;
const MEMBER = { ...GROUP, userId: "u-1" } as const;
const BASE =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups"
    );
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}"
    );
  });
});

describe("OrchidClient", () => {
  test("groupListByService builds the ARM path with api-version and OData paging", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "devs", properties: { displayName: "Developers" } }], count: 1 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", token: "tok" });
    const page = await client.groupListByService({
      ...SERVICE,
      filter: "name eq 'devs'",
      top: 10,
      skip: 5,
    });
    expect(page.count).toBe(1);
    expect(page.value?.[0]?.properties?.displayName).toBe("Developers");
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/groups`);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'devs'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("groupGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc"' } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const tag = await client.groupGetEntityTag(GROUP);
    expect(tag.etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/groups/devs`);
  });

  test("groupGet decodes the group contract for the given resource", async () => {
    const group = { id: "/groups/devs", name: "devs", properties: { displayName: "Developers" } };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.groupGet(GROUP);
    expect(result).toEqual(group);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/groups/devs")).toBe(true);
    expect(url.pathname.startsWith("/subscriptions/sub-1/resourceGroups/rg-orchid")).toBe(true);
  });

  test("groupCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "devs" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.groupCreateOrUpdate({
      ...GROUP,
      ifMatch: "*",
      body: { properties: { displayName: "Developers", description: "Dev portal" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Developers", description: "Dev portal" },
    });
  });

  test("groupUpdate requires If-Match and groupDelete sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "devs" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.groupUpdate({
      ...GROUP,
      ifMatch: '"v1"',
      body: { properties: { displayName: "D" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(await client.groupDelete({ ...GROUP, ifMatch: '"v1"' })).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("groupUserList and groupUserCreate target the nested member path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "u-1" }] }) : json({ name: "u-1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const page = await client.groupUserList({ ...GROUP, top: 1 });
    expect(page.value?.[0]?.name).toBe("u-1");
    const user = await client.groupUserCreate(MEMBER);
    expect(user.name).toBe("u-1");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/groups/devs/users")).toBe(true);
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/groups/devs/users/u-1")).toBe(true);
  });

  test("groupUserCheckEntityExists maps 404 to false and 204 to true", async () => {
    let status = 204;
    const { fetch } = mockFetch(() => new Response(null, { status }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    expect(await client.groupUserCheckEntityExists(MEMBER)).toBe(true);
    status = 404;
    expect(await client.groupUserCheckEntityExists(MEMBER)).toBe(false);
  });

  test("path placeholders are URL-encoded and missing ones are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "a b" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.groupGet({ ...SERVICE, groupId: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/groups/a%20b%2Fc")).toBe(true);
    const unscoped = new OrchidClient({ fetch });
    await expect(unscoped.groupGet(GROUP)).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "devs" })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.groupGet(GROUP)).resolves.toEqual({ name: "devs" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.groupGet(GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      subscriptionId: "sub-1",
      maxRetries: 3,
    });
    await expect(client.groupGet(GROUP)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({
      fetch: malformed.fetch,
      subscriptionId: "sub-1",
      maxRetries: 0,
    });
    await expect(brokenClient.groupGet(GROUP)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and non-http protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "sub-1", token: "abc\r\nX-Evil: 1" });
    await expect(injected.groupGet(GROUP)).rejects.toThrow("Invalid CRLF sequence in header value");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/groups")).toThrow("Unsupported protocol");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.groupGet(GROUP, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
  });

  test("group_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "devs" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "group_get");
    if (!tool) {
      throw new Error("group_get tool missing");
    }
    const result = await tool.handler(GROUP);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"devs"}');
  });

  test("group_delete handler reports success and validates If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("group_delete", GROUP);
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("group_delete", { ...GROUP, ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"deleted":true}');
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("group_user_check_entity_exists reports existence and HTTP errors", async () => {
    let status = 204;
    const { fetch } = mockFetch(() => new Response(null, { status }));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 })
    );
    const exists = await server.callTool("group_user_check_entity_exists", MEMBER);
    expect(exists.content[0]?.text).toBe('{"exists":true}');
    status = 500;
    const failure = await server.callTool("group_user_check_entity_exists", MEMBER);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12"
    );
  });
});
