import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  ENDPOINT_ROWS,
  SDK_ENDPOINTS,
  createClientMethods,
  fillPath,
  pathParamNames,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface RecordedRequest {
  method: string;
  url: string;
  body: string;
  authorization: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      recorded.push({
        method: req.method,
        url: req.url,
        body,
        authorization: req.headers.get("authorization") ?? "",
      });

      if (url.pathname.includes("/retry-me/")) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
        }
        return Response.json({ recovered: true });
      }
      if (url.pathname.includes("/broken/")) {
        return Response.json({ error: { code: "NotFound", message: "missing" } }, { status: 404 });
      }
      if (req.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: "W/\"tag\"" } });
      }
      if (req.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (req.method === "GET" && url.pathname.endsWith("/apis")) {
        return Response.json({ value: [{ name: "echo-api" }], nextLink: null });
      }
      if (req.method === "GET") {
        return Response.json({ name: "echo-api", apiVersion: url.searchParams.get("api-version") });
      }
      return Response.json({ ok: true, method: req.method, path: url.pathname, received: body || null });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): ApiManagementClient {
  return new ApiManagementClient({ baseUrl, token: "test-token", maxRetries: 2, retryDelayMs: 1 });
}

const RG = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const API_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the whole specification table without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(70);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${API_PREFIX}/apis`)).toBe(true);
    expect(keys.has(`HEAD ${API_PREFIX}/apis/{apiId}`)).toBe(true);
    expect(keys.has(`GET ${API_PREFIX}/apis/{apiId}?export=true`)).toBe(true);
    expect(keys.has(`GET ${API_PREFIX}/apis/{apiId}/operationsByTags`)).toBe(true);
  });

  test("fillPath and pathParamNames resolve template placeholders", () => {
    const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/apis/{apiId}";
    expect(pathParamNames(template)).toEqual(["subscriptionId", "resourceGroupName", "apiId"]);
    expect(fillPath(template, { subscriptionId: "s", resourceGroupName: "r g", apiId: "a/1" })).toBe(
      "/subscriptions/s/resourceGroups/r%20g/apis/a%2F1"
    );
  });

  test("GET list request reaches the mock server with api-version and bearer token", async () => {
    const client = makeClient();
    const data = await client.call("Api_ListByService", { pathParams: RG });
    expect(data).toEqual({ value: [{ name: "echo-api" }], nextLink: null });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.url).toContain("/service/apim-1/apis");
    expect(last?.url).toContain("api-version=2020-06-01-preview");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("PUT sends a JSON body and returns the parsed response", async () => {
    const client = makeClient();
    const data = (await client.call("Api_CreateOrUpdate", {
      pathParams: { ...RG, apiId: "echo-api" },
      body: { properties: { displayName: "Echo" } },
    })) as Record<string, unknown>;
    expect(data.method).toBe("PUT");
    const last = recorded[recorded.length - 1];
    expect(last?.body).toBe(JSON.stringify({ properties: { displayName: "Echo" } }));
  });

  test("HEAD and DELETE tolerate empty bodies", async () => {
    const client = makeClient();
    expect(await client.call("Api_GetEntityTag", { pathParams: { ...RG, apiId: "echo-api" } })).toBeUndefined();
    expect(await client.call("Api_Delete", { pathParams: { ...RG, apiId: "echo-api" } })).toBeUndefined();
  });

  test("transient 503 responses are retried before succeeding", async () => {
    const methods = createClientMethods(makeClient());
    expect(typeof methods.Api_ListByService).toBe("function");
    const recovered = await makeClient().call("Api_ListByService", {
      pathParams: { ...RG, serviceName: "retry-me" },
      query: { tags: "include" },
    });
    expect(recovered).toEqual({ recovered: true });
    expect(flakyHits).toBe(2);
  });

  test("non 2xx responses raise ApiError with the parsed body", async () => {
    const client = makeClient();
    const failure = client.call("Api_Get", { pathParams: { ...RG, serviceName: "broken", apiId: "x" } });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("unknown operation ids are rejected", () => {
    const client = makeClient();
    expect(() => client.call("Does_Not_Exist")).toThrow("Unknown operation: Does_Not_Exist");
  });
});

describe("MCP", () => {
  test("MCP_TOOLS exposes one schema-bearing handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("tool schemas require every path parameter of the row", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Api_Get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse(RG).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...RG, apiId: "echo-api" }).success).toBe(true);
  });

  test("tool handler drives the SDK against the mock server", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("api_listbyservice", { ...RG, query: { tags: "include" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("echo-api");
    const last = recorded[recorded.length - 1];
    expect(last?.url).toContain("tags=include");
  });

  test("tool handler reports schema failures as tool errors", async () => {
    const result = await MCP_SERVER.callTool("api_get", { subscriptionId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("unknown tool names return an error result", async () => {
    const result = await MCP_SERVER.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });
});
