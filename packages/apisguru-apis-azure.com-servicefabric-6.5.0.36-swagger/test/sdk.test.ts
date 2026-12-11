import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpTools, MCP_TOOLS } from "../src/mcp";

type Seen = { method: string; path: string; query: string; body: string };

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({ method: request.method, path: url.pathname, query: url.search, body });
      if (url.pathname.endsWith("/$/boom")) {
        return new Response(JSON.stringify({ Error: { Code: "E_FAIL", Message: "boom" } }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "GET" && url.pathname === "/plain") {
        return new Response("plain-text", { headers: { "content-type": "text/plain" } });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("service fabric sdk", () => {
  test("SDK_ENDPOINTS expose method, path and operationId for every spec row", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("client performs a real GET against the mock server", async () => {
    const client = createClient({ baseUrl, headers: { "x-test": "1" } });
    const result = await client.call("GET", "/Nodes/{nodeName}", {
      params: { nodeName: "node1" },
      query: { timeout: 30 },
    });
    expect(result.status).toBe(200);
    const data = result.data as { ok: boolean; path: string; method: string };
    expect(data.ok).toBe(true);
    expect(data.method).toBe("GET");
    expect(data.path).toBe("/Nodes/node1");
    const last = seen[seen.length - 1];
    expect(last?.query).toBe("?timeout=30");
  });

  test("client sends a JSON body on POST", async () => {
    const client = createClient({ baseUrl });
    const result = await client.call("POST", "/Applications/$/Create", {
      query: { "api-version": "6.0" },
      body: { Name: "fabric:/app" },
    });
    expect(result.status).toBe(200);
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe(JSON.stringify({ Name: "fabric:/app" }));
    expect(last?.query).toBe("?api-version=6.0");
  });

  test("client parses non JSON responses as text", async () => {
    const client = createClient({ baseUrl });
    const result = await client.call("GET", "/plain");
    expect(result.text).toBe("plain-text");
    expect(result.data).toBe("plain-text");
  });

  test("client throws ApiError with status on failure", async () => {
    const client = createClient({ baseUrl });
    let status = 0;
    try {
      await client.call("GET", "/$/boom");
    } catch (error) {
      status = error instanceof Error && "status" in error ? Number(error.status) : -1;
    }
    expect(status).toBe(500);
  });

  test("MCP tools expose zod schemas and callable handlers", async () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS.find((entry) => entry.path === "/Nodes/{nodeName}");
    expect(tool).toBeDefined();
    if (tool === undefined) return;
    const parsed = tool.inputSchema.safeParse({ params: { nodeName: "node2" } });
    expect(parsed.success).toBe(true);
    const bad = tool.inputSchema.safeParse({ params: { wrong: "x" } });
    expect(bad.success).toBe(false);
  });

  test("MCP tool handler performs the HTTP call", async () => {
    const client = createClient({ baseUrl });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.path === "/Nodes/{nodeName}" && entry.method === "GET");
    expect(tool).toBeDefined();
    if (tool === undefined) return;
    const result = await tool.handler({ params: { nodeName: "node3" }, query: { timeout: 5 } });
    expect(result.content[0]?.text.includes("node3")).toBe(true);
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/Nodes/node3");
  });

  test("MCP tool handler rejects invalid arguments", async () => {
    const client = createClient({ baseUrl });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.path === "/Nodes/{nodeName}");
    if (tool === undefined) throw new Error("tool missing");
    const result = await tool.handler({ params: { nodeName: 42 }, unexpected: true });
    expect(result.isError).toBe(true);
  });
});
