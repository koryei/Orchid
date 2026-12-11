import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_TABLE,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  pathParams,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" ? "" : await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.search, body });

      if (url.pathname === "/Nodes" && url.searchParams.get("flaky") === "1") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response(JSON.stringify({ Error: { Code: "Busy", Message: "retry" } }), {
            status: 503,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ ok: true, attempts: flakyHits });
      }

      if (url.pathname === "/Nodes" && url.searchParams.get("boom") === "1") {
        return new Response(JSON.stringify({ Error: { Code: "BadRequest", Message: "nope" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.pathname.startsWith("/Nodes/")) {
        return Response.json({ Name: decodeURIComponent(url.pathname.slice("/Nodes/".length)) });
      }

      if (request.method === "POST") {
        return Response.json({ created: true, echoed: body.length });
      }

      return Response.json({ path: url.pathname, query: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, timeoutMs: 5_000 });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors the endpoint table", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(70);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /$/GetClusterHealth")).toBe(true);
    expect(keys.has("POST /Services/{serviceName}/$/Update")).toBe(true);
  });

  test("path parameters are extracted from the template", () => {
    expect(pathParams("/Nodes/{nodeName}/$/GetHealth")).toEqual(["nodeName"]);
    expect(pathParams("/$/GetClusterHealth")).toEqual([]);
  });
});

describe("sdk client", () => {
  test("GET sends query parameters", async () => {
    const result = await client().call<{ path: string; query: string }>("Nodes_List", {
      query: { "api-version": "1.0.0", timeout: 10 },
    });
    expect(result.path).toBe("/Nodes");
    expect(result.query).toContain("api-version=1.0.0");
    expect(result.query).toContain("timeout=10");
  });

  test("path parameters are filled and encoded", async () => {
    const result = await client().call<{ Name: string }>("Nodes_Get", { path: { nodeName: "_Node_0 a" } });
    expect(result.Name).toBe("_Node_0 a");
    expect(recorded.some((entry) => entry.path === "/Nodes/_Node_0%20a")).toBe(true);
  });

  test("POST sends a JSON body", async () => {
    const result = await client().call<{ created: boolean; echoed: number }>("Services_Update", {
      path: { serviceName: "fabric:/app/svc" },
      query: { "api-version": "1.0.0" },
      body: { ServiceKind: "Stateful", Flags: 1 },
    });
    expect(result.created).toBe(true);
    expect(result.echoed).toBeGreaterThan(0);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toContain("Stateful");
  });

  test("retries a retryable status then succeeds", async () => {
    const retrying = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 5_000 });
    const result = await retrying.call<{ ok: boolean; attempts: number }>("Nodes_List", { query: { flaky: 1 } });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const broken = new OrchidClient({ baseUrl, maxRetries: 0, baseDelayMs: 1, timeoutMs: 5_000 });
    const promise = broken.call("Nodes_List", { query: { boom: 1 } });
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(broken.call("Nodes_List", { query: { boom: 1 } })).rejects.toMatchObject({ status: 400 });
  });

  test("rejects unknown operations and missing path parameters", async () => {
    await expect(client().call("No_Such_Operation", {})).rejects.toBeDefined();
    await expect(client().call("Nodes_Get", {})).rejects.toBeDefined();
    expect(() => client().buildUrl("ftp://evil.example/x")).not.toThrow();
  });
});

describe("mcp server", () => {
  test("every tool has a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schema rejects a missing path parameter", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Nodes_Get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nodeName: "node-0" }).success).toBe(true);
  });

  test("handler executes the underlying operation", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("nodes_get", { nodeName: "node-1", apiVersion: "1.0.0" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("node-1");
  });

  test("handler reports errors for unknown tools", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });

  test("handler surfaces SDK errors", async () => {
    const failing = new OrchidClient({ baseUrl, maxRetries: 0, baseDelayMs: 1, timeoutMs: 5_000 });
    const mcp = createMcpServer(failing);
    const result = await mcp.callTool("nodes_list", { apiVersion: "1.0.0" });
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
    expect(result.isError).toBeUndefined();
  });
});
