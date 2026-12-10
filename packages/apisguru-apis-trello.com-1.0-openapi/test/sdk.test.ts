import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  ValidationError,
  createClient,
  describeEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { ENDPOINT_PARAMS } from "../src/params";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(String(input));
    calls.push({
      url,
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

const AUTH = { apiKey: "app-key", token: "user-token" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(Object.keys(ENDPOINT_PARAMS).length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /actions/{idAction}")).toBe(true);
    expect(keys.has("PUT /webhooks/")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("describes parameters for a path with placeholders", () => {
    const shape = describeEndpoint("getListsCardsByIdList");
    expect(shape.path).toEqual(["idList"]);
    expect(shape.query).toEqual(["key", "token"]);
    expect(shape.body).toBe(false);
    expect(describeEndpoint("addListsCardsByIdList").body).toBe(true);
    expect(() => describeEndpoint("doesNotExist")).toThrow(ValidationError);
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and injects key/token", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "abc" }]));
    const client = new OrchidClient({ fetch, ...AUTH });
    const result = await client.api("getBoardsByIdBoard", { path: { idBoard: "abc" } });
    expect(result).toEqual([{ id: "abc" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/1/boards/abc");
    expect(calls[0]?.url.searchParams.get("key")).toBe("app-key");
    expect(calls[0]?.url.searchParams.get("token")).toBe("user-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path values and forwards optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, ...AUTH });
    await client.api("getCardsByIdCard", {
      path: { idCard: "a b/c" },
      query: { fields: "name,desc", members: true },
    });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/1/cards/a%20b%2Fc");
    expect(url?.searchParams.get("fields")).toBe("name,desc");
    expect(url?.searchParams.get("members")).toBe("true");
  });

  test("sends a JSON body for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new" }));
    const client = new OrchidClient({ fetch, ...AUTH });
    await client.api("addCards", { query: { name: "Card", idList: "list-1" }, body: { name: "Card" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Card" }));
    expect(calls[0]?.url.pathname).toBe("/1/cards");
  });

  test("throws ValidationError for missing path or query parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("getCardsByIdCard", {})).toThrow("Missing path parameter");
    expect(() => client.buildUrl("getCardsByIdCard", { path: { idCard: "x" } })).toThrow(
      "Missing required query parameter"
    );
    expect(() =>
      client.buildUrl("getCardsByIdCard", {
        path: { idCard: "x" },
        query: { key: "k", token: "t" },
      })
    ).not.toThrow();
    expect(() =>
      client.buildUrl("getCardsByIdCard", { path: { idCard: "x", nope: "y" } })
    ).toThrow("Unknown path parameter");
    expect(() => client.buildUrl("nope", {})).toThrow("Unknown operation");
    expect(() =>
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch, ...AUTH }).buildUrl("getBatch", {
        query: { urls: "/members/me" },
      })
    ).not.toThrow();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, ...AUTH });
    await expect(client.api("getMembersByIdMember", { path: { idMember: "me" } })).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, ...AUTH });
    const error = await client
      .api("getMembersByIdMember", { path: { idMember: "me" } })
      .catch((err: unknown) => err);
    if (!(error instanceof ApiError)) {
      throw new Error(`expected ApiError, received ${String(error)}`);
    }
    expect(error.status).toBe(503);
    expect(error.body).toEqual({ message: "down" });
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "invalid token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, ...AUTH });
    await expect(client.api("getTokensByToken", { path: { token: "t" } })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, ...AUTH });
    await expect(client2.api("getTypesById", { path: { id: "1" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("propagates caller aborts and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, ...AUTH });
    await expect(
      client.api("getMembersByIdMember", { path: { idMember: "me" } }, { signal: controller.signal })
    ).rejects.toThrow("aborted");

    const injecting = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
      ...AUTH,
    });
    await expect(injecting.api("getMembersByIdMember", { path: { idMember: "me" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/1", ...AUTH });
    expect(() => client.buildUrl("getMembersByIdMember", { path: { idMember: "me" } })).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call through the client", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "list-1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch, ...AUTH }));
    const tool = tools.find((entry) => entry.name === "getBoardsListsByIdBoard");
    if (!tool) {
      throw new Error("getBoardsListsByIdBoard tool missing");
    }
    const rejected = await tool.handler({});
    expect(rejected.isError).toBe(true);
    const result = await tool.handler({ idBoard: "b1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"list-1\"}]");
    expect(calls[0]?.url.pathname).toBe("/1/boards/b1/lists");
  });

  test("reports HTTP failures and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...AUTH }));
    const failure = await server.callTool("getCardsByIdCard", { idCard: "c1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
