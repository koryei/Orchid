import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath, findEndpoint } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  body: string;
}

const recorded: Recorded[] = [];
const rateLimitHits = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("Authorization"),
        body,
      });
      if (url.pathname === "/rate-limited") {
        const hits = (rateLimitHits.get(url.pathname) ?? 0) + 1;
        rateLimitHits.set(url.pathname, hits);
        if (hits === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ recovered: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/broken") {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname === "/missing") {
        return new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/empty") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({ baseUrl, apiKey: "test-token", maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK endpoint table", () => {
  test("covers every operation with unique keys and resolvable lookups", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(100);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("getProjects")?.path).toBe("/projects");
    expect(findEndpoint("doesNotExist")).toBeUndefined();
  });

  test("builds same-origin URLs and rejects unsupported protocols", () => {
    const client = makeClient();
    const url = client.buildUrl("/projects/default", { limit: 5, skip: undefined });
    expect(url.toString()).toBe(`${baseUrl}/projects/default?limit=5`);
    const unsafe = new OrchidClient({ baseUrl: "ftp://example.com" });
    expect(() => unsafe.buildUrl("/flags")).toThrow("Unsupported protocol");
  });

  test("fills path templates and rejects traversal values", () => {
    expect(fillPath("/flags/{projectKey}/{featureFlagKey}", { projectKey: "p", featureFlagKey: "f" })).toBe(
      "/flags/p/f"
    );
    expect(() => fillPath("/flags/{projectKey}", { projectKey: "../../etc/passwd" })).toThrow();
    expect(() => fillPath("/flags/{projectKey}", {})).toThrow();
  });
});

describe("SDK HTTP behaviour", () => {
  test("sends method, auth header, query and JSON body to the mock server", async () => {
    const client = makeClient();
    const created = await client.get<{ ok: boolean }>("postFeatureFlag", {
      params: { projectKey: "default" },
      query: { clone: "old-flag" },
      body: { name: "new flag", key: "new-flag", variations: [] },
    });
    expect(created.ok).toBe(true);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/flags/default");
    expect(last?.query).toBe("?clone=old-flag");
    expect(last?.auth).toBe("test-token");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ name: "new flag", key: "new-flag", variations: [] });
  });

  test("retries 429 responses and then succeeds", async () => {
    const client = makeClient();
    const response = await client.call<{ recovered: boolean }>("GET", "/rate-limited");
    expect(response.status).toBe(200);
    expect(response.data.recovered).toBe(true);
  });

  test("throws ApiError for non-2xx responses", async () => {
    const client = makeClient();
    const error = await client.call("GET", "/missing").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("throws on malformed JSON and handles empty 204 bodies", async () => {
    const client = makeClient();
    await expect(client.call("GET", "/broken")).rejects.toThrow("Malformed JSON response");
    const empty = await client.call("DELETE", "/empty");
    expect(empty.status).toBe(204);
    expect(empty.data).toBeUndefined();
  });

  test("refuses to run with an already aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = makeClient();
    const error = await client.call("GET", "/projects", { signal: controller.signal }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("aborted");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("validates path parameters from the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getProject");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ projectKey: "default" }).success).toBe(true);
    expect(schema?.safeParse({}).success).toBe(false);
    expect(schema?.safeParse({ projectKey: "default", extra: 1 }).success).toBe(false);
  });

  test("executes the handler against the mock server", async () => {
    const client = makeClient();
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "getEnvironment");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ projectKey: "default", environmentKey: "production" });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("/projects/default/environments/production");
  });

  test("server dispatches by name and reports unknown tools", async () => {
    const serverTools = createMcpServer(makeClient());
    const names = serverTools.listTools().map((entry) => entry.name);
    expect(names.length).toBe(MCP_TOOLS.length);
    const ok = await serverTools.callTool(names[0] ?? "get_root", {});
    expect(ok.isError).toBeUndefined();
    const missing = await serverTools.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });
});
