import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { AiGatewayClient, ApiError, SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, callTool, createMcpTools, findTool, schemaForPath } from "../src/mcp.js";
import { ENDPOINT_TABLE, pathParamNames, resolvePath } from "../src/endpoints/table.js";

interface Captured {
  method: string;
  path: string;
  query: string;
  body: string;
  ifMatch: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const GW_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/aigateways/gw-1";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      captured.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        body,
        ifMatch: req.headers.get("if-match"),
      });
      if (url.pathname.endsWith("/boom")) {
        return Response.json({ error: { code: "BadRequest", message: "nope" } }, { status: 400 });
      }
      if (req.method === "DELETE" || url.pathname.includes("regenerate")) {
        return new Response(null, { status: 204 });
      }
      return Response.json({ path: url.pathname, method: req.method, ok: true });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): AiGatewayClient {
  return new AiGatewayClient({ baseUrl, apiKey: "test-key" });
}

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the whole table with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((e) => e.method === "HEAD")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.method === "PATCH")).toBe(true);
  });

  test("GET sends api-version, bearer auth and encodes path params", async () => {
    captured.length = 0;
    const res = await client().get<{ ok: boolean }>(`${GW_PATH}/{aiGatewayName}`, {
      pathParams: { aiGatewayName: "gw 1/x" },
    });
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    const sent = captured[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.path).toBe(`${GW_PATH}/gw%201%2Fx`);
    expect(sent?.query).toContain("api-version=2026-11-01");
  });

  test("/providers operations path omits api-version", async () => {
    captured.length = 0;
    await client().get("/providers/Microsoft.ApiManagement/operations");
    expect(captured[0]?.query).toBe("");
  });

  test("PUT serialises the JSON body and forwards extra headers", async () => {
    captured.length = 0;
    await client().put(`${GW_PATH}/{aiGatewayName}`, {
      pathParams: { aiGatewayName: "gw-1" },
      headers: { "if-match": '"etag-1"' },
      body: { properties: { publicNetworkAccess: "Enabled" } },
    });
    const sent = captured[0];
    expect(sent?.method).toBe("PUT");
    expect(sent?.ifMatch).toBe('"etag-1"');
    expect(JSON.parse(sent?.body ?? "{}")).toEqual({ properties: { publicNetworkAccess: "Enabled" } });
  });

  test("204 responses decode to null", async () => {
    const res = await client().delete(`${GW_PATH}/{aiGatewayName}`, { pathParams: { aiGatewayName: "gw-1" } });
    expect(res.status).toBe(204);
    expect(res.data).toBeNull();
  });

  test("non-2xx responses raise ApiError with the provider code", async () => {
    const error = await client()
      .get(`${GW_PATH}/boom`)
      .then(() => null)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("BadRequest");
    expect(apiError.message).toBe("nope");
  });

  test("operation() dispatches by operationId", async () => {
    captured.length = 0;
    await client().operation("AiGatewayResources_Get", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", aiGatewayName: "gw-1" },
    });
    expect(captured[0]?.method).toBe("GET");
    expect(captured[0]?.path).toBe(GW_PATH);
  });
});

describe("MCP tools", () => {
  test("one tool per endpoint, each with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("generated schema requires every path parameter", () => {
    const schema = schemaForPath("/subscriptions/{subscriptionId}/aigateways/{aiGatewayName}");
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ subscriptionId: "s", aiGatewayName: "g" }).success).toBe(true);
    expect(schema.safeParse({ subscriptionId: "s", aiGatewayName: "" }).success).toBe(false);
    expect(pathParamNames("/a/{x}/b/{y}/{x}")).toEqual(["x", "y"]);
    expect(resolvePath("/a/{x}", { x: "b c" })).toBe("/a/b%20c");
  });

  test("tool handler performs the real HTTP call", async () => {
    captured.length = 0;
    const tools = createMcpTools({ client: client() });
    const tool = tools.find((t) => t.operationId === "AiGatewayApiKeyResources_ListSecrets");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      aiGatewayName: "gw-1",
      apiKeyName: "key-1",
    });
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.path).toBe(`${GW_PATH}/apiKeys/key-1/listSecrets`);
    expect(result).toEqual({ status: 200, data: { path: `${GW_PATH}/apiKeys/key-1/listSecrets`, method: "POST", ok: true } });
  });

  test("callTool validates input before invoking the handler", async () => {
    await expect(callTool("does-not-exist", {})).rejects.toThrow("Unknown MCP tool");
    expect(findTool("AiGatewayResources_ListBySubscription")?.method).toBe("GET");
    await expect(callTool("AiGatewayResources_ListBySubscription", {})).rejects.toThrow("Invalid input");
  });
});
