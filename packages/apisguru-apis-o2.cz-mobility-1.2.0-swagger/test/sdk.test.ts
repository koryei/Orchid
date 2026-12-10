import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RequestOptions,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /info",
      "GET /transit/{from}/{to}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getInfo decodes the info payload and calls /info", async () => {
    const payload = {
      appName: "Mobility API Frontend",
      appVendor: "O2 Czech Republic a.s.",
      appVersion: "1.0-M6-SNAPSHOT",
      backendAppName: "Mobility API Backend",
      backendAppVendor: "O2 Czech Republic a.s.",
      backendAppVersion: "1.0-M6-SNAPSHOT",
      backendDataFrom: "2017-07-31",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const info = await client.getInfo();
    expect(info).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://developer.o2.cz/mobility/sandbox/api/info");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("transit expands path params and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: "62984" }));
    const client = createClient({ fetch });
    const result = await client.transit({
      from: "127752",
      to: "127761",
      uniques: "0",
      fromType: "1",
      toType: "2",
    });
    expect(result).toEqual({ count: "62984" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/mobility/sandbox/api/transit/127752/127761");
    expect(url.searchParams.get("uniques")).toBe("0");
    expect(url.searchParams.get("fromType")).toBe("1");
    expect(url.searchParams.get("toType")).toBe("2");
  });

  test("transit omits undefined optional params and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: "1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.transit({ from: "1", to: "2", uniques: "1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/transit/1/2");
    expect(url.searchParams.has("fromType")).toBe(false);
    expect(url.searchParams.has("toType")).toBe(false);
    expect(url.searchParams.get("uniques")).toBe("1");
  });

  test("transit rejects path traversal attempts in path params", async () => {
    const { fetch } = mockFetch(() => json({ count: "1" }));
    const client = new OrchidClient({ fetch });
    await expect(client.transit({ from: "../secret", to: "2", uniques: "0" })).rejects.toThrow(
      "Invalid path segment"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ count: "42" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.transit({ from: "1", to: "2", uniques: "0" })).resolves.toEqual({
      count: "42",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing uniques" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.transit({ from: "1", to: "2", uniques: "0" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const options: RequestOptions = { signal: controller.signal };
    await expect(client.getInfo(options)).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /info", "GET /transit/{from}/{to}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ appName: "Mobility API Frontend" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_info");
    if (!tool) {
      throw new Error("get_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"appName":"Mobility API Frontend"}');
  });

  test("transit handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transit", { from: "1", to: "2" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("transit", { from: "1", to: "2", uniques: "0" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
