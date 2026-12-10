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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBe(46);
    expect(new Set(keys).size).toBe(46);
    expect(keys).toContain("GET /ruok");
    expect(keys).toContain("POST /your/configured/path/{requestId}");
    expect(keys).toContain("POST /entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("statusCheck hits GET /ruok with auth and customer headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ puppy: true, commit: "abc123" }));
    const client = new OrchidClient({ fetch, apiKey: "k-123", customerId: "cust-1" });
    const status = await client.statusCheck({ askingNicely: true });
    expect(status.puppy).toBe(true);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/ruok");
    expect(url.searchParams.get("askingNicely")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("api_key")).toBe("k-123");
    expect(calls[0]?.headers.get("X-Frankie-CustomerID")).toBe("cust-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queryDocument fills path params and percent-encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json({ requestId: "r1", document: { documentId: "d1" } }));
    const client = createClient({ fetch });
    await client.queryDocument("doc id 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/document/doc%20id%201");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(client.buildUrl("/entity/..").origin).toBe("https://api.demo.frankiefinancial.io");
    await expect(client.queryEntity("../admin")).rejects.toThrow("Unsafe path parameter");
    await expect(client.queryEntity(".")).rejects.toThrow("Unsafe path parameter");
    await expect(client.queryEntity("a/b")).rejects.toThrow("Unsafe path parameter");
  });

  test("updateCheckEntity serialises the body and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ checkId: "c1" }));
    const client = new OrchidClient({ fetch });
    await client.updateCheckEntity("e1", "profile", "summary", { entity: { entityId: "e1" } }, { force: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/entity/e1/verify/profile/summary");
    expect(url.searchParams.get("force")).toBe("true");
    expect(url.searchParams.get("noInvalidate")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ entity: { entityId: "e1" } });
  });

  test("array query params are joined with commas", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.businessOwnershipQuery(
      { organisation: { entityType: "ORGANISATION" } },
      { checkType: ["two_plus", "id"], entityCategories: ["ubos", "officers"], includeHistorical: true }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/business/ownership/query");
    expect(url.searchParams.get("checkType")).toBe("two_plus,id");
    expect(url.searchParams.get("entityCategories")).toBe("ubos,officers");
    expect(url.searchParams.get("includeHistorical")).toBe("true");
    expect(url.searchParams.get("onlyProfile")).toBeNull();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMsg: "slow down" }, 429, { "Retry-After": "0" }) : json({ puppy: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.statusCheck()).resolves.toEqual({ puppy: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "CORE-1" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queryEntity("e1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "CORE-1" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMsg: "unauthorised" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.queryEntity("e1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.statusCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.statusCheck({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ruok")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/ruok").toString()).toBe("https://example.test/api/ruok");
  });

  test("background requests send the X-Frankie-Background header", async () => {
    const { fetch, calls } = mockFetch(() => json({ requestId: "r1" }, 202));
    const client = new OrchidClient({ fetch });
    await client.queryDocument("d1", { background: true });
    expect(calls[0]?.headers.get("X-Frankie-Background")).toBe("1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(46);
    expect(new Set(keys).size).toBe(46);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("status_check handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ puppy: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "status_check");
    if (!tool) {
      throw new Error("status_check tool missing");
    }
    const result = await tool.handler({ askingNicely: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"puppy":true}');
  });

  test("query_entity validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errorMsg: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_entity", { entityId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_entity", { entityId: "e1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update_check_entity passes path, query and body through", async () => {
    const { fetch, calls } = mockFetch(() => json({ checkId: "c1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_check_entity", {
      entityId: "e1",
      checkType: "profile",
      resultLevel: "full",
      force: true,
      body: { entity: { entityId: "e1" } },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/entity/e1/verify/profile/full");
    expect(url.searchParams.get("force")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ entity: { entityId: "e1" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(46);
  });
});
