import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS, createClient, pathParamNames } from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const text = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("authorization"),
        body: text,
      });
      if (url.pathname.includes("missing")) {
        return new Response(JSON.stringify({ code: "UN404", message: "RESOURCE_NOT_FOUND" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return Response.json({
        object: "MockResponse",
        method: request.method,
        path: url.pathname,
        query: url.search,
        echo: text.length > 0 ? JSON.parse(text) : null,
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers the full table with method and path", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /case/{caseId}")).toBe(true);
    expect(keys.has("PUT /caseDocumentOrder")).toBe(true);
    expect(keys.has("DELETE /caseTrack/{caseId}")).toBe(true);
    expect(keys.has("POST /generateNewToken")).toBe(true);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(140);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("pathParamNames extracts template parameters", () => {
    expect(pathParamNames("/case/{caseId}/docketEntries")).toEqual(["caseId"]);
    expect(pathParamNames("/masterData/court/{courtId}/appealCourts")).toEqual(["courtId"]);
    expect(pathParamNames("/billingCycles")).toEqual([]);
  });

  test("request sends bearer auth, path params and query string", async () => {
    const client = createClient({ baseUrl, accessToken: "test-token" });
    const response = await client.get("/case/{caseId}/attorneys", {
      pathParams: { caseId: "CASEgq5943bd47a6d2" },
      query: { pageNumber: 2, isVisible: true },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/case/CASEgq5943bd47a6d2/attorneys");
    expect(last?.query).toBe("?pageNumber=2&isVisible=true");
    expect(last?.auth).toBe("Bearer test-token");
  });

  test("call dispatches by operationId and serializes JSON bodies", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call<{ echo: unknown }>("orderCaseDocument", {
      body: { caseDocumentId: "CDOCdl27f64f1df850", isPreviewOnly: false },
    });
    expect(response.status).toBe(200);
    expect(response.data.echo).toEqual({ caseDocumentId: "CDOCdl27f64f1df850", isPreviewOnly: false });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/caseDocumentOrder");
  });

  test("non-2xx responses surface status and body", async () => {
    const client = createClient({ baseUrl });
    const response = await client.get<{ code: string }>("/case/missing");
    expect(response.ok).toBe(false);
    expect(response.status).toBe(404);
    expect(response.data.code).toBe("UN404");
  });

  test("missing path parameter throws a clear error", async () => {
    const client = createClient({ baseUrl });
    await expect(client.get("/case/{caseId}")).rejects.toThrow(/missing path parameter/);
  });
});

describe("MCP tools", () => {
  test("every endpoint has a tool with a safeParse schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("tool schema validates path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/case/{caseId}");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ caseId: "CASEak99a698ea5413" });
    expect(parsed?.success).toBe(true);
    const invalid = tool?.inputSchema.safeParse({ caseId: true });
    expect(invalid?.success).toBe(false);
  });

  test("tool handler performs the HTTP call", async () => {
    const client = createClient({ baseUrl, accessToken: "mcp-token" });
    const tools = (await import("../src/mcp")).buildMcpTools(client);
    const tool = tools.find((entry) => entry.path === "/judge/{judgeId}");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ judgeId: "JUDGbaf564ec55624a", query: { pageNumber: 1 } });
    expect(result).toMatchObject({ method: "GET", path: "/judge/JUDGbaf564ec55624a" });
    const last = recorded[recorded.length - 1];
    expect(last?.query).toBe("?pageNumber=1");
    expect(last?.auth).toBe("Bearer mcp-token");
  });
});
