import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StackExchangeClient,
  createClient,
  endpointPathParams,
  resolvePath,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, buildInputSchema } from "../src/mcp";

interface Seen {
  path: string;
  query: URLSearchParams;
  method: string;
  accept: string | null;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const wrapper = (items: unknown[], extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  items,
  has_more: false,
  quota_max: 300,
  quota_remaining: 299,
  ...extra,
});

/** Fill every path placeholder with a benign value. */
function samplePath(path: string): Record<string, string> {
  const bag: Record<string, string> = {};
  for (const name of path.matchAll(/\{([^}]+)\}/g)) {
    if (name[1] !== undefined) bag[name[1]] = "1";
  }
  return bag;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      seen.push({
        path: url.pathname,
        query: url.searchParams,
        method: request.method,
        accept: request.headers.get("accept"),
      });
      if (url.pathname.endsWith("/boom")) {
        return new Response(JSON.stringify({ error_id: 502, error_message: "throttle violation" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/2.0/answers") {
        return new Response(JSON.stringify(wrapper([{ answer_id: 1 }, { answer_id: 2 }])), {
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(wrapper([{ path: url.pathname, id: url.searchParams.get("id") }])), {
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/2.0`;
});

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  seen.length = 0;
}

describe("SDK endpoint manifest", () => {
  test("every row is a unique METHOD path pair with an operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(124);
    expect(SDK_ENDPOINTS.every((entry) => entry.method.length > 0 && entry.operationId.length > 0)).toBe(true);
  });

  test("contains representative read and write operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /answers")).toBe(true);
    expect(keys.has("GET /questions/{ids}")).toBe(true);
    expect(keys.has("POST /comments/{id}/edit")).toBe(true);
    expect(keys.has("GET /access-tokens/{accessTokens}/invalidate")).toBe(true);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "POST").length).toBeGreaterThan(0);
  });
});

describe("StackExchangeClient against a local mock server", () => {
  test("call() hits the documented path and forwards query parameters", async () => {
    reset();
    const client = new StackExchangeClient({ baseUrl });
    const result = await client.call<{ items: unknown[] }>("getAnswers", {
      query: { site: "stackoverflow", page: 2, pagesize: 10 },
    });
    expect(result.items).toHaveLength(2);
    expect(seen[0]?.path).toBe("/2.0/answers");
    expect(seen[0]?.method).toBe("GET");
    expect(seen[0]?.query.get("site")).toBe("stackoverflow");
    expect(seen[0]?.query.get("page")).toBe("2");
    expect(seen[0]?.accept).toBe("application/json");
  });

  test("path parameters are interpolated and percent-encoded", async () => {
    reset();
    const client = createClient({ baseUrl });
    const result = await client.call<{ items: { path: string; id: string | null }[] }>("getQuestionsIds", {
      path: { ids: "1;2;3" },
      query: { site: "stackoverflow", id: "42" },
    });
    expect(seen[0]?.path).toBe("/2.0/questions/1%3B2%3B3");
    expect(result.items[0]?.path).toBe("/2.0/questions/1%3B2%3B3");
    expect(result.items[0]?.id).toBe("42");
  });

  test("POST operations keep their method", async () => {
    reset();
    const client = new StackExchangeClient({ baseUrl });
    const post = SDK_ENDPOINTS.find((entry) => entry.method === "POST");
    expect(post).toBeDefined();
    if (!post) return;
    await client.call(post.operationId, {
      path: samplePath(post.path),
      query: { site: "stackoverflow" },
    });
    expect(seen[0]?.method).toBe("POST");
    expect(seen[0]?.path.startsWith("/2.0/")).toBe(true);
  });

  test("retries retryable status codes and then surfaces ApiError", async () => {
    reset();
    const client = new StackExchangeClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.request("GET", "/boom").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(seen.filter((entry) => entry.path === "/2.0/boom")).toHaveLength(2);
  });

  test("unknown operations and unsafe path values are rejected before any request", async () => {
    reset();
    const client = new StackExchangeClient({ baseUrl });
    await expect(client.call("doesNotExist")).rejects.toThrow("Unknown operation");
    await expect(client.call("getQuestionsIds", { path: { ids: "../secret" } })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => resolvePath("/questions/{ids}")).toThrow("Missing required path parameter");
    expect(() => new StackExchangeClient({ baseUrl: "ftp://example.test" }).buildUrl("/answers")).toThrow(
      "Unsupported protocol"
    );
    expect(seen).toHaveLength(0);
  });
});

describe("MCP tool catalogue", () => {
  test("one tool per SDK endpoint with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schemas are generated from the path parameters and stay strict", () => {
    const withParams = SDK_ENDPOINTS.find((entry) => entry.path === "/questions/{ids}");
    expect(withParams).toBeDefined();
    if (!withParams) return;
    expect(endpointPathParams(withParams)).toEqual(["ids"]);
    const schema = buildInputSchema(withParams);
    expect(schema.safeParse({ path: { ids: "1" }, query: { site: "stackoverflow" } }).success).toBe(true);
    expect(schema.safeParse({ path: {} }).success).toBe(false);
    expect(schema.safeParse({ path: { ids: "1" }, extra: true }).success).toBe(false);
    const noParams = SDK_ENDPOINTS.find((entry) => endpointPathParams(entry).length === 0);
    expect(noParams).toBeDefined();
    if (!noParams) return;
    expect(buildInputSchema(noParams).safeParse({}).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    reset();
    const tools = createMcpTools(new StackExchangeClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "getAnswers");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ query: { site: "stackoverflow" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("answer_id");
    expect(seen[0]?.path).toBe("/2.0/answers");
  });

  test("server.callTool validates input and reports failures as tool errors", async () => {
    reset();
    const mcp = createMcpServer(new StackExchangeClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("getQuestionsIds", { path: {} });
    expect(invalid.isError).toBe(true);
    expect(seen).toHaveLength(0);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    const ok = await mcp.callTool("getQuestionsIds", {
      path: { ids: "1" },
      query: { site: "stackoverflow" },
    });
    expect(ok.isError).toBeUndefined();
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(mcp.name).toBe("apisguru-apis-stackexchange.com-2.0-openapi");
  });

  test("HTTP failures inside a handler come back as isError results", async () => {
    reset();
    const mcp = createMcpServer(new StackExchangeClient({ baseUrl, maxRetries: 0 }));
    const failing = await mcp.callTool("boomProbe", {});
    expect(failing.isError).toBe(true);
    const tool = mcp.tools.find((entry) => entry.path === "/answers");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({ query: { site: "stackoverflow" } });
    expect(result.isError).toBeUndefined();
    expect(seen.length).toBeGreaterThan(0);
  });
});
