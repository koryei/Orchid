import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, toolName } from "../src/mcp";
import { API_PREFIX, ENDPOINT_ROWS } from "../src/endpoints/table";

interface Recorded {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string | null;
  authorization: string | null;
}

const calls: Recorded[] = [];
let failNext = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const PROJECT_PATH = "/deploymentmanager/alpha/projects/demo/global";

function expectedPath(suffix: string): string {
  return `${PROJECT_PATH}${suffix}`;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        body: body.length > 0 ? body : null,
        authorization: request.headers.get("authorization"),
      });
      if (failNext > 0) {
        failNext -= 1;
        return new Response(JSON.stringify({ error: { message: "busy" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("{not-json", { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 0, ...options });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS covers every table row with full OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith(API_PREFIX))).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("deploymentmanager."))).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(ENDPOINT_ROWS.length);
    expect(keys.has(`GET ${API_PREFIX}/deployments/{deployment}/manifests/{manifest}`)).toBe(true);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/types/{type}", { type: "a b/c" })).toBe("/types/a%20b%2Fc");
    expect(() => fillPath("/types/{type}", {})).toThrow("Missing path parameter: type");
    expect(pathParamNames("/deployments/{deployment}/resources/{resource}")).toEqual(["deployment", "resource"]);
  });
});

describe("OrchidClient", () => {
  test("dispatches a GET with path params and query parameters", async () => {
    calls.length = 0;
    const result = await client().call<{ ok: boolean }>("GET", "/types/{type}", {
      pathParams: { project: "demo", type: "base" },
      query: { maxResults: 5, pageToken: "tok", filter: undefined },
    });
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe(expectedPath("/types/base"));
    expect(calls[0]?.query).toEqual({ maxResults: "5", pageToken: "tok" });
  });

  test("sends a JSON body and bearer token for POST operations", async () => {
    calls.length = 0;
    await client({ accessToken: "secret-token" }).call("POST", "/deployments", {
      pathParams: { project: "demo" },
      body: { name: "dep", target: { config: { content: "resources: []" } } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.path).toBe(expectedPath("/deployments"));
    expect(calls[0]?.authorization).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "dep",
      target: { config: { content: "resources: []" } },
    });
  });

  test("adds the API key as the key query parameter", async () => {
    calls.length = 0;
    await client({ apiKey: "api-key" }).call("GET", "/operations", { pathParams: { project: "demo" } });
    expect(calls[0]?.query["key"]).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    calls.length = 0;
    failNext = 1;
    const result = await client({ maxRetries: 2, baseDelayMs: 1 }).call<{ ok: boolean }>("GET", "/types", {
      pathParams: { project: "demo" },
    });
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    calls.length = 0;
    failNext = 5;
    const error = await client({ maxRetries: 1, baseDelayMs: 1 })
      .call("DELETE", "/types/{type}", { pathParams: { project: "demo", type: "base" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { message: "busy" } });
    }
    expect(calls).toHaveLength(2);
    failNext = 0;
  });

  test("rejects malformed JSON on a successful response", async () => {
    const broken = createClient({ baseUrl, maxRetries: 0 });
    const error = await broken
      .call("GET", "/types/broken", { pathParams: { project: "demo" } })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("rejects non-http protocols before fetching", () => {
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/types")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const manifest = MCP_TOOLS.find((tool) => tool.operationId === "deploymentmanager.manifests.get");
    expect(manifest?.inputSchema.safeParse({ project: "p", deployment: "d", manifest: "m" }).success).toBe(true);
    expect(manifest?.inputSchema.safeParse({ project: "p" }).success).toBe(false);
  });

  test("tool handler executes the SDK call with path parameters", async () => {
    calls.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "deploymentmanager.types.get");
    if (!tool) {
      throw new Error("types.get tool missing");
    }
    const result = await tool.handler({ project: "demo", type: "base" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.path).toBe(expectedPath("/types/base"));
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      ok: true,
      path: expectedPath("/types/base"),
      method: "GET",
    });
  });

  test("reports HTTP failures and invalid input as tool errors", async () => {
    failNext = 5;
    const second = createMcpServer(client());
    const failure = await second.callTool(toolName(["GET", "/types", "deploymentmanager.types.list"]), {
      project: "demo",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
    failNext = 0;

    const invalid = await second.callTool("deploymentmanager_types_get", {});
    expect(invalid.isError).toBe(true);

    const unknownTool = await second.callTool("does_not_exist", {});
    expect(unknownTool.isError).toBe(true);
    expect(second.listTools()).toHaveLength(ENDPOINT_ROWS.length);
  });
});
