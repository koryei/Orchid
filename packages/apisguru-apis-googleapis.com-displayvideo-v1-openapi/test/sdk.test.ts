import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { DisplayVideoClient, OrchidError, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        authorization: req.headers.get("authorization"),
        body: await req.text(),
      });
      if (url.pathname.includes("missing")) {
        return new Response(JSON.stringify({ error: { message: "boom" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.includes("throttled")) {
        const hits = recorded.filter((r) => r.path.includes("throttled")).length;
        if (hits === 1) {
          return new Response("rate limited", { status: 429, headers: { "retry-after": "0" } });
        }
      }
      const query = Object.fromEntries(url.searchParams);
      return Response.json({ ok: true, path: url.pathname, method: req.method, query });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const pathParamNames = (tool: (typeof MCP_TOOLS)[number]): string[] =>
  Object.keys(tool.inputSchema.shape).filter((key) => key !== "query" && key !== "body");

describe("SDK", () => {
  test("SDK_ENDPOINTS describes every operation with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("call() hits the mock server, encodes path parameters and sends the bearer token", async () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.pathParams.length > 0);
    expect(endpoint).toBeDefined();
    const parameter = endpoint?.pathParams[0] ?? "";
    const client = new DisplayVideoClient({ baseUrl, accessToken: "test-token" });
    const result = await client.call<{ path: string; query: Record<string, string> }>(
      endpoint?.operationId ?? "",
      { pathParams: { [parameter]: "abc/def" }, query: { pageSize: 25 } }
    );
    expect(result.status).toBe(200);
    expect(result.data.path).toContain(encodeURIComponent("abc/def"));
    expect(result.data.query.pageSize).toBe("25");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe(endpoint?.method);
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("call() serializes a JSON body for write operations", async () => {
    const write = SDK_ENDPOINTS.find((e) => e.method === "POST");
    expect(write).toBeDefined();
    const client = createClient({ baseUrl });
    await client.call(write?.operationId ?? "", {
      pathParams: Object.fromEntries((write?.pathParams ?? []).map((p) => [p, "1"])),
      body: { displayName: "campaign" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ displayName: "campaign" });
  });

  test("request() throws OrchidError carrying status and body", async () => {
    const client = createClient({ baseUrl });
    let caught: unknown;
    try {
      await client.request("GET", "/v1/missing/thing");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(OrchidError);
    expect((caught as OrchidError).status).toBe(404);
    expect((caught as OrchidError).body).toContain("boom");
  });

  test("request() retries a 429 response honouring Retry-After", async () => {
    const client = createClient({ baseUrl });
    const result = await client.request<{ ok: boolean }>("GET", "/v1/throttled/thing", { retries: 2 });
    expect(result.data.ok).toBe(true);
    expect(recorded.filter((r) => r.path.includes("throttled")).length).toBe(2);
  });

  test("call() rejects an unknown operationId", async () => {
    const client = createClient({ baseUrl });
    let caught: unknown;
    try {
      await client.call("does.not.exist");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("unknown operationId");
  });
});

describe("MCP", () => {
  test("every SDK endpoint has a matching tool with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const required = Object.fromEntries(pathParamNames(tool).map((key) => [key, "1"]));
      expect(tool.inputSchema.safeParse(required).success).toBe(true);
    }
  });

  test("tool schema rejects unknown keys and requires every path parameter", () => {
    const withParams = MCP_TOOLS.find((t) => pathParamNames(t).length > 0);
    expect(withParams).toBeDefined();
    const names = pathParamNames(withParams ?? MCP_TOOLS[0]!);
    const filled = Object.fromEntries(names.map((key) => [key, "42"]));
    expect(withParams?.inputSchema.safeParse(filled).success).toBe(true);
    expect(withParams?.inputSchema.safeParse({ ...filled, unexpectedKey: 1 }).success).toBe(false);
    const partial = { ...filled };
    delete partial[names[0] ?? ""];
    expect(withParams?.inputSchema.safeParse(partial).success).toBe(false);
  });

  test("tool handler performs the HTTP call against the mock server", async () => {
    const { tools } = createMcpServer({ baseUrl });
    const tool = tools.find((t) => t.method === "GET" && pathParamNames(t).length > 0);
    expect(tool).toBeDefined();
    const input: Record<string, unknown> = Object.fromEntries(
      pathParamNames(tool ?? tools[0]!).map((key) => [key, "123"])
    );
    const result = await tool?.handler(input);
    expect(result?.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.path).toContain("123");
  });
});
