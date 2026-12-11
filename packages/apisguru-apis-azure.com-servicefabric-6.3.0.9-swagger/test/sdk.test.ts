import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_TABLE,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly contentType: string | null;
  readonly body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: RecordedRequest[] = [];
const healthAttempts = { count: 0 };

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        contentType: request.headers.get("Content-Type"),
        body,
      });

      if (url.pathname === "/Tools/Chaos/Events") {
        return Response.json({ error: "boom" }, { status: 500 });
      }
      if (url.pathname === "/Nodes/node1/$/GetHealth") {
        healthAttempts.count += 1;
        if (healthAttempts.count === 1) {
          return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ aggregatedHealthState: "Ok" });
      }
      if (url.pathname === "/Nodes/node1") {
        return Response.json({ name: "node1", status: "Up" });
      }
      return Response.json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2_000 });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors the table with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /Nodes/{nodeName}")).toBe(true);
    expect(keys.has("POST /Tools/Chaos/$/Start")).toBe(true);
    expect(keys.has("PUT /ImageStore/{contentPath}")).toBe(true);
  });

  test("every MCP tool exposes a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("sdk client", () => {
  test("GET substitutes path parameters and forwards query values", async () => {
    const client = makeClient();
    const info = await client.call<{ name: string }>("GetNodeInfo", {
      pathParams: { nodeName: "node1" },
      query: { "api-version": "6.0", timeout: 30 },
    });
    expect(info.name).toBe("node1");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe("/Nodes/node1");
    expect(last?.search).toContain("api-version=6.0");
    expect(last?.search).toContain("timeout=30");
  });

  test("POST serializes the JSON body and sets Content-Type", async () => {
    const client = makeClient();
    await client.call("CreateApplication", {
      body: { Name: "fabric:/test", TypeName: "TestType", TypeVersion: "1.0" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.pathname).toBe("/Applications/$/Create");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({
      Name: "fabric:/test",
      TypeName: "TestType",
      TypeVersion: "1.0",
    });
  });

  test("retries a 429 response and then succeeds", async () => {
    const client = makeClient();
    const health = await client.call<{ aggregatedHealthState: string }>("GetNodeHealth", {
      pathParams: { nodeName: "node1" },
    });
    expect(health.aggregatedHealthState).toBe("Ok");
    expect(healthAttempts.count).toBe(2);
  });

  test("throws ApiError with the status for a non-retryable failure", async () => {
    const client = makeClient();
    const error = await client.call("GetChaosEvents").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });

  test("buildUrl rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://azure.local" });
    expect(() => client.buildUrl("/Nodes")).toThrow(/Unsupported protocol/);
  });

  test("unknown operation ids are rejected", async () => {
    const client = makeClient();
    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operationId/);
  });
});

describe("mcp tools", () => {
  test("handler executes the bound SDK operation", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "GetNodeInfo");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ nodeName: "node1" });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("node1");
  });

  test("path parameters that could escape a segment are rejected by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "GetNodeInfo");
    expect(tool?.inputSchema.safeParse({ nodeName: "../etc" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nodeName: "a/b" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nodeName: "node1" }).success).toBe(true);
  });

  test("server dispatches by tool name and reports unknown tools", async () => {
    const mcp = createMcpServer(makeClient());
    const known = mcp.tools.find((entry) => entry.operationId === "GetNodeInfo");
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    const ok = await mcp.callTool(known?.name ?? "", { nodeName: "node1" });
    expect(ok.isError).toBeUndefined();
    const missing = await mcp.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });

  test("handler surfaces SDK failures as an error result", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "GetChaosEvents");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("500");
  });
});
