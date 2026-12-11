import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  ENDPOINT_BY_ID,
  createMcpServer,
  createMcpTools,
  operationPathParams,
  renderPath,
  type McpTool,
} from "../src/index";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let retryHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({ method: request.method, url: request.url, body });

      if (url.pathname === "/$/GetClusterHealth") {
        return Response.json({ AggregatedHealthState: "Ok", NodeCount: 5 });
      }
      if (url.pathname === "/Nodes/N1") {
        return Response.json({ Name: "N1", NodeStatus: "Up" });
      }
      if (url.pathname === "/Partitions/p1") {
        return new Response("not found", { status: 404 });
      }
      if (url.pathname === "/ImageStore") {
        return new Response("<html>", { status: 200 });
      }
      if (url.pathname === "/Tools/Chaos/$/Start") {
        return Response.json({ started: true, echoed: JSON.parse(body) as unknown });
      }
      if (url.pathname === "/Retry/once") {
        retryHits += 1;
        if (retryHits < 3) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
      }
      return Response.json({ ok: true, path: url.pathname, search: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2_000 });
}

function localTools(): readonly McpTool[] {
  return createMcpTools(client());
}

describe("SDK_ENDPOINTS", () => {
  test("covers every operation of the OpenAPI table", () => {
    expect(SDK_ENDPOINTS.length).toBe(113);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(113);
  });

  test("exposes unique operation ids", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("GET /$/GetClusterHealth returns JSON", async () => {
    const result = await client().call<{ AggregatedHealthState: string }>("GetClusterHealth", {
      query: { "api-version": "3.0" },
    });
    expect(result.AggregatedHealthState).toBe("Ok");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.url).toContain("api-version=3.0");
  });

  test("path parameters are substituted and encoded", async () => {
    const result = await client().call<{ Name: string }>("GetNodeInfo", {
      pathParams: { nodeName: "N1" },
    });
    expect(result.Name).toBe("N1");
    expect(recorded[recorded.length - 1]?.url).toContain("/Nodes/N1");
  });

  test("POST sends a JSON body", async () => {
    const result = await client().call<{ echoed: unknown }>("StartChaos", {
      body: { MaxConcurrentFaults: 2 },
    });
    expect(result.echoed).toEqual({ MaxConcurrentFaults: 2 });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe("{\"MaxConcurrentFaults\":2}");
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const error = await client()
      .call("GetPartitionInfo", { pathParams: { partitionId: "p1" } })
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });

  test("503 responses with Retry-After are retried", async () => {
    const result = await client().request<{ ok: boolean }>("GET", "/Retry/once");
    expect(result.ok).toBe(true);
    expect(retryHits).toBe(3);
  });

  test("non-JSON success bodies are returned as text", async () => {
    const result = await client().call<string>("GetImageStoreRootContent");
    expect(result).toBe("<html>");
  });

  test("buildUrl keeps every path on the configured origin", () => {
    const c = new OrchidClient({ baseUrl: "http://127.0.0.1:1" });
    const url = c.buildUrl("//evil.example.com/x");
    expect(url.origin).toBe("http://127.0.0.1:1");
    expect(url.hostname).toBe("127.0.0.1");
  });

  test("unknown operation ids are rejected", async () => {
    await expect(client().call("NoSuchOperation")).rejects.toThrow(/Unknown operationId/);
  });
});

describe("MCP_TOOLS", () => {
  test("one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema requires every path parameter", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "GetNodeInfo");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nodeName: "N1" }).success).toBe(true);
  });

  test("handler executes the request through the SDK", async () => {
    const tool = localTools().find((t) => t.operationId === "GetClusterHealth");
    const result = await tool?.handler({ query: { "api-version": "3.0" } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("Ok");
  });

  test("handler reports validation errors", async () => {
    const tool = localTools().find((t) => t.operationId === "GetNodeInfo");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
  });

  test("server dispatches by tool name", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("get_partition_info", { partitionId: "p1" });
    expect(result.isError).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
  });

  test("every path placeholder has a declared path parameter", () => {
    for (const [id, row] of ENDPOINT_BY_ID) {
      const params = Object.fromEntries(operationPathParams(id).map((n) => [n, "v"]));
      expect(renderPath(row.path, params)).not.toContain("{");
    }
  });
});
