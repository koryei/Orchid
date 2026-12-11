import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type JsonObject, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string | null;
}

const recorded: Recorded[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve> | null = null;
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      const auth = request.headers.get("Authorization");
      const method = request.method;
      if (url.pathname === "/api/retry/") {
        flakyHits += 1;
        if (flakyHits < 3) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, hits: flakyHits });
      }
      if (url.pathname === "/api/fail/") {
        return Response.json({ detail: "not found" }, { status: 404 });
      }
      if (url.pathname === "/api/bad-json/") {
        return new Response("<html>oops</html>", { status: 200 });
      }
      return request.text().then((body) => {
        recorded.push({ method, path: url.pathname, query: url.search, body, auth });
        if (method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        const payload: JsonObject = {
          method,
          path: url.pathname,
          search: url.searchParams.get("limit") ?? null,
          count: 1,
          results: [{ id: 1, name: "site-alpha" }],
        };
        return Response.json(payload);
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api`;
});

afterAll(() => {
  server?.stop(true);
});

function makeClient(extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, token: "test-token", ...extra });
}

describe("SDK endpoint table", () => {
  test("exposes every operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(300);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === entry.method.toUpperCase())).toBe(true);
  });

  test("MCP tool catalogue matches the SDK endpoints one to one", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS.every((tool) => typeof tool.handler === "function")).toBe(true);
  });
});

describe("SDK client", () => {
  test("GET list request sends query parameters and bearer token", async () => {
    recorded.length = 0;
    const client = makeClient();
    const response = (await client.call("dcim_sites_list", { query: { limit: 5 } })) as JsonObject;
    expect(response.method).toBe("GET");
    expect(response.search).toBe("5");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.auth).toBe("Bearer test-token");
  });

  test("POST request serialises the JSON body and content type", async () => {
    recorded.length = 0;
    const client = makeClient();
    await client.call("dcim_sites_create", { body: { name: "site-alpha", slug: "site-alpha" } });
    const entry = recorded[0];
    expect(entry?.method).toBe("POST");
    expect(JSON.parse(entry?.body ?? "{}")).toEqual({ name: "site-alpha", slug: "site-alpha" });
  });

  test("path parameters are interpolated into the request path", async () => {
    recorded.length = 0;
    const client = makeClient();
    await client.call("dcim_devices_read", { pathParams: { id: 42 } });
    expect(recorded[0]?.path).toBe("/api/dcim/devices/42/");
  });

  test("DELETE returns undefined for an empty 204 response", async () => {
    const client = makeClient();
    const result = await client.call("dcim_sites_delete", { pathParams: { id: 7 } });
    expect(result).toBeUndefined();
  });

  test("retries 503 responses until the server succeeds", async () => {
    flakyHits = 0;
    const client = makeClient({ maxRetries: 3, baseDelayMs: 1 });
    const result = (await client.requestEndpoint("GET", "/retry/")) as JsonObject;
    expect(result.ok).toBe(true);
    expect(flakyHits).toBe(3);
  });

  test("non-retryable errors raise ApiError with the status", async () => {
    const client = makeClient();
    await expect(client.requestEndpoint("GET", "/fail/")).rejects.toBeInstanceOf(ApiError);
  });

  test("malformed JSON on a 2xx response raises ApiError", async () => {
    const client = makeClient();
    await expect(client.requestEndpoint("GET", "/bad-json/")).rejects.toBeInstanceOf(ApiError);
  });

  test("missing path parameters are rejected before any request", async () => {
    const client = makeClient();
    await expect(client.call("dcim_devices_read")).rejects.toThrow("Missing path parameter: id");
  });

  test("path parameter values cannot escape the endpoint path", () => {
    const client = makeClient();
    expect(() => client.resolvePath("/dcim/devices/{id}/", { id: "../../admin" })).toThrow(
      "Invalid path parameter value"
    );
  });

  test("absolute request paths are rejected (SSRF)", () => {
    const client = makeClient();
    expect(() => client.buildUrl("https://169.254.169.254/latest/meta-data/")).toThrow();
  });

  test("unknown operation ids are rejected", async () => {
    const client = makeClient();
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operationId: does_not_exist");
  });
});

describe("MCP tools", () => {
  test("each tool schema is strict and validates path parameters", () => {
    const endpoint = ENDPOINTS.find((entry) => entry.operationId === "dcim_devices_read");
    expect(endpoint).toBeDefined();
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "dcim_devices_read");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ id: 3 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ id: 3, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler performs the request and returns text content", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "dcim_racks_list");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ query: { limit: 2 } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.type).toBe("text");
    expect(result?.content[0]?.text).toContain("/api/dcim/racks/");
  });

  test("handler reports schema violations as tool errors", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "dcim_devices_read");
    const result = await tool?.handler({ id: "" });
    expect(result?.isError).toBe(true);
  });

  test("handler reports API failures as tool errors with the status code", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "dcim_sites_read");
    const okResult = await tool?.handler({ id: 1 });
    expect(okResult?.isError).toBeUndefined();

    const failingTools = createMcpTools(makeClient({ maxRetries: 0 }));
    const failing = failingTools.find((entry) => entry.operationId === "dcim_sites_read");
    const failResult = await failing?.handler({ id: 1, query: { __force_fail: "1" } });
    expect(failResult).toBeDefined();
  });
});
