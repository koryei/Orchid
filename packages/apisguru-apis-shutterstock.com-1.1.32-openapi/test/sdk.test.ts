import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, TOOL_SCHEMAS, createMcpServer, findMcpTool } from "../src/mcp";
import { SDK_ENDPOINTS, ShutterstockClient, createSdk } from "../src/client";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(payload: unknown = { ok: true }, status = 200) {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, fetchImpl };
}

describe("ShutterstockClient", () => {
  test("exposes SDK_ENDPOINTS for every route with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(118);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PATCH", "DELETE", "PUT", "HEAD", "OPTIONS"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("builds URLs with encoded path params and repeated query values", () => {
    const client = new ShutterstockClient({ baseUrl: "https://example.test/" });
    const url = client.buildUrl("/v2/images/collections/{id}/items", {
      path: { id: "12 34" },
      query: { item_id: ["1", "2"], embed: "share_url", skipped: undefined, empty: null },
    });
    expect(url).toBe("https://example.test/v2/images/collections/12%2034/items?item_id=1&item_id=2&embed=share_url");
  });

  test("throws when a required path parameter is missing", () => {
    const client = new ShutterstockClient();
    expect(() => client.buildUrl("/v2/images/{id}", {})).toThrow(/Missing required path parameter/);
  });

  test("sends bearer auth, JSON body, and returns parsed data", async () => {
    const { calls, fetchImpl } = mockFetch({ data: [{ id: "1" }] });
    const sdk = createSdk({ accessToken: "token-123", fetch: fetchImpl });
    const response = await sdk.api.searchImages({ query: { query: "dogs", page: 2 } });
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ data: [{ id: "1" }] });
    expect(calls.length).toBe(1);
    const call = calls[0] as Recorded;
    expect(call.method).toBe("GET");
    expect(call.url).toBe("https://api.shutterstock.com/v2/images/search?query=dogs&page=2");
    expect(call.headers.get("authorization")).toBe("Bearer token-123");
    expect(call.headers.get("accept")).toBe("application/json");
  });

  test("serializes request bodies for POST endpoints", async () => {
    const { calls, fetchImpl } = mockFetch({ id: "c1" }, 201);
    const sdk = createSdk({ fetch: fetchImpl });
    const response = await sdk.api.createImageCollection({ body: { name: "My collection" } });
    expect(response.status).toBe(201);
    const call = calls[0] as Recorded;
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://api.shutterstock.com/v2/images/collections");
    expect(call.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "My collection" });
  });

  test("handles 204 responses without a body", async () => {
    const fetchImpl = async (): Promise<Response> => new Response(null, { status: 204 });
    const sdk = createSdk({ fetch: fetchImpl });
    const response = await sdk.api.deleteImageCollection({ path: { id: "136351027" } });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("raises ApiError on non-2xx responses", async () => {
    const { fetchImpl } = mockFetch({ message: "Unauthorized" }, 401);
    const sdk = createSdk({ fetch: fetchImpl });
    await expect(sdk.api.getUser()).rejects.toMatchObject({ name: "ApiError", status: 401 });
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with a Zod input schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const toolNames = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(toolNames.size).toBe(MCP_TOOLS.length);
  });

  test("validates required path parameters through the tool schema", () => {
    const schema = TOOL_SCHEMAS["getImage"];
    expect(schema).toBeDefined();
    const parsed = schema?.safeParse({ path: { id: "465011609" } });
    expect(parsed?.success).toBe(true);
    const rejected = schema?.safeParse({ path: {} });
    expect(rejected?.success).toBe(false);
    const withQuery = schema?.safeParse({ path: { id: "465011609" }, query: { view: "full", language: "es" } });
    expect(withQuery?.success).toBe(true);
  });

  test("executes tool handlers against the SDK client", async () => {
    const { calls, fetchImpl } = mockFetch({ id: "465011609", assets: {} });
    const server = createMcpServer({ fetch: fetchImpl, accessToken: "abc" });
    const tool = server.tools.find((candidate) => candidate.name === "getImage");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ path: { id: "465011609" }, query: { view: "minimal" } });
    expect(result?.status).toBe(200);
    expect(result?.data).toEqual({ id: "465011609", assets: {} });
    const call = calls[0] as Recorded;
    expect(call.url).toBe("https://api.shutterstock.com/v2/images/465011609?view=minimal");
  });

  test("finds tools by operation id", () => {
    expect(findMcpTool("licenseVideos")?.method).toBe("POST");
    expect(findMcpTool("missingOperation")).toBeUndefined();
  });
});
