import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  ELEVATE_ACCESS_PATH,
  ElevateAccessClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /providers/Microsoft.Authorization/elevateAccess",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("GlobalAdministrator_ElevateAccess");
  });
});

describe("ElevateAccessClient", () => {
  test("elevateAccess posts to the ARM path with the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new ElevateAccessClient({ fetch });
    const result = await client.elevateAccess();
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ELEVATE_ACCESS_PATH);
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("elevateAccess forwards the bearer token from the async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    let refreshes = 0;
    const client = createClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        return "token-value";
      },
    });
    await client.elevateAccess({ apiVersion: "2019-01-01" });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("accepts a static access token and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new ElevateAccessClient({ fetch, baseUrl: "https://example.test/arm/", accessToken: "Bearer abc" });
    await client.elevateAccess();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/arm/providers/Microsoft.Authorization/elevateAccess");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({}, 200)
    );
    const client = new ElevateAccessClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.elevateAccess();
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ElevateAccessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.elevateAccess().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new ElevateAccessClient({ fetch, maxRetries: 3 });
    await expect(client.elevateAccess()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ElevateAccessClient({ fetch, maxRetries: 0 });
    await expect(client.elevateAccess()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ElevateAccessClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.elevateAccess({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new ElevateAccessClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ELEVATE_ACCESS_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /providers/Microsoft.Authorization/elevateAccess",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("elevate access handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const tools = createMcpTools(new ElevateAccessClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "global_administrator_elevate_access");
    if (!tool) {
      throw new Error("global_administrator_elevate_access tool missing");
    }
    const result = await tool.handler({ apiVersion: "2015-07-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ status: 200, data: {} }));
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ElevateAccessClient({ fetch }));
    const invalid = await server.callTool("global_administrator_elevate_access", { apiVersion: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("global_administrator_elevate_access", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ElevateAccessClient({ fetch: mockFetch(() => json({}, 200)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
