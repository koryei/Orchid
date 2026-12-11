import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type ClientOptions } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/retry-once")) {
        const seen = calls.filter((call) => call.pathname === url.pathname).length;
        if (seen === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
      }
      if (url.pathname.endsWith("/broken-json")) {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname.includes("documents")) {
        return new Response(JSON.stringify({ error: { code: 404, message: "missing" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ name: url.pathname, search: url.search }), {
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

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 0, baseDelayMs: 1, ...overrides });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(60);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("POST /v2beta1/{session}:detectIntent");
    expect(keys).toContain("GET /v2beta1/{name}/locations");
    expect(keys).toContain("DELETE /v2beta1/{name}");
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and sends query parameters", async () => {
    const sdk = client();
    const result = await sdk.call("dialogflow.projects.locations.list", {
      path: { name: "projects/demo" },
      query: { pageSize: 5, filter: "displayName=tokyo" },
    });
    expect(result).toEqual({
      name: "/v2beta1/projects/demo/locations",
      search: "?pageSize=5&filter=displayName%3Dtokyo",
    });
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe("/v2beta1/projects/demo/locations");
  });

  test("sends JSON bodies for POST operations with bearer auth", async () => {
    const sdk = client({ accessToken: "secret-token" });
    await sdk.call("dialogflow.projects.locations.agent.sessions.detectIntent", {
      path: { session: "projects/demo/agent/sessions/abc" },
      body: { queryInput: { text: { text: "hello", languageCode: "en" } } },
    });
    const last = calls[calls.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.pathname).toBe("/v2beta1/projects/demo/agent/sessions/abc:detectIntent");
    expect(last?.authorization).toBe("Bearer secret-token");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({
      queryInput: { text: { text: "hello", languageCode: "en" } },
    });
  });

  test("rejects missing path parameters and CRLF injection", async () => {
    const sdk = client();
    await expect(sdk.call("dialogflow.projects.locations.list", {})).rejects.toThrow(
      "Missing path parameter: name"
    );
    await expect(
      sdk.call("dialogflow.projects.locations.list", { path: { name: "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in path parameter");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const sdk = client({ maxRetries: 2 });
    const before = calls.filter((call) => call.pathname.endsWith("/retry-once")).length;
    const result = await sdk.request(
      { method: "GET", path: "/retry-once", operationId: "retryOnce" },
      {}
    );
    expect(result).toEqual({ name: "/retry-once", search: "" });
    const after = calls.filter((call) => call.pathname.endsWith("/retry-once")).length;
    expect(after - before).toBe(2);
  });

  test("surfaces non-retryable HTTP failures as ApiError", async () => {
    const sdk = client({ maxRetries: 3 });
    const error = await sdk
      .call("dialogflow.projects.locations.knowledgeBases.documents.delete", {
        path: { name: "projects/demo/locations/global/knowledgeBases/kb/documents/doc" },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: 404, message: "missing" } });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const sdk = client();
    await expect(
      sdk.request({ method: "GET", path: "/broken-json", operationId: "brokenJson" }, {})
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks non-http protocols, absolute URLs and traversal", () => {
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2beta1")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client().buildUrl("https://evil.test/steal")).toThrow("Absolute URL not allowed");
    expect(() => client().expandPath("/v2beta1/{name}", { name: "../../etc/passwd" })).toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const detect = MCP_TOOLS.find(
      (tool) => tool.operationId === "dialogflow.projects.locations.agent.sessions.detectIntent"
    );
    expect(detect?.inputSchema.safeParse({ path: { session: "s" } }).success).toBe(true);
    expect(detect?.inputSchema.safeParse({ path: {} }).success).toBe(false);
  });

  test("handlers execute the SDK call and report failures as tool errors", async () => {
    const server = createMcpServer(client());
    const tools = createMcpTools(client());
    const list = tools.find((tool) => tool.operationId === "dialogflow.projects.locations.list");
    if (!list) {
      throw new Error("list tool missing");
    }
    const ok = await list.handler({ path: { name: "projects/demo" } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("/v2beta1/projects/demo/locations");

    const failed = await server.callTool(
      "dialogflow_projects_locations_knowledgeBases_documents_delete",
      { path: { name: "projects/demo/locations/global/knowledgeBases/kb/documents/doc" } }
    );
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("404:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
