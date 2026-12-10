import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GraphClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationId,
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

const TENANT = "contoso.onmicrosoft.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(56);
    expect(keys).toContain("GET /{tenantID}/users");
    expect(keys).toContain("PATCH /{tenantID}/servicePrincipals/{objectId}/passwordCredentials");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("GraphClient", () => {
  test("builds tenant-scoped URLs with the api-version parameter", () => {
    const client = new GraphClient({ tenantId: TENANT });
    const url = client.buildUrl("/{tenantID}/users/{upnOrObjectId}", { upnOrObjectId: "alice@contoso.com" }, {
      $top: 5,
    });
    expect(url.origin).toBe("https://graph.windows.net");
    expect(url.pathname).toBe(`/${encodeURIComponent(TENANT)}/users/alice%40contoso.com`);
    expect(url.searchParams.get("api-version")).toBe("1.6");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("getUser sends an authenticated GET and decodes the JSON body", async () => {
    const user = { objectId: "u-1", displayName: "Alice", userPrincipalName: "alice@contoso.com" };
    const { fetch, calls } = mockFetch(() => json(user));
    const client = new GraphClient({ fetch, tenantId: TENANT, accessToken: "token-123" });
    const result = await client.getUser("alice@contoso.com");
    expect(result).toEqual(user);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${TENANT}/users/alice%40contoso.com`);
  });

  test("createUser posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ objectId: "u-2" }, 201));
    const client = createClient({ fetch, tenantId: TENANT });
    const created = await client.createUser({
      accountEnabled: true,
      displayName: "Bob",
      mailNickname: "bob",
      userPrincipalName: "bob@contoso.com",
      passwordProfile: { password: "s3cret" },
    });
    expect(created.objectId).toBe("u-2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ displayName: "Bob" });
  });

  test("deleteUser resolves undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    await expect(client.deleteUser("u-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ "odata.error": { code: "throttled" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new GraphClient({ fetch, tenantId: TENANT, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new GraphClient({ fetch, tenantId: TENANT, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ "odata.error": { code: "Unauthorized" } }, 401));
    const client = new GraphClient({ fetch, tenantId: TENANT, maxRetries: 3 });
    await expect(client.getApplication("app-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GraphClient({ fetch, tenantId: TENANT, maxRetries: 0 });
    const result: unknown = await client.listDomains();
    expect(result).toBe("{not-json");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GraphClient({ fetch: fetchImpl, tenantId: TENANT, maxRetries: 0 });
    await expect(client.getSignedInUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and protocols", () => {
    const client = new GraphClient({ tenantId: TENANT });
    expect(() => client.buildUrl("/{tenantID}/users/{upnOrObjectId}", { upnOrObjectId: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{tenantID}/users", { tenantID: "a/b" })).toThrow("Unsafe path parameter");
    const ftp = new GraphClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/{tenantID}/users")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new GraphClient({ fetch, tenantId: TENANT, maxRetries: 0, accessToken: "bad\r\nX-Evil: 1" });
    await expect(client.getSignedInUser()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("request dispatches by operation id and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "contoso.com" }] }));
    const client = new GraphClient({ fetch, tenantId: TENANT });
    const domains = await client.request<{ value: unknown[] }>("Domains_List");
    expect(domains.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    await expect(client.request("Nope_Nope" as OperationId)).rejects.toThrow("Unknown operation");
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

  test("users_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ objectId: "u-1", displayName: "Alice" }));
    const tools = createMcpTools(new GraphClient({ fetch, tenantId: TENANT }));
    const tool = tools.find((entry) => entry.name === "users_get");
    if (!tool) {
      throw new Error("users_get tool missing");
    }
    const result = await tool.handler({ upnOrObjectId: "alice@contoso.com" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ objectId: "u-1" });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ "odata.error": { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new GraphClient({ fetch, tenantId: TENANT }));
    const invalid = await server.callTool("groups_create", { displayName: "g" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("groups_create", {
      body: {
        displayName: "g",
        mailEnabled: false,
        mailNickname: "g",
        securityEnabled: true,
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toBe("401: HTTP 401 for POST /{tenantID}/groups");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(
      new GraphClient({ fetch: mockFetch(() => json({})).fetch, tenantId: TENANT })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
