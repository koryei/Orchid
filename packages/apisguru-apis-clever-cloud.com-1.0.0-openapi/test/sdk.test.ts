import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { CleverCloudApiError, CleverCloudClient, SDK_ENDPOINTS, buildUrl, encodePathValue } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const calls: RecordedCall[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: await request.text(),
      });
      if (url.pathname.endsWith("/flaky")) {
        return calls.filter((call) => call.path.endsWith("/flaky")).length === 1
          ? new Response(JSON.stringify({ message: "unavailable" }), {
              status: 503,
              headers: { "Content-Type": "application/json", "Retry-After": "0" },
            })
          : Response.json({ recovered: true });
      }
      if (url.pathname.includes("/missing")) {
        return Response.json({ type: "error", id: 404, message: "Not found" }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ method: request.method, path: url.pathname, query: url.search });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/v2`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(extra: { maxRetries?: number } = {}): CleverCloudClient {
  return new CleverCloudClient({
    baseUrl,
    token: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: 1,
    timeoutMs: 5_000,
  });
}

describe("SDK endpoint table", () => {
  test("exposes a deduplicated manifest of every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /self/applications/{appId}/env");
    expect(keys).toContain("PUT /organisations/{id}/applications/{appId}/env/{envName}");
    expect(keys).toContain("GET //openapi");
    expect(keys.length).toBeGreaterThan(300);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
    }
  });
});

describe("CleverCloudClient", () => {
  test("sends an authenticated GET for a templated path", async () => {
    const client = makeClient();
    const result = await client.request<{ path: string }>("GET", "/self/applications/{appId}/env", {
      pathParams: { appId: "app_1" },
      query: { limit: 5, cursor: undefined },
    });
    expect(result.path).toBe("/v2/self/applications/app_1/env");
    const call = calls[calls.length - 1];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer test-token");
    expect(call?.search).toBe("?limit=5");
  });

  test("serializes a JSON body for write operations", async () => {
    const client = makeClient();
    await client.request("POST", "/self/applications", { body: { name: "demo", zone: "par" } });
    const call = calls[calls.length - 1];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "demo", zone: "par" });
  });

  test("tolerates an empty 204 response body", async () => {
    const client = makeClient();
    await expect(
      client.request("DELETE", "/self/applications/{appId}", { pathParams: { appId: "app_1" } })
    ).resolves.toBeUndefined();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const client = makeClient({ maxRetries: 2 });
    const result = await client.request<{ recovered: boolean }>("GET", "/flaky");
    expect(result.recovered).toBe(true);
  });

  test("surfaces a typed error carrying the status and parsed body", async () => {
    const client = makeClient();
    const err = await client.request("GET", "/missing").catch((failure: unknown) => failure);
    expect(err instanceof CleverCloudApiError).toBe(true);
    const apiError = err as CleverCloudApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Not found");
  });

  test("refreshes the bearer token through getToken for every request", async () => {
    let counter = 0;
    const client = new CleverCloudClient({
      baseUrl,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.request("GET", "/self");
    await client.request("GET", "/self");
    const recent = calls.slice(-2);
    expect(recent[0]?.authorization).toBe("Bearer token-1");
    expect(recent[1]?.authorization).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slow = Bun.serve({
      port: 0,
      fetch: async () => {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return Response.json({ ok: true });
      },
    });
    try {
      const client = new CleverCloudClient({ baseUrl: `http://127.0.0.1:${slow.port}`, maxRetries: 0, timeoutMs: 25 });
      const err = await client.request("GET", "/slow").catch((failure: unknown) => failure);
      expect(err instanceof Error).toBe(true);
    } finally {
      slow.stop(true);
    }
  });
});

describe("URL hardening", () => {
  test("encodes path parameters and keeps the configured origin", () => {
    const url = buildUrl("https://api.clever-cloud.com/v2", "/self/applications/{appId}", { appId: "app 1" });
    expect(url).toBe("https://api.clever-cloud.com/v2/self/applications/app%201");
  });

  test("rejects traversal, empty values and non-http protocols", () => {
    expect(() => encodePathValue("")).toThrow();
    expect(() => encodePathValue("../admin")).toThrow();
    expect(() => encodePathValue("a/b")).toThrow();
    expect(() => encodePathValue("a\r\nX-Injected: 1")).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/self")).toThrow();
    expect(() => buildUrl("https://api.clever-cloud.com/v2", "/self/{appId}", {})).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one validator and handler per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("generates a strict schema from the path parameters", () => {
    const tool = MCP_TOOLS.find(
      (candidate) => candidate.method === "DELETE" && candidate.path === "/self/applications/{appId}/env/{envName}"
    );
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ appId: "app_1", envName: "PORT" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ appId: "app_1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ appId: "app_1", envName: "PORT", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ appId: "", envName: "PORT" }).success).toBe(false);
  });

  test("drives the SDK through a tool handler", async () => {
    const client = makeClient();
    const tool = MCP_TOOLS.find(
      (candidate) => candidate.method === "GET" && candidate.path === "/organisations/{id}/credits"
    );
    expect(tool).toBeDefined();
    const result = await callMcpTool(String(tool?.name), { id: "orga_1" }, client);
    expect(result).toEqual({ method: "GET", path: "/v2/organisations/orga_1/credits", query: "" });
  });

  test("forwards the body of a write tool", async () => {
    const client = makeClient();
    const tool = MCP_TOOLS.find((candidate) => candidate.method === "POST" && candidate.path === "/organisations");
    expect(tool).toBeDefined();
    await callMcpTool(String(tool?.name), { body: { name: "Acme", description: "org" } }, client);
    const call = calls[calls.length - 1];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "Acme", description: "org" });
  });

  test("rejects unknown tool names and invalid arguments", async () => {
    const client = makeClient();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
    const tool = MCP_TOOLS_BY_NAME.get("get_self_applications_appId_env");
    expect(tool).toBeDefined();
    await expect(callMcpTool("get_self_applications_appId_env", {}, client)).rejects.toThrow();
  });
});
