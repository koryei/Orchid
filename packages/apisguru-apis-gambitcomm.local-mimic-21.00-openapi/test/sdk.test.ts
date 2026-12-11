import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpTools } from "../src/index";

interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const hits: Hit[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      hits.push({ method: request.method, path: url.pathname, query: url.search, body });

      if (url.pathname === "/mimic/get/version") {
        return Response.json("21.00");
      }
      if (url.pathname === "/mimic/get/active_list") {
        return Response.json([1, 2]);
      }
      if (url.pathname === "/mimic/agent/1/get/host") {
        return Response.json("10.0.0.1");
      }
      if (url.pathname === "/mimic/agent/1/set/port/161") {
        return Response.json("161");
      }
      if (url.pathname === "/mimic/agent/1/set/mibs") {
        return Response.json("ok");
      }
      if (url.pathname === "/mimic/retry") {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.pathname === "/mimic/broken") {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("missing", { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, timeoutMs: 2000 });
}

describe("SDK endpoint manifest", () => {
  test("covers every operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(300);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "get_version")).toBe(true);
  });
});

describe("SDK requests against a mock HTTP server", () => {
  test("GET by operation id returns the parsed JSON body", async () => {
    hits.length = 0;
    const value = await client().call("get_version");
    expect(value).toBe("21.00");
    expect(hits[0]?.method).toBe("GET");
    expect(hits[0]?.path).toBe("/mimic/get/version");
  });

  test("path parameters are substituted and encoded", async () => {
    hits.length = 0;
    const host = await client().call("get_host", { agentNum: 1 });
    expect(host).toBe("10.0.0.1");
    expect(hits[0]?.path).toBe("/mimic/agent/1/get/host");
  });

  test("extra parameters become query-string values", async () => {
    hits.length = 0;
    const clientInstance = client();
    const url = clientInstance.buildUrl("/mimic/get/active_list", { limit: 5, flag: true });
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("flag")).toBe("true");
    await clientInstance.call("get_active_list");
    expect(hits[0]?.path).toBe("/mimic/get/active_list");
  });

  test("PUT with a JSON body sends the payload", async () => {
    hits.length = 0;
    const triplets = [{ mib: "IF-MIB", device: "router", scenario: 1 }];
    const result = await client().call("set_mibs", { agentNum: 1 }, triplets);
    expect(result).toBe("ok");
    expect(hits[0]?.method).toBe("PUT");
    expect(hits[0]?.path).toBe("/mimic/agent/1/set/mibs");
    expect(JSON.parse(hits[0]?.body ?? "null")).toEqual(triplets);
  });

  test("non-2xx responses raise ApiError after retries", async () => {
    const failing = new OrchidClient({ baseUrl, maxRetries: 0, baseDelayMs: 1 });
    await expect(failing.request("GET", "/mimic/retry")).rejects.toBeInstanceOf(ApiError);
  });

  test("malformed JSON on a 2xx response raises ApiError", async () => {
    const failing = new OrchidClient({ baseUrl, maxRetries: 0, baseDelayMs: 1 });
    await expect(failing.request("GET", "/mimic/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("missing path parameters are rejected before any request", async () => {
    await expect(client().call("get_host", {})).rejects.toThrow(/Missing required path parameter/);
  });

  test("unknown operation ids are rejected", async () => {
    await expect(client().call("does_not_exist")).rejects.toThrow(/Unknown operation/);
  });
});

describe("MCP tools", () => {
  test("every SDK endpoint has a matching MCP tool with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path parameters become required schema fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "get_host");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ agentNum: 1 }).success).toBe(true);
  });

  test("handler executes the underlying SDK call", async () => {
    hits.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "set_port");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ agentNum: 1, port: 161, body: "161" });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe("161");
    expect(hits[0]?.path).toBe("/mimic/agent/1/set/port/161");
  });

  test("handler reports validation errors instead of throwing", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "get_host");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
  });
});
