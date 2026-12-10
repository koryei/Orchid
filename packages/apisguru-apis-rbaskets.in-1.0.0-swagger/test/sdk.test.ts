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

function noContent(): Response {
  return new Response(null, { status: 204 });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /api/baskets");
    expect(keys).toContain("PUT /api/baskets/{name}/responses/{method}");
    expect(keys).toContain("DELETE /baskets/{name}/requests");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBaskets sends the master token and paging query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ names: ["basket22", "mybasket"], has_more: true, count: 2 })
    );
    const client = new OrchidClient({ fetch, masterToken: "master" });
    const page = await client.listBaskets({ max: 5, skip: 1, q: "basket" });
    expect(page?.names).toEqual(["basket22", "mybasket"]);
    expect(page?.has_more).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://rbaskets.in");
    expect(url.pathname).toBe("/api/baskets");
    expect(url.searchParams.get("max")).toBe("5");
    expect(url.searchParams.get("skip")).toBe("1");
    expect(url.searchParams.get("q")).toBe("basket");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("master");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBasket posts a JSON configuration and decodes the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "secret-token" }, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const created = await client.createBasket("demo", { capacity: 250, forward_url: "https://upstream.test" });
    expect(created?.token).toBe("secret-token");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/root/api/baskets/demo");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      capacity: 250,
      forward_url: "https://upstream.test",
    });
  });

  test("getBasket and updateBasket target the encoded basket name", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ capacity: 10, proxy_response: false }) : noContent()
    );
    const client = new OrchidClient({ fetch, basketToken: "basket-key" });
    const config = await client.getBasket("my basket");
    expect(config?.capacity).toBe(10);
    await client.updateBasket("my basket", { capacity: 20 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/baskets/my%20basket");
    expect(calls[0]?.headers.get("Authorization")).toBe("basket-key");
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ capacity: 20 });
  });

  test("listRequests forwards the filter field and returns collected requests", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        requests: [{ method: "POST", path: "/basket1/data", headers: { Accept: ["application/json"] } }],
        has_more: false,
        count: 1,
        total_count: 9,
      })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listRequests("b1", { max: 3, in: "headers" });
    expect(page?.requests[0]?.method).toBe("POST");
    expect(page?.total_count).toBe(9);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/baskets/b1/requests");
    expect(url.searchParams.get("in")).toBe("headers");
    expect(url.searchParams.get("max")).toBe("3");
  });

  test("clearRequests and deleteBasket resolve undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    await client.clearRequests("b1");
    await client.deleteBasket("b1");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("updateResponse serializes the configured response document", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    await client.updateResponse("b1", "POST", { status: 201, body: "ok", is_template: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/baskets/b1/responses/POST");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: 201, body: "ok", is_template: false });
  });

  test("getResponse and getStats decode JSON payloads", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ status: 200, headers: { "X-Test": ["1"] } })
        : json({ baskets_count: 28, requests_total_count: 21847 })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.getResponse("b1", "GET");
    expect(response?.status).toBe(200);
    const stats = await client.getStats({ max: 5 });
    expect(stats?.baskets_count).toBe(28);
  });

  test("getVersion needs no credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "request-baskets", version: "v1.0.0" }));
    const client = new OrchidClient({ fetch });
    const version = await client.getVersion();
    expect(version?.version).toBe("v1.0.0");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("legacy paths mirror the /api endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ names: [], has_more: false }));
    const client = new OrchidClient({ fetch, masterToken: "m" });
    await client.listBasketsLegacy({ q: "x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/baskets");
    expect(url.searchParams.get("q")).toBe("x");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ names: [], has_more: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBaskets()).resolves.toEqual({ names: [], has_more: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVersion().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBasket("b1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVersion()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVersion({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and unsafe path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/version")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => safe.buildUrl("/api/baskets/{name}", { name: ".." })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/api/baskets/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_version handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ version: "v1.0.0" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_version");
    if (!tool) {
      throw new Error("get_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"version\":\"v1.0.0\"}");
  });

  test("create_basket handler passes the configuration through", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "tk" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_basket", { name: "demo", config: { capacity: 5 } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ capacity: 5 });
  });

  test("update_response validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "no basket" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_response", { name: "b1", method: "GET", response: { status: 9 } });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("update_response", {
      name: "b1",
      method: "GET",
      response: { status: 200 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
