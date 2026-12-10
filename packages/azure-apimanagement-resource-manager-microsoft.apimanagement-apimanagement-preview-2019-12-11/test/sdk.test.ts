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
  body: string | null;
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const usersTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";

const usersBase =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(`GET ${usersTemplate}`);
    expect(keys).toContain(`HEAD ${usersTemplate}/{userId}`);
    expect(keys).toContain(`POST ${usersTemplate}/{userId}/token`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("userListByService sends OData query params and the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }], count: 1 }));
    const client = new OrchidClient({ fetch, ...scope, accessToken: "tok" });
    const page = await client.userListByService({ filter: "state eq 'active'", top: 5, skip: 2, expandGroups: true });
    expect(page.value).toEqual([{ name: "u1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(usersBase);
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("userGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } })
    );
    const client = new OrchidClient({ fetch, ...scope });
    const etag = await client.userGetEntityTag({ userId: "u1" });
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${usersBase}/u1`);
  });

  test("userCreateOrUpdate PUTs a JSON body and honours If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1", properties: { email: "a@b.c" } }));
    const client = createClient({ fetch, ...scope });
    const user = await client.userCreateOrUpdate(
      { userId: "u1" },
      { properties: { email: "a@b.c", firstName: "A" } },
      { etag: "*" }
    );
    expect(user.properties?.email).toBe("a@b.c");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { email: "a@b.c", firstName: "A" } });
  });

  test("userDelete forwards deleteSubscriptions/notify flags", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...scope });
    await client.userDelete({ userId: "u1", deleteSubscriptions: true, notify: false }, { etag: "\"v1\"" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("false");
  });

  test("userGetSharedAccessToken posts the token parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "shared-token" }));
    const client = new OrchidClient({ fetch, ...scope });
    const result = await client.userGetSharedAccessToken(
      { userId: "u1" },
      { properties: { keyType: "primary", expiry: "2030-01-01T00:00:00Z" } }
    );
    expect(result.value).toBe("shared-token");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${usersBase}/u1/token`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.userGroupList({ userId: "u1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.userIdentitiesList({ userId: "u1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 3 });
    await expect(client.userGet({ userId: "u1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...scope, maxRetries: 0 });
    await expect(client.userGet({ userId: "u1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...scope, maxRetries: 0 });
    await expect(
      client.userConfirmationPasswordSend({ userId: "u1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");
    const scoped = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(scoped.userGet({ userId: "u1" })).rejects.toThrow("Missing path parameter: subscriptionId");
  });

  test("encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, ...scope });
    await client.userGet({ userId: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${usersBase}/a%20b%2Fc`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("user_get tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "u1", properties: { email: "a@b.c" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...scope }));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const result = await tool.handler({ userId: "u1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "u1",
      properties: { email: "a@b.c" },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const invalid = await server.callTool("user_update", { userId: "u1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_get", { userId: "u1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutating tools succeed on 2xx responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ value: "https://portal/sso" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, ...scope }));
    const updated = await server.callTool("user_update", { userId: "u1", etag: "\"e\"", note: "n" });
    expect(updated.isError).toBeUndefined();
    const sso = await server.callTool("user_generate_sso_url", { userId: "u1" });
    expect(JSON.parse(sso.content[0]?.text ?? "{}")).toEqual({ value: "https://portal/sso" });
    expect(calls[0]?.headers.get("If-Match")).toBe("\"e\"");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
