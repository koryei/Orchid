import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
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

describe("SDK endpoint manifest", () => {
  test("mirrors the operation table", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
      const meta = OPERATIONS[index];
      expect(endpoint.method).toBe(meta?.method as string);
      expect(endpoint.path).toBe(meta?.path as string);
      expect(endpoint.operationId).toBe(meta?.operationId as string);
    }
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("operation ids are unique", () => {
    const ids = OPERATIONS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = OPERATIONS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  test("operations resolve by operationId", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const meta = client.operation("getUserBalance");
    expect(meta.method).toBe("GET");
    expect(meta.path).toBe("/balance");
    expect(() => client.operation("nope_not_real")).toThrow("Unknown operation");
  });
});

describe("OrchidClient", () => {
  test("sends a bearer token and accepts JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { balance: "10.00" } }));
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    const result = await client.call("getUserBalance");
    expect(result).toEqual({ data: { balance: "10.00" } });
    expect(calls[0]?.url).toBe("https://api.telnyx.com/v2/balance");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("serializes path placeholders and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    await client.call("retrieveNumberOrder", {
      pathParams: { number_order_id: "12345" },
      query: { "page[size]": 25, include: ["a", "b"], flag: true, skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/number_orders/12345");
    expect(url.searchParams.get("page[size]")).toBe("25");
    expect(url.searchParams.getAll("include")).toEqual(["a", "b"]);
    expect(url.searchParams.get("flag")).toBe("true");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("encodes path parameters and rejects missing ones", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/numbers/{id}", { id: "a b/c" });
    expect(url.pathname).toBe("/api/numbers/a%20b%2Fc");
    expect(() => client.buildUrl("/numbers/{id}")).toThrow("Missing path parameter: id");
  });

  test("sends JSON request bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "1" } }, 201));
    const client = new OrchidClient({ fetch });
    await client.call("createBillingGroup", { body: { name: "group" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "group" }));
  });

  test("returns undefined for empty success bodies", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("deletePhoneNumber", { pathParams: { id: "7" } })).resolves.toBeUndefined();
  });

  test("raw request() works without an operation table entry", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Extra": "1" } });
    await client.request("GET", "/custom/{id}", {
      pathParams: { id: 9 },
      query: { q: "x" },
      headers: { "X-Call": "2" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/custom/9");
    expect(url.searchParams.get("q")).toBe("x");
    expect(calls[0]?.headers.get("X-Extra")).toBe("1");
    expect(calls[0]?.headers.get("X-Call")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getUserBalance")).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getUserBalance").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getUserBalance")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("retries network failures up to maxRetries", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("socket hang up");
      }
      return json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getUserBalance")).resolves.toEqual({ ok: true });
    expect(attempts).toBe(3);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getUserBalance")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getUserBalance", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.call("getUserBalance")).rejects.toThrow("timeout");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/balance")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { X: "a\r\nB" } });
    await expect(injected.call("getUserBalance")).rejects.toThrow("Invalid CRLF sequence");
    const callInjected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      callInjected.call("getUserBalance", { headers: { Y: "a\nB" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call for a balance lookup", async () => {
    const { fetch } = mockFetch(() => json({ data: { balance: "5.00" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getUserBalance");
    if (!tool) {
      throw new Error("getUserBalance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { balance: "5.00" } }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const addressTool = server.tools.find((entry) => entry.operationId === "getAddress");
    if (!addressTool) {
      throw new Error("getAddress tool missing");
    }
    const invalid = await server.callTool(addressTool.name, {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(addressTool.name, { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("passes path and query parameters through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((entry) => entry.operationId === "getAddress");
    if (!tool) {
      throw new Error("getAddress tool missing");
    }
    const result = await server.callTool(tool.name, { id: "42" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/addresses/42");
  });

  test("forwards query arrays and bodies through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const list = server.tools.find((entry) => entry.operationId === "listAvailablePhoneNumbers");
    const create = server.tools.find((entry) => entry.operationId === "createBillingGroup");
    if (!list || !create) {
      throw new Error("expected tools missing");
    }
    await server.callTool(list.name, { "filter[features]": ["voice", "sms"], "filter[limit]": 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("filter[features]")).toEqual(["voice", "sms"]);
    expect(url.searchParams.get("filter[limit]")).toBe("5");
    await server.callTool(create.name, { body: { name: "b" } });
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe(JSON.stringify({ name: "b" }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
