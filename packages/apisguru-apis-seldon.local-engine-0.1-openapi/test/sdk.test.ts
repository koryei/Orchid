import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SeldonClient, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const PREDICTION = {
  data: { names: ["feature1"], tensor: { shape: [1, 1], values: [1] } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /seldon/{namespace}/{deployment}/api/v1.0/feedback",
      "POST /seldon/{namespace}/{deployment}/api/v1.0/predictions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("SeldonClient", () => {
  test("predict posts a JSON SeldonMessage to the templated path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { tensor: { shape: [1], values: [0.9] } } })
    );
    const client = new SeldonClient({ fetch, token: "secret-token" });
    const reply = await client.predict("default", "mock-classifier", PREDICTION);
    expect(reply.data?.tensor?.values).toEqual([0.9]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "http://seldon.local/seldon/default/mock-classifier/api/v1.0/predictions"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.body).toBe(JSON.stringify(PREDICTION));
  });

  test("feedback posts the Feedback envelope and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: { status: "SUCCESS" } }));
    const client = createClient({ fetch, baseUrl: "https://localhost:8002/" });
    const result = await client.feedback("seldon", "iris", {
      request: PREDICTION,
      reward: 1.5,
      truth: { strData: "setosa" },
    });
    expect(result.status?.status).toBe("SUCCESS");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://localhost:8002");
    expect(url.pathname).toBe("/seldon/seldon/iris/api/v1.0/feedback");
    expect(JSON.parse(calls[0]?.body ?? "{}").reward).toBe(1.5);
  });

  test("predict supports raw string payloads and content-type overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ strData: "echo" }));
    const client = new SeldonClient({ fetch });
    const reply = await client.predict("default", "text-model", "hello world");
    expect(reply.strData).toBe("echo");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe("hello world");

    await client.predict("default", "text-model", "hello again", { contentType: "application/octet-stream" });
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("predict supports binary payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ binData: "AAEC" }));
    const client = new SeldonClient({ fetch });
    await client.predict("default", "binary-model", new Uint8Array([0, 1, 2]));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ strData: "ok" })
    );
    const client = new SeldonClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.predict("default", "d", PREDICTION)).resolves.toEqual({ strData: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SeldonClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.predict("default", "d", PREDICTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new SeldonClient({ fetch, maxRetries: 3 });
    await expect(client.predict("default", "d", PREDICTION)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SeldonClient({ fetch, maxRetries: 0 });
    await expect(client.predict("default", "d", PREDICTION)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SeldonClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.predict("default", "d", PREDICTION, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks traversal, cross-origin and unsupported protocol URLs", () => {
    const client = new SeldonClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/seldon/a/b/api/v1.0/predictions")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new SeldonClient();
    expect(() => httpClient.buildUrl("//evil.test/steal")).toThrow("traversal");
    expect(() => httpClient.buildUrl("/seldon/../secret")).toThrow("traversal");
    expect(() => httpClient.buildUrl("/seldon\\..\\secret")).toThrow("traversal");
    expect(() => httpClient.predict("..", "d", PREDICTION)).toThrow("traversal");
    expect(() => httpClient.predict("default", "a/b", PREDICTION)).toThrow("Invalid character");
    expect(() => httpClient.buildUrl("/seldon/default/d/api/v1.0/predictions", { a: 1 })).not.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new SeldonClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.predict("default", "d", PREDICTION)).rejects.toThrow("control character");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /seldon/{namespace}/{deployment}/api/v1.0/predictions",
      "POST /seldon/{namespace}/{deployment}/api/v1.0/feedback",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("predict tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { tensor: { values: [1] } } }));
    const tools = createMcpTools(new SeldonClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "predict");
    if (!tool) {
      throw new Error("predict tool missing");
    }
    const result = await tool.handler({
      namespace: "default",
      deployment: "mock",
      body: PREDICTION,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data.tensor.values).toEqual([1]);
    expect(calls[0]?.url).toBe("http://seldon.local/seldon/default/mock/api/v1.0/predictions");
  });

  test("send_feedback handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new SeldonClient({ fetch }));
    const invalid = await server.callTool("send_feedback", { namespace: "default" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("send_feedback", {
      namespace: "default",
      deployment: "mock",
      body: { reward: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
