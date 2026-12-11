import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, expandPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({ method: request.method, path: url.pathname, search: url.search, body });

      if (url.searchParams.get("$select") === "retry") {
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      if (url.searchParams.get("$select") === "broken") {
        return new Response("{not json", { status: 200 });
      }
      if (url.searchParams.get("$select") === "missing") {
        return json({ code: "PoolNotFound", message: "pool missing" }, 404);
      }
      if (url.pathname.startsWith("/pools/") && request.method === "DELETE") {
        return new Response("", { status: 202 });
      }
      return json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(): OrchidClient {
  return createClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK table", () => {
  test("covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(75);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(75);
  });

  test("expands path templates and rejects unsafe values", () => {
    expect(expandPath("/pools/{poolId}", { poolId: "my pool" })).toBe("/pools/my%20pool");
    expect(() => expandPath("/pools/{poolId}", {})).toThrow();
    expect(() => expandPath("/pools/{poolId}", { poolId: "a\r\nb" })).toThrow();
  });
});

describe("HTTP behaviour", () => {
  test("GET sends api-version and returns the parsed body", async () => {
    recorded.length = 0;
    const result = await newClient().call<{ ok: boolean; method: string }>("Pool_List");
    expect(result.ok).toBe(true);
    expect(result.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/pools");
    expect(recorded[0]?.search).toContain("api-version=2017-09-01.6.0");
  });

  test("path parameters are substituted and query values forwarded", async () => {
    recorded.length = 0;
    await newClient().call("Pool_Get", {
      path: { poolId: "pool-1" },
      query: { $select: "id,state", timeout: 30 },
    });
    expect(recorded[0]?.path).toBe("/pools/pool-1");
    expect(recorded[0]?.search).toContain("timeout=30");
    expect(recorded[0]?.search).toContain("%24select=id%2Cstate");
  });

  test("POST serializes the body as JSON", async () => {
    recorded.length = 0;
    await newClient().call("Job_Add", { body: { id: "job-1", poolInfo: { poolId: "pool-1" } } });
    expect(recorded[0]?.method).toBe("POST");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      id: "job-1",
      poolInfo: { poolId: "pool-1" },
    });
  });

  test("DELETE tolerates an empty 202 response", async () => {
    const result = await newClient().call("Pool_Delete", { path: { poolId: "pool-1" } });
    expect(result).toBeUndefined();
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const error = await newClient()
      .call("Pool_List", { query: { $select: "missing" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("retryable status is retried before failing", async () => {
    const error = await newClient()
      .call("Pool_List", { query: { $select: "retry" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
  });

  test("returns raw text for a malformed JSON body", async () => {
    expect(await newClient().call("Pool_List", { query: { $select: "broken" } })).toBe("{not json");
  });

  test("unknown operations are rejected", async () => {
    expect(await newClient().call("Nope_Nope").catch((err: unknown) => err)).toBeInstanceOf(Error);
  });
});

describe("MCP tools", () => {
  test("one tool per endpoint, each with a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(75);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema requires path parameters and rejects unknown keys", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "Pool_Get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ poolId: "p1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ poolId: "p1", bogus: 1 }).success).toBe(false);
  });

  test("handler executes the request through the SDK", async () => {
    recorded.length = 0;
    const tools = createMcpTools(newClient());
    const tool = tools.find((t) => t.operationId === "ComputeNode_Get");
    const result = await tool?.handler({ poolId: "pool-1", nodeId: "node-1" });
    expect(result?.isError).toBeUndefined();
    expect(recorded[0]?.path).toBe("/pools/pool-1/nodes/node-1");
  });

  test("handler reports validation errors without calling the API", async () => {
    recorded.length = 0;
    const tool = MCP_TOOLS.find((t) => t.operationId === "Pool_Get");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
    expect(recorded.length).toBe(0);
  });

  test("server dispatches by tool name and reports unknown tools", async () => {
    const mcp = createMcpServer(newClient());
    const listed = mcp.listTools();
    expect(listed.length).toBe(75);
    const first = listed[0];
    expect(first).toBeDefined();
    const ok = await mcp.callTool(first?.name ?? "", {});
    expect(Array.isArray(ok.content)).toBe(true);
    const missing = await mcp.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });
});
