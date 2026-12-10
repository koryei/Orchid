import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1/cloud-plugin",
      "GET /api/v1/llm-api",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getWolframAlphaResults sends the required input query param", async () => {
    const { fetch, calls } = mockFetch(() => text("2 x"));
    const client = new OrchidClient({ fetch });
    const result = await client.getWolframAlphaResults({ input: "integrate x" });
    expect(result).toBe("2 x");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.wolframalpha.com");
    expect(url.pathname).toBe("/api/v1/llm-api");
    expect(url.searchParams.get("input")).toBe("integrate x");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getWolframCloudResults forwards the client appid", async () => {
    const { fetch, calls } = mockFetch(() => text("Plot[...]"));
    const client = createClient({ fetch, appid: "client-app" });
    await client.getWolframCloudResults({ input: "Plot[x,{x,0,1}]" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/cloud-plugin");
    expect(url.searchParams.get("input")).toBe("Plot[x,{x,0,1}]");
    expect(url.searchParams.get("appid")).toBe("client-app");
  });

  test("per-call appid overrides the client appid", async () => {
    const { fetch, calls } = mockFetch(() => text("ok"));
    const client = new OrchidClient({ fetch, appid: "client-app", baseUrl: "https://example.test/" });
    await client.getWolframAlphaResults({ input: "1+1", appid: "call-app" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/llm-api");
    expect(url.searchParams.get("appid")).toBe("call-app");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? text("slow down", 429, { "Retry-After": "0" }) : text("answer")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWolframAlphaResults({ input: "x" })).resolves.toBe("answer");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => text("unavailable", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWolframCloudResults({ input: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("unavailable");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => text("Unauthorized", 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWolframAlphaResults({ input: "x" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWolframAlphaResults({ input: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWolframAlphaResults({ input: "x" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/llm-api")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /api/v1/cloud-plugin", "GET /api/v1/llm-api"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("get_wolfram_alpha_results handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => text("42"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_wolfram_alpha_results");
    if (!tool) {
      throw new Error("get_wolfram_alpha_results tool missing");
    }
    const result = await tool.handler({ input: "6*7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("42");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("input")).toBe("6*7");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => text("Unauthorized", 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_wolfram_cloud_results", { input: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_wolfram_cloud_results", { input: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => text("")).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
