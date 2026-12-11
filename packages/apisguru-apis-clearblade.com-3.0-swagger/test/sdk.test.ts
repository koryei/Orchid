import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpTools,
  type McpTool,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: OrchidClient;
let tools: readonly McpTool[];
let attempts = 0;

function findTool(operationId: string): McpTool {
  const tool = tools.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`missing tool ${operationId}`);
  }
  return tool;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        contentType: req.headers.get("content-type"),
        body,
      });
      if (url.pathname === "/admin/allapps") {
        attempts += 1;
        if (attempts === 1) {
          return new Response(JSON.stringify({ error: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0" },
          });
        }
      }
      if (url.pathname === "/admin/pkey") {
        return new Response(JSON.stringify({ message: "bad request" }), { status: 400 });
      }
      return new Response(JSON.stringify({ path: url.pathname, query: url.search, method: req.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  client = new OrchidClient({
    baseUrl: `http://127.0.0.1:${server.port}`,
    baseDelayMs: 1,
    headers: { "ClearBlade-DevToken": "dev-token" },
  });
  tools = createMcpTools(client);
});

afterAll(() => {
  server.stop(true);
});

describe("SDK_ENDPOINTS", () => {
  test("matches the MCP tool catalogue one to one", () => {
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(sdkKeys.size).toBe(SDK_ENDPOINTS.length);
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("every MCP tool has a strict schema and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({})).toBeDefined();
    }
  });
});

describe("OrchidClient", () => {
  test("performs a GET request and parses JSON", async () => {
    const data = await client.request<{ path: string; method: string }>("GET", "/api/about");
    expect(data.path).toBe("/api/about");
    expect(data.method).toBe("GET");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
  });

  test("fills path parameters and serializes the query string", async () => {
    await client.request("GET", "/api/v/1/data/{collectionID}", {
      pathParams: { collectionID: "abc123" },
      query: { query: '{"PAGESIZE":0}', PAGENUM: 2, empty: "", missing: undefined },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/api/v/1/data/abc123");
    expect(last?.query).toContain("PAGENUM=2");
    expect(last?.query).not.toContain("empty=");
    expect(last?.query).not.toContain("missing=");
  });

  test("sends a JSON body for POST requests", async () => {
    await client.request("POST", "/admin/auth", { body: { email: "dev@clearblade.com", password: "x" } });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ email: "dev@clearblade.com", password: "x" });
  });

  test("retries a 429 response and then succeeds", async () => {
    const data = await client.request<{ path: string }>("GET", "/admin/allapps");
    expect(data.path).toBe("/admin/allapps");
    expect(attempts).toBe(2);
  });

  test("throws ApiError with the HTTP status on failure", async () => {
    let caught: unknown;
    try {
      await client.request("GET", "/admin/pkey");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
  });

  test("rejects CRLF header injection and path traversal", async () => {
    await expect(client.request("GET", "/api/about", { headers: { "X-Bad": "a\r\nInjected: 1" } })).rejects.toThrow();
    await expect(
      client.request("GET", "/api/v/1/data/{collectionID}", { pathParams: { collectionID: "../../admin" } })
    ).rejects.toThrow();
  });
});

describe("MCP tools", () => {
  test("handlers execute the matching SDK operation", async () => {
    const tool = findTool("GetSystemDevice");
    const result = await tool.handler({ systemKey: "sys-key", name: "device-1" });
    expect(result.isError).toBeFalsy();
    const text = result.content[0]?.text ?? "";
    expect(text).toContain("/admin/devices/sys-key/device-1");
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/admin/devices/sys-key/device-1");
  });

  test("handlers report schema validation errors and HTTP errors", async () => {
    const tool = findTool("GetSystemDevice");
    const invalid = await tool.handler({ systemKey: "sys-key" });
    expect(invalid.isError).toBe(true);
    const failing = findTool("GetLicenseKey");
    const failed = await failing.handler({});
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("400");
  });
});
