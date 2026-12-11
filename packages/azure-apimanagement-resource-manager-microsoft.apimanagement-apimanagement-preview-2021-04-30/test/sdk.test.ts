import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let flakyHits = 0;
let server: ReturnType<typeof Bun.serve>;
let client: OrchidClient;

const SERVICE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SERVICE_PATH = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request, srv) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname.endsWith("/flaky")) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response(JSON.stringify({ error: "throttled" }), {
            status: 429,
            headers: { "Retry-After": "0" },
          });
        }
        return Response.json({ ok: true, attempts: flakyHits });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("not json", { status: 200 });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
      }
      return Response.json({ served: `${request.method} ${url.pathname}`, port: srv.port });
    },
  });
  client = new OrchidClient({
    baseUrl: `http://localhost:${server.port}`,
    accessToken: "test-token",
    maxRetries: 2,
    baseDelayMs: 1,
  });
});

afterAll(() => {
  server.stop(true);
});

describe("SDK client", () => {
  test("exposes every endpoint of the specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${SERVICE_TEMPLATE}/apis`)).toBe(true);
    expect(keys.has(`DELETE ${SERVICE_TEMPLATE}/apis/{apiId}/policies/{policyId}`)).toBe(true);
    expect(keys.has(`GET ${SERVICE_TEMPLATE}/apis/{apiId}?export=true`)).toBe(true);
  });

  test("performs a GET with path parameters, query and bearer token", async () => {
    const result = await client.call<{ served: string }>("GET", `${SERVICE_TEMPLATE}/apis`, {
      path: SERVICE_PATH,
      query: { $top: 5, tags: "a" },
    });
    expect(result.served).toBe(`GET ${SERVICE}/apis`);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.authorization).toBe("Bearer test-token");
    const params = new URLSearchParams(last?.search);
    expect(params.get("$top")).toBe("5");
    expect(params.get("tags")).toBe("a");
    expect(params.get("api-version")).toBe("2021-04-01-preview");
  });

  test("sends a JSON body on PUT", async () => {
    await client.call("PUT", `${SERVICE_TEMPLATE}/apis/{apiId}`, {
      path: { ...SERVICE_PATH, apiId: "api-1" },
      body: { properties: { displayName: "Demo" } },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.pathname).toBe(`${SERVICE}/apis/api-1`);
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ properties: { displayName: "Demo" } });
  });

  test("retries a 429 response and then succeeds", async () => {
    const result = await client.call<{ ok: boolean; attempts: number }>("GET", "/flaky");
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
  });

  test("throws ApiError for a non-retryable status", async () => {
    const failure = client.call("GET", "/missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: unknown) => {
      expect((error as ApiError).status).toBe(404);
    });
  });

  test("rejects malformed JSON responses", async () => {
    await expect(client.call("GET", "/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects unsafe path parameters", () => {
    expect(() =>
      client.buildUrl(`${SERVICE_TEMPLATE}/apis/{apiId}`, { ...SERVICE_PATH, apiId: "../admin" })
    ).toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a Zod input schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generates path-parameter schemas from the path template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "ApiPolicy_Delete");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ ...SERVICE_PATH, apiId: "api-1", policyId: "policy" });
    expect(parsed?.success).toBe(true);
    const invalid = tool?.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(invalid?.success).toBe(false);
  });

  test("handler executes the SDK call against the mock server", async () => {
    const localClient = new OrchidClient({ baseUrl: `http://localhost:${server.port}` });
    const mcp = createMcpServer(localClient);
    const result = await mcp.callTool("api_get", { ...SERVICE_PATH, apiId: "api-1" });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "";
    expect(text).toContain(`GET ${SERVICE}/apis/api-1`);
  });

  test("handler reports validation errors without throwing", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: `http://localhost:${server.port}` }));
    const result = await mcp.callTool("api_get", {});
    expect(result.isError).toBe(true);
  });

  test("unknown tool names return an error envelope", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl: `http://localhost:${server.port}` }));
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
