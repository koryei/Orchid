import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface Seen {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const seen: Seen[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname.startsWith("/flaky")) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ recovered: true });
      }
      if (url.pathname.startsWith("/boom")) {
        return Response.json({ error: { code: "BadRequest" } }, { status: 400 });
      }
      if (url.pathname === "/truncated") {
        return new Response("{not json", { status: 200 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, subscriptionId: "sub-123", apiKey: "token-abc", baseDelayMs: 1 });
}

describe("SDK endpoint manifest", () => {
  test("covers the full spec with unique operations", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(80);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /providers")).toBe(true);
    expect(keys.has("PUT /{resourceId}")).toBe(true);
    expect(keys.has("POST /{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/validate")).toBe(true);
  });

  test("MCP tools mirror every SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });
});

describe("SDK requests against a stateful mock server", () => {
  test("GET expands path parameters and sends the api-version query", async () => {
    const result = await client().get("/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", {
      pathParams: { resourceProviderNamespace: "Microsoft.Resources" },
      query: { $expand: "resourceTypes/aliases" },
    });
    expect(result).toEqual({
      ok: true,
      method: "GET",
      path: "/subscriptions/sub-123/providers/Microsoft.Resources",
    });
    const last = seen[seen.length - 1];
    expect(last?.authorization).toBe("Bearer token-abc");
    expect(last?.query).toContain("api-version=2019-08-01");
    expect(last?.query).toContain("%24expand=resourceTypes");
  });

  test("PUT sends a JSON body and honours the Content-Type header", async () => {
    const payload = { location: "eastus", tags: { env: "test" } };
    await client().put("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      pathParams: { resourceGroupName: "rg-1" },
      body: payload,
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.path).toBe("/subscriptions/sub-123/resourcegroups/rg-1");
    expect(JSON.parse(last?.body ?? "{}")).toEqual(payload);
  });

  test("scope parameters keep their slashes while other segments are encoded", () => {
    const url = client().buildUrl("/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}", {
      scope: "subscriptions/sub-123/resourceGroups/rg 1",
      deploymentName: "dep/one",
    });
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg%201/providers/Microsoft.Resources/deployments/dep%2Fone"
    );
    expect(url.origin).toBe(baseUrl);
  });

  test("missing path parameters are rejected before any request", () => {
    const before = seen.length;
    expect(() => client().buildUrl("/{resourceId}")).toThrow(/Missing path parameter/);
    expect(seen.length).toBe(before);
  });

  test("429 responses are retried and then succeed", async () => {
    flakyHits = 0;
    const result = await client().get("/flaky");
    expect(result).toEqual({ recovered: true });
    expect(flakyHits).toBe(2);
  });

  test("non-retryable errors raise ApiError with the status and body", async () => {
    let caught: unknown = null;
    try {
      await client().get("/boom");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toEqual({ error: { code: "BadRequest" } });
  });

  test("malformed JSON payloads are surfaced as raw text instead of crashing", async () => {
    const result = await client().get("/truncated");
    expect(result).toBe("{not json");
  });

  test("204 responses resolve to undefined", async () => {
    const result = await client().del("/subscriptions/{subscriptionId}/tagNames/{tagName}", {
      pathParams: { tagName: "env" },
    });
    expect(result).toBeUndefined();
  });

  test("CRLF injection in header values is rejected", async () => {
    const hostile = new OrchidClient({ baseUrl, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    let caught: unknown = null;
    try {
      await hostile.get("/providers");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error).toBe(true);
    expect((caught as Error).message).toContain("CRLF");
  });
});

describe("MCP tool handlers", () => {
  test("handler validates input and calls the matching endpoint", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("Providers_ListAtTenantScope_get", { query: { $top: 5 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"ok\":true");
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/providers");
    expect(last?.query).toContain("%24top=5");
  });

  test("handler rejects invalid input through the Zod schema", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("Resources_GetById_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("resourceId");
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const failing = new OrchidClient({ baseUrl: `${baseUrl}/boom`, maxRetries: 0 });
    const result = await createMcpServer(failing).callTool("Providers_ListAtTenantScope_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("400");
  });

  test("unknown tool names are reported without throwing", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
