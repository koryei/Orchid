import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { ALL_ENDPOINTS } from "../src/endpoints/index";

interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly body: string;
}

const hits: Hit[] = [];
let server: Server<undefined>;
let baseUrl = "";
let failuresLeft = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("Authorization"),
        body: request.method === "GET" ? "" : await request.text(),
      });
      if (url.pathname === "/retry" && failuresLeft > 0) {
        failuresLeft -= 1;
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      if (url.pathname === "/broken") {
        return new Response("nope", { status: 404 });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, token: "secret-token", maxRetries: 2, baseDelayMs: 1 });
}

describe("sdk", () => {
  test("exposes 100% of the spec operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(ALL_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /session")).toBe(true);
    expect(keys.has("POST /spaces/{spaceId}/folders/{id}/documents")).toBe(true);
  });

  test("performs a GET request with query parameters and bearer auth", async () => {
    hits.length = 0;
    const result = await client().request<{ ok: boolean; path: string }>("GET", "/spaces", {
      query: { Name: "Mon Entreprise", Range: "10-19", Skip: undefined },
    });
    expect(result.ok).toBe(true);
    expect(hits.length).toBe(1);
    const hit = hits[0] as Hit;
    expect(hit.method).toBe("GET");
    expect(hit.path).toBe("/spaces");
    expect(hit.query).toContain("Name=Mon+Entreprise");
    expect(hit.query).toContain("Range=10-19");
    expect(hit.query).not.toContain("Skip");
    expect(hit.authorization).toBe("Bearer secret-token");
  });

  test("substitutes path parameters and sends a JSON body", async () => {
    hits.length = 0;
    await client().request("POST", "/spaces/{spaceId}/folders/{id}/documents", {
      params: { spaceId: "P156HUFHA476", id: "T15646IFHA476" },
      body: { Title: "Facture" },
    });
    const hit = hits[0] as Hit;
    expect(hit.method).toBe("POST");
    expect(hit.path).toBe("/spaces/P156HUFHA476/folders/T15646IFHA476/documents");
    expect(hit.body).toBe(JSON.stringify({ Title: "Facture" }));
  });

  test("retries 503 responses and then succeeds", async () => {
    failuresLeft = 2;
    const result = await client().request<{ ok: boolean }>("GET", "/retry");
    expect(result.ok).toBe(true);
    expect(failuresLeft).toBe(0);
  });

  test("throws ApiError with the status for non-retryable failures", async () => {
    const error = await client()
      .request("GET", "/broken")
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("rejects path traversal and CRLF injection in path parameters", () => {
    expect(() => fillPath("/spaces/{id}", { id: "../admin" })).toThrow();
    expect(() => fillPath("/spaces/{id}", { id: "a\r\nX-Injected: 1" })).toThrow();
    expect(() => fillPath("/spaces/{id}", {})).toThrow();
    expect(fillPath("/spaces/{id}", { id: "P18784" })).toBe("/spaces/P18784");
  });
});

describe("mcp", () => {
  test("builds one tool per endpoint with a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = MCP_TOOLS.find((entry) => entry.path === "/spaces/{spaceId}/folders/{id}");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ spaceId: "P1", id: "T2" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ spaceId: "P1" }).success).toBe(false);
  });

  test("executes a tool handler against the mock server", async () => {
    hits.length = 0;
    const server2 = createMcpServer(client());
    const tool = createMcpTools(client()).find((entry) => entry.path === "/spaces/{id}" && entry.method === "GET");
    expect(tool).toBeDefined();
    const result = await server2.callTool(tool?.name ?? "", { id: "P18784", query: { Name: "Dupond" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"ok\":true");
    const hit = hits[0] as Hit;
    expect(hit.path).toBe("/spaces/P18784");
    expect(hit.query).toContain("Name=Dupond");
  });

  test("returns an error result for invalid input and unknown tools", async () => {
    const server2 = createMcpServer(client());
    const tool = MCP_TOOLS.find((entry) => entry.path === "/spaces/{id}/folders/{id}");
    const invalid = await server2.callTool(tool?.name ?? "", { spaceId: 42 });
    expect(invalid.isError).toBe(true);
    const unknown = await server2.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
