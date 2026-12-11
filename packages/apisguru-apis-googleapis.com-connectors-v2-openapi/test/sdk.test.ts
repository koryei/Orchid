import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import {
  ApiError,
  ENDPOINTS,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  fillPath,
  pathParams,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string | null;
  contentType: string | null;
}

const recorded: Recorded[] = [];
let server: Server<undefined>;
let baseUrl = "";
let flakyHits = 0;
let tokenRefreshHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        auth: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      });
      if (url.pathname.endsWith("/flaky")) {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response(JSON.stringify({ error: "throttled" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ ok: true, hits: flakyHits });
      }
      if (url.pathname.endsWith(":refreshAccessToken")) {
        tokenRefreshHits += 1;
        return Response.json({
          accessCredentials: { accessToken: `token-${tokenRefreshHits}`, expiresIn: "3600s" },
        });
      }
      if (url.pathname.endsWith(":checkStatus")) {
        return Response.json({ state: "ACTIVE", description: "" });
      }
      if (url.pathname.includes("/entityTypes") && request.method === "GET") {
        return Response.json({ types: [{ name: "Account" }], nextPageToken: "next-page" });
      }
      if (request.method === "GET") {
        return Response.json({ name: url.pathname, fields: { id: "1" } });
      }
      return Response.json({ results: [{ ok: true }] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, ...extra });
}

describe("endpoint table", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    expect(ENDPOINTS.length).toBe(15);
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((spec) => `${spec.method} ${spec.path}`));
    expect(keys.size).toBe(ENDPOINTS.length);
    expect(keys.has("GET /v2/{name}:checkReadiness")).toBe(true);
    expect(keys.has("POST /v2/{parent}/entities")).toBe(true);
  });

  test("extracts path parameters from templates", () => {
    expect(pathParams("/v2/{parent}/entities")).toEqual(["parent"]);
    expect(pathParams("/v2/{name}:execute")).toEqual(["name"]);
    expect(fillPath("/v2/{name}:execute", { name: "projects/p/locations/l" })).toBe(
      "/v2/projects/p/locations/l:execute"
    );
  });
});

describe("SDK client", () => {
  test("GET sends auth, query parameters and parses JSON", async () => {
    const response = await client({ accessToken: "secret" }).request<{ types: { name: string }[] }>(
      "GET",
      "/v2/{parent}/entityTypes",
      { pathParams: { parent: "projects/p/locations/l/connections/c" }, query: { pageSize: 5, view: "FULL" } }
    );
    expect(response.types[0]?.name).toBe("Account");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/v2/projects/p/locations/l/connections/c/entityTypes");
    expect(last?.query).toContain("pageSize=5");
    expect(last?.query).toContain("view=FULL");
    expect(last?.auth).toBe("Bearer secret");
  });

  test("POST serialises the JSON body and content type", async () => {
    const result = await client().call<{ results: { ok: boolean }[] }>(
      "connectors.projects.locations.connections.actions.execute",
      { pathParams: { name: "projects/p/connections/c/actions/a" }, body: { parameters: { x: 1 } } }
    );
    expect(result.results[0]?.ok).toBe(true);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.body).toBe(JSON.stringify({ parameters: { x: 1 } }));
    expect(last?.contentType).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const result = await client().request<{ ok: boolean; hits: number }>("GET", "/v2/{name}/flaky", {
      pathParams: { name: "x" },
    });
    expect(result.ok).toBe(true);
    expect(result.hits).toBe(2);
  });

  test("throws ApiError for non-retryable failures", async () => {
    const failing = new OrchidClient({
      baseUrl,
      fetch: async (): Promise<Response> => new Response("boom", { status: 404 }),
      maxRetries: 0,
    });
    let caught: unknown = null;
    try {
      await failing.request("GET", "/v2/{name}", { pathParams: { name: "missing" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("rejects unsafe path parameters and unknown operations", async () => {
    let message = "";
    try {
      await client().request("GET", "/v2/{name}", { pathParams: { name: "../../etc/passwd" } });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unsafe path parameter");
    let unknown = "";
    try {
      await client().call("does.not.exist");
    } catch (error) {
      unknown = error instanceof Error ? error.message : "";
    }
    expect(unknown).toContain("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with a strict Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const execute = MCP_TOOLS.find(
      (tool) => tool.operationId === "connectors.projects.locations.connections.actions.execute"
    );
    expect(execute?.inputSchema.safeParse({ name: "actions/a", body: { a: 1 } }).success).toBe(true);
    expect(execute?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handlers call the SDK and return MCP content", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("connectors_projects_locations_connections_checkStatus", {
      name: "projects/p/connections/c",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("ACTIVE");

    const refreshed = await mcp.callTool("connectors_projects_locations_connections_refreshAccessToken", {
      name: "projects/p/connections/c",
      body: {},
    });
    expect(refreshed.content[0]?.text).toContain("accessCredentials");

    const invalid = await mcp.callTool("connectors_projects_locations_connections_checkStatus", {});
    expect(invalid.isError).toBe(true);

    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
