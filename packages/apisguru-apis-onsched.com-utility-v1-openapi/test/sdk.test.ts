import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ThreadPoolInfo,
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

const THREAD_INFO: ThreadPoolInfo = {
  availableCompletionThreads: 3,
  availableWorkerThreads: 12,
  maxCompletionThreads: 8,
  maxWorkerThreads: 16,
  minCompletionThreads: 1,
  minWorkerThreads: 4,
  occupiedCompletionThreads: 5,
  occupiedWorkerThreads: 4,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /utility/v1/health/heartbeat",
      "GET /utility/v1/health/threadinfo",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getHealthHeartbeat hits the documented path and returns the payload", async () => {
    const { fetch, calls } = mockFetch(() => json("Ok"));
    const client = new OrchidClient({ fetch });
    const heartbeat = await client.getHealthHeartbeat();
    expect(heartbeat).toBe("Ok");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://sandbox-api.onsched.com/utility/v1/health/heartbeat");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getThreadInfo decodes the thread pool snapshot", async () => {
    const { fetch, calls } = mockFetch(() => json(THREAD_INFO));
    const client = createClient({ fetch });
    const info = await client.getThreadInfo();
    expect(info).toEqual(THREAD_INFO);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/utility/v1/health/threadinfo");
  });

  test("honours a custom baseUrl and keeps the origin pinned", async () => {
    const { fetch, calls } = mockFetch(() => json(THREAD_INFO));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getThreadInfo();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/utility/v1/health/threadinfo");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json("Ok")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHealthHeartbeat()).resolves.toBe("Ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getThreadInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getThreadInfo()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed thread info payloads", async () => {
    const { fetch } = mockFetch(() => json([1, 2, 3]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getThreadInfo()).rejects.toThrow("Malformed thread pool payload");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getThreadInfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/utility/v1/health/heartbeat")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json("Ok"));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getHealthHeartbeat()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("fetches and reuses an OAuth2 bearer token", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/connect/token"
        ? json({ access_token: "tok-1", expires_in: 3600, token_type: "Bearer" })
        : json(THREAD_INFO)
    );
    const client = new OrchidClient({ fetch, oauth2: { clientId: "id", clientSecret: "secret" } });
    await client.getThreadInfo();
    await client.getThreadInfo();
    expect(calls.filter((call) => call.url.endsWith("/connect/token"))).toHaveLength(1);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer tok-1");
  });

  test("shares one in-flight token refresh between concurrent callers", async () => {
    let tokenCalls = 0;
    const fetchImpl: FetchLike = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/connect/token") {
        tokenCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return json({ access_token: "tok-race", expires_in: 3600 });
      }
      return json(THREAD_INFO);
    };
    const client = new OrchidClient({ fetch: fetchImpl, oauth2: { clientId: "id", clientSecret: "s" } });
    await Promise.all([client.getThreadInfo(), client.getThreadInfo(), client.getThreadInfo()]);
    expect(tokenCalls).toBe(1);
  });

  test("refreshes the token once after a 401", async () => {
    let tokenCalls = 0;
    let apiCalls = 0;
    const fetchImpl: FetchLike = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/connect/token") {
        tokenCalls += 1;
        return json({ access_token: `tok-${tokenCalls}`, expires_in: 3600 });
      }
      apiCalls += 1;
      return apiCalls === 1 ? json({ message: "expired" }, 401) : json(THREAD_INFO);
    };
    const client = new OrchidClient({ fetch: fetchImpl, oauth2: { clientId: "id", clientSecret: "s" } });
    const info = await client.getThreadInfo();
    expect(info.occupiedWorkerThreads).toBe(4);
    expect(tokenCalls).toBe(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /utility/v1/health/heartbeat", "GET /utility/v1/health/threadinfo"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_health_heartbeat handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json("Ok"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_health_heartbeat");
    if (!tool) {
      throw new Error("get_health_heartbeat tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Ok");
  });

  test("get_health_thread_info handler serialises the snapshot", async () => {
    const { fetch } = mockFetch(() => json(THREAD_INFO));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_health_thread_info", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(THREAD_INFO);
  });

  test("thread info handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_health_thread_info", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("rejects unexpected tool input and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json("Ok")).fetch }));
    const invalid = await server.callTool("get_health_heartbeat", { extra: 1 });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
