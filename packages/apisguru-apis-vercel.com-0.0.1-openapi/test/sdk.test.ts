/**
 * Behavioural tests for the Vercel SDK and MCP server against a real local
 * mock HTTP server (Bun.serve on port 0), so no fetch typing is faked.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  SDK_ENDPOINTS,
  VercelApiError,
  VercelClient,
  buildUrl,
  callMcpTool,
} from "../src/index";

interface SeenRequest {
  method: string;
  path: string;
  search: string;
  auth: string | null;
  body: string;
}

const seen: SeenRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        auth: request.headers.get("authorization"),
        body,
      });
      if (url.pathname === "/ratelimited") {
        return new Response(JSON.stringify({ error: "slow down" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname === "/broken") {
        return new Response("not json at all", { status: 500, headers: { "content-type": "text/plain" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): VercelClient {
  return new VercelClient({ baseUrl, token: "test-token" });
}

describe("SDK", () => {
  test("SDK_ENDPOINTS covers the whole Vercel surface with unique operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(113);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /v13/deployments/{idOrUrl}")).toBe(true);
    expect(keys.has("HEAD /v8/artifacts/{hash}")).toBe(true);
    expect(keys.has("POST /v1/teams")).toBe(true);
  });

  test("sends the bearer token and resolves path parameters", async () => {
    const result = await client().request<{ ok: boolean; path: string }>("GET", "/v9/projects/{idOrName}", {
      pathParams: { idOrName: "my-project" },
      query: { teamId: "team_1" },
    });
    expect(result.ok).toBe(true);
    expect(result.path).toBe("/v9/projects/my-project");
    const last = seen[seen.length - 1];
    expect(last?.auth).toBe("Bearer test-token");
    expect(last?.search).toBe("?teamId=team_1");
  });

  test("serializes a JSON body for write operations", async () => {
    await client().request("POST", "/v1/teams", { body: { slug: "a-random-team", name: "A Random Team" } });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ slug: "a-random-team", name: "A Random Team" });
  });

  test("retries a 429 response and then surfaces the API error", async () => {
    const retrying = new VercelClient({ baseUrl, token: "k", maxRetries: 1, baseDelayMs: 1 });
    let caught: unknown;
    try {
      await retrying.request("GET", "/ratelimited");
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof VercelApiError).toBe(true);
    expect((caught as VercelApiError).status).toBe(429);
    const attempts = seen.filter((entry) => entry.path === "/ratelimited").length;
    expect(attempts).toBe(2);
  });

  test("returns plain text bodies for non-JSON responses", async () => {
    let caught: unknown;
    try {
      await new VercelClient({ baseUrl, maxRetries: 0 }).request("GET", "/broken");
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof VercelApiError).toBe(true);
    expect((caught as VercelApiError).status).toBe(500);
    expect((caught as VercelApiError).body).toBe("not json at all");
  });

  test("rejects path traversal and missing path parameters", () => {
    expect(() => buildUrl(baseUrl, "/v9/projects/{idOrName}", { idOrName: "../secrets" })).toThrow();
    expect(() => buildUrl(baseUrl, "/v9/projects/{idOrName}", {})).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/x")).toThrow();
  });
});

describe("MCP", () => {
  test("exposes one tool per endpoint with a valid schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("generates required path parameters and optional query parameters", () => {
    const tool = MCP_TOOLS_BY_NAME.get("getdeployment");
    expect(tool).toBeDefined();
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/v13/deployments/{idOrUrl}");
    expect(tool?.inputSchema.safeParse({ idOrUrl: "dpl_1", teamId: "team_1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ idOrUrl: "dpl_1", unknownParam: "x" }).success).toBe(false);
  });

  test("handler performs the HTTP call described by the tool", async () => {
    const result = await callMcpTool(
      "getcheck",
      { deploymentId: "dpl_2qn7PZrx89yxY34vEZPD31Y9XVj6", checkId: "check_1", teamId: "team_1" },
      client()
    );
    expect(result).toMatchObject({ ok: true, method: "GET" });
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/v1/deployments/dpl_2qn7PZrx89yxY34vEZPD31Y9XVj6/checks/check_1");
    expect(last?.search).toBe("?teamId=team_1");
  });

  test("handler forwards request bodies for POST tools", async () => {
    await callMcpTool("createteam", { body: { slug: "team-slug" } }, client());
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/v1/teams");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ slug: "team-slug" });
  });

  test("rejects unknown tools and invalid arguments", async () => {
    await expect(callMcpTool("nope", {}, client())).rejects.toThrow("Unknown MCP tool");
    const tool = MCP_TOOLS_BY_NAME.get("deletewebhook");
    expect(tool).toBeDefined();
    await expect(tool?.handler({}, client())).rejects.toThrow();
  });
});
