import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

describe("SDK endpoint manifest", () => {
  test("lists every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("GET /ping");
    expect(keys).toContain("POST /lists/{list_id}/members/{subscriber_hash}/tags");
    expect(keys).toContain("DELETE /verified-domains/{domain_name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRoot hits the API root with JSON accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ account_id: "abc123", account_name: "Demo" }));
    const client = new OrchidClient({ fetch });
    const root = await client.call("getRoot");
    expect(root).toEqual({ account_id: "abc123", account_name: "Demo" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://server.api.mailchimp.com/3.0/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path params and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "member-1" }));
    const client = createClient({ fetch });
    await client.call("getListsIdMembersId", {
      pathParams: { list_id: "list/1", subscriber_hash: "user@example.com" },
      query: { fields: "id,email" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/3.0/lists/list%2F1/members/user%40example.com");
    expect(url.searchParams.get("fields")).toBe("id,email");
  });

  test("sends JSON bodies and basic auth on writes", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new-member" }, 200));
    const client = new OrchidClient({ fetch, apiKey: "secret-us1", username: "user" });
    await client.call("postListsIdMembers", {
      pathParams: { list_id: "abc" },
      query: { skip_merge_validation: true },
      body: { email_address: "a@b.co", status: "subscribed" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret-us1")}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email_address: "a@b.co",
      status: "subscribed",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("skip_merge_validation")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getPing")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getPing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("getListsId", { pathParams: { list_id: "missing" } })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getPing")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getPing", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ping")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/lists/{list_id}")).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.call("getPing")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("nope" as never)).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
    expect(toolName("getListsIdMembersId")).toBe("get_lists_id_members_id");
  });

  test("required path parameters are enforced by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getListsIdMembersId");
    if (!tool) {
      throw new Error("tool missing");
    }
    expect(tool.inputSchema.safeParse({ list_id: "a" }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ list_id: "a", subscriber_hash: "b" }).success
    ).toBe(true);
  });

  test("get_ping handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ health_status: "Everything's Chimpy!" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_ping");
    if (!tool) {
      throw new Error("get_ping tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"health_status":"Everything\'s Chimpy!"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/3.0/ping");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_lists_id", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_lists_id", { list_id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
    expect(server.version).toBe("3.0.55");
  });
});
