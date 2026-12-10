import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const USERS_PAGE = {
  _embedded: { data: [{ id: 869048, first_name: "John", last_name: "Smith", login_name: "jsmith" }] },
  page: 1,
  page_size: 10,
  total_items: 1,
  total_pages: 1,
};

const SINGLE_USER = { _embedded: { data: { id: 869048, email: "john.smith@example.com" } }, page: 1 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/accounts/{account_id}/users",
      "GET /api/accounts/{account_id}/users/{user_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUsers builds the path and forwards pagination and filter query params", async () => {
    const { fetch, calls } = mockFetch(() => json(USERS_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.getUsers("451496", {
      pageSize: 10,
      page: 2,
      firstName: "John",
      lastName: "Smith",
      loginName: "jsmith",
      email: "john.smith@example.com",
    });
    expect(result).toEqual(USERS_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.vonage.com");
    expect(url.pathname).toBe("/t/vbc.prod/provisioning/api/accounts/451496/users");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("first_name")).toBe("John");
    expect(url.searchParams.get("last_name")).toBe("Smith");
    expect(url.searchParams.get("login_name")).toBe("jsmith");
    expect(url.searchParams.get("email")).toBe("john.smith@example.com");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getUserById encodes both path parameters and sends no query string", async () => {
    const { fetch, calls } = mockFetch(() => json(SINGLE_USER));
    const client = createClient({ fetch });
    const result = await client.getUserById(451496, 869048);
    expect(result).toEqual(SINGLE_USER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/t/vbc.prod/provisioning/api/accounts/451496/users/869048");
    expect(url.search).toBe("");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("respects a custom base URL and rejects unsafe path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(USERS_PAGE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.getUsers("acct");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/api/accounts/acct/users");
    expect(() => client.getUsers("../etc")).toThrow("Unsafe path parameter");
    expect(() => client.getUserById(1, "a/b")).toThrow("Unsafe path parameter");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ msg: "slow down" }, 429, { "Retry-After": "0" }) : json(USERS_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUsers("451496")).resolves.toEqual(USERS_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUserById(1, 2).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ msg: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ msg: "User not found", status: 404 }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUserById(1, 999)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUsers("1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUsers("1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and blocks CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/accounts/1/users")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(USERS_PAGE));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.getUsers("1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /api/accounts/{account_id}/users",
      "GET /api/accounts/{account_id}/users/{user_id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_users handler executes the SDK call with filters", async () => {
    const { fetch, calls } = mockFetch(() => json(USERS_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account_users");
    if (!tool) {
      throw new Error("get_account_users tool missing");
    }
    const result = await tool.handler({ accountId: "451496", pageSize: 10, firstName: "John" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USERS_PAGE));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("first_name")).toBe("John");
  });

  test("get_user_by_id handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ msg: "User not found", status: 404 }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user_by_id", { accountId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user_by_id", { accountId: 1, userId: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools has full catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
