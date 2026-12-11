import { afterEach, describe, expect, test } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS, createMcpTools, findMcpTool, fillPath } from "../src/index";
import { OrchidClient } from "../src/client";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
  readonly authorization: string | null;
}

interface MockServer {
  readonly url: string;
  readonly requests: Recorded[];
  stop: () => void;
  setStatus: (status: number, headers?: Record<string, string>) => void;
}

const servers: MockServer[] = [];

function startServer(): MockServer {
  const requests: Recorded[] = [];
  let status = 200;
  let extraHeaders: Record<string, string> = {};
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("Authorization"),
      });
      if (status !== 200) {
        return new Response(JSON.stringify({ code: status, message: "mock failure" }), {
          status,
          headers: { "Content-Type": "application/json", ...extraHeaders },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  const mock: MockServer = {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
    setStatus: (next: number, headers: Record<string, string> = {}) => {
      status = next;
      extraHeaders = headers;
    },
  };
  servers.push(mock);
  return mock;
}

afterEach(() => {
  while (servers.length > 0) servers.pop()?.stop();
});

function clientFor(mock: MockServer): OrchidClient {
  return new OrchidClient({ baseUrl: mock.url, token: "test-token", baseDelayMs: 1, maxRetries: 1 });
}

describe("SDK", () => {
  test("declares 100% of the spec operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(80);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(80);
  });

  test("calls a path-templated GET endpoint with query parameters", async () => {
    const mock = startServer();
    const result = await clientFor(mock).call("findTweetById", {
      path: { id: "1346889436626259968" },
      query: { "tweet.fields": ["author_id", "text"], max_results: 10 },
    });
    expect(result).toEqual({ ok: true, path: "/2/tweets/1346889436626259968", method: "GET" });
    const recorded = mock.requests[0];
    expect(recorded?.path).toBe("/2/tweets/1346889436626259968");
    expect(recorded?.query).toContain("tweet.fields=author_id%2Ctext");
    expect(recorded?.query).toContain("max_results=10");
    expect(recorded?.authorization).toBe("Bearer test-token");
  });

  test("sends a JSON body for a POST endpoint", async () => {
    const mock = startServer();
    await clientFor(mock).call("createTweet", { body: { text: "hello orchid" } });
    const recorded = mock.requests[0];
    expect(recorded?.method).toBe("POST");
    expect(recorded?.path).toBe("/2/tweets");
    expect(JSON.parse(recorded?.body ?? "{}")).toEqual({ text: "hello orchid" });
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = startServer();
    mock.setStatus(429, { "Retry-After": "0" });
    const client = clientFor(mock);
    const settled = await client.call("findMyUser").then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error })
    );
    expect(settled.ok).toBe(false);
    mock.setStatus(200);
    const second = await client.call("findMyUser");
    expect(second).toEqual({ ok: true, path: "/2/users/me", method: "GET" });
    expect(mock.requests.length).toBeGreaterThanOrEqual(3);
  });

  test("throws ApiError with the response body for a non-retryable status", async () => {
    const mock = startServer();
    mock.setStatus(404);
    const error = await clientFor(mock)
      .call("findUserById", { path: { id: "2244994945" } })
      .then(
        () => null,
        (caught: unknown) => caught
      );
    expect(error).toBeInstanceOf(Error);
    expect((error as { status?: number }).status).toBe(404);
    expect((error as { body?: unknown }).body).toEqual({ code: 404, message: "mock failure" });
  });

  test("encodes path values and rejects missing parameters and CRLF headers", async () => {
    const mock = startServer();
    const client = clientFor(mock);
    expect(() => fillPath("/2/users/{id}", {})).toThrow("Missing path parameter: id");
    await client.call("findUserById", { path: { id: "../../admin?x=1" } });
    expect(mock.requests[0]?.path).toBe("/2/users/..%2F..%2Fadmin%3Fx%3D1");
    const url = client.buildUrl("/2/users/me", { "user.fields": ["id"] });
    expect(url.origin).toBe(mock.url);
    expect(url.search).toBe("?user.fields=id");
    await expect(
      client.call("findMyUser", { headers: { "X-Test": "a\r\nInjected: b" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP", () => {
  test("exposes one tool with a strict Zod schema per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(80);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = findMcpTool("findTweetById");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/2/tweets/{id}");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "1", unknown_field: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "1" }).success).toBe(true);
  });

  test("handler dispatches to the SDK client", async () => {
    const mock = startServer();
    const tools = createMcpTools(clientFor(mock));
    const tool = tools.find((item) => item.name === "usersIdFollowers");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ id: "2244994945", query: { max_results: 5 } });
    expect(result).toEqual({ ok: true, path: "/2/users/2244994945/followers", method: "GET" });
    expect(mock.requests[0]?.query).toBe("?max_results=5");
  });
});
