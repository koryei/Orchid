import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const baseUrl = "https://api.citrixonline.com/identity/v1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /Groups",
      "POST /Groups",
      "DELETE /Groups/{groupKey}",
      "GET /Groups/{groupKey}",
      "PATCH /Groups/{groupKey}",
      "PUT /Groups/{groupKey}",
      "GET /Schemas/Users",
      "GET /ServiceProviderConfigs",
      "GET /Users",
      "POST /Users",
      "GET /Users/me",
      "PATCH /Users/me",
      "PUT /Users/me",
      "DELETE /Users/{userKey}",
      "GET /Users/{userKey}",
      "PATCH /Users/{userKey}",
      "PUT /Users/{userKey}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getGroups forwards the SCIM filter and sends the bearer token", async () => {
    const collection = {
      resources: [
        {
          id: "1",
          displayName: "Engineering",
          meta: { created: "2020-01-01T00:00:00Z", location: `${baseUrl}/Groups/1` },
        },
      ],
      totalResults: 1,
    };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getGroups({ filter: 'displayName eq "Engineering"' });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/identity/v1/Groups");
    expect(url.searchParams.get("filter")).toBe('displayName eq "Engineering"');
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createGroup posts a JSON body to /Groups", async () => {
    const created = {
      id: "9",
      displayName: "Ops",
      meta: { created: "2020-01-01T00:00:00Z", location: `${baseUrl}/Groups/9` },
    };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const group = await client.createGroup({
      displayName: "Ops",
      members: [{ type: "user", value: "42" }],
    });
    expect(group).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "Ops",
      members: [{ type: "user", value: "42" }],
    });
  });

  test("group sub-resource methods use the path key and the right verbs", async () => {
    const group = {
      id: "7",
      displayName: "Sales",
      meta: { created: "2020-01-01T00:00:00Z", location: `${baseUrl}/Groups/7` },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/7") ? json(group) : new Response("", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getGroup(7)).toEqual(group);
    expect(await client.updateGroup(7, { displayName: "Sales" })).toEqual(group);
    expect(await client.replaceGroup(7, { displayName: "Sales" })).toEqual(group);
    await client.deleteGroup(7);
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/identity/v1/Groups/7");
    }
  });

  test("user collection, creation and /Users/me operations hit the documented paths", async () => {
    const user = {
      id: "5",
      displayName: "Ada",
      locale: "en-US",
      timezone: "UTC",
      userName: "ada@example.com",
      name: { familyName: "Lovelace", givenName: "Ada" },
      meta: { created: "2020-01-01T00:00:00Z", location: `${baseUrl}/Users/5` },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/identity/v1/Users" && url.searchParams.has("filter")
        ? json({ resources: [user], totalResults: 1 })
        : json(user)
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.getUsers({ filter: "userName eq \"ada@example.com\"" });
    expect(listed.totalResults).toBe(1);
    expect(await client.createUsers({ userName: "ada@example.com" })).toEqual(user);
    expect(await client.getMe()).toEqual(user);
    expect(await client.updateMe({ displayName: "Ada L" })).toEqual(user);
    expect(await client.replaceMe({ userName: "ada@example.com" })).toEqual(user);
    expect(await client.getUser("5")).toEqual(user);
    expect(await client.updateUser("5", { displayName: "Ada" })).toEqual(user);
    expect(await client.replaceUser("5", { displayName: "Ada" })).toEqual(user);
    const paths = calls.map((c) => `${c.method} ${new URL(c.url).pathname}`);
    expect(paths).toEqual([
      "GET /identity/v1/Users",
      "POST /identity/v1/Users",
      "GET /identity/v1/Users/me",
      "PATCH /identity/v1/Users/me",
      "PUT /identity/v1/Users/me",
      "GET /identity/v1/Users/5",
      "PATCH /identity/v1/Users/5",
      "PUT /identity/v1/Users/5",
    ]);
  });

  test("deleteUser, getUserSchema and getServiceProviderConfigs are wired", async () => {
    const schema = {
      id: "urn:scim:schemas:core:1.0:User",
      name: "User",
      description: "user",
      schema: "urn:scim:schemas:core:1.0",
      endpoint: "/Users",
      attributes: [
        {
          name: "userName",
          type: "String",
          multiValued: false,
          description: "username",
          schema: "urn:scim:schemas:core:1.0",
          readOnly: false,
          required: true,
          caseExact: false,
        },
      ],
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/Schemas/Users")
        ? json(schema)
        : url.pathname.endsWith("/ServiceProviderConfigs")
          ? json({ documentationUrl: "https://developer.citrixonline.com" })
          : new Response("", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getUserSchema()).toEqual(schema);
    expect((await client.getServiceProviderConfigs()).documentationUrl).toBe(
      "https://developer.citrixonline.com"
    );
    await client.deleteUser(11);
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /identity/v1/Schemas/Users",
      "GET /identity/v1/ServiceProviderConfigs",
      "DELETE /identity/v1/Users/11",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ resources: [], totalResults: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUsers()).resolves.toEqual({ resources: [], totalResults: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "gateway" }, 502));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "gateway" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid token" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMe()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMe()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header injection and path traversal in parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getMe()).rejects.toThrow("CRLF");
    const clean = new OrchidClient({ fetch });
    await expect(clean.getUser("../secrets")).rejects.toThrow("Invalid path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMe({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols for the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Users")).toThrow("Unsupported protocol");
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

  test("get_users handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [], totalResults: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_users");
    if (!tool) {
      throw new Error("get_users tool missing");
    }
    const result = await tool.handler({ filter: "userName eq \"a\"" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"resources\":[],\"totalResults\":0}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("userName eq \"a\"");
  });

  test("create_group validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid token" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_group", { displayName: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_group", { displayName: "Ops" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update_user requires both the key and the user definition", async () => {
    const user = {
      id: "3",
      displayName: "Bob",
      locale: "en-US",
      timezone: "UTC",
      userName: "bob@example.com",
      name: { familyName: "B", givenName: "Bob" },
      meta: { created: "2020-01-01T00:00:00Z", location: `${baseUrl}/Users/3` },
    };
    const { fetch, calls } = mockFetch(() => json(user));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("update_user", { userKey: 3 });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("update_user", { userKey: 3, user: { displayName: "Bob" } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/identity/v1/Users/3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
