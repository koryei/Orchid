import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildPath,
  buildQuery,
  createClient,
  createMcpServer,
  getTool,
  queryParamsOf,
  requiredPathParams,
} from "../src/index.ts";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  body: string;
  retryAfter: string | null;
}

const recorded: Recorded[] = [];
let attempts = 0;

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    recorded.push({
      method: request.method,
      path: url.pathname,
      query: url.search,
      auth: request.headers.get("authorization"),
      body: "",
      retryAfter: null,
    });
    if (url.pathname === "/targets/") {
      if (request.method === "POST") {
        return Response.json({ id: "created-1", name: "demo" }, { status: 201 });
      }
      return Response.json({ count: 1, page: 1, results: [{ id: "t-1", name: "demo" }] });
    }
    if (url.pathname === "/targets/t-1/findings/") {
      return Response.json({ count: 2, results: [{ id: 1 }, { id: 2 }] });
    }
    if (url.pathname === "/throttled/") {
      attempts += 1;
      if (attempts === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === "/broken/") {
      return new Response("{oops", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/missing/") {
      return Response.json({ detail: "Not found." }, { status: 404 });
    }
    return Response.json({ path: url.pathname, method: request.method, query: url.search });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

beforeAll(() => {
  recorded.length = 0;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK surface", () => {
  test("exposes the full endpoint manifest with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      expect(methods.has(method)).toBe(true);
    }
  });

  test("buildPath encodes parameters and rejects missing ones", () => {
    expect(buildPath("/targets/{target_id}/assets/{id}/", { target_id: "a b", id: 7 })).toBe(
      "/targets/a%20b/assets/7/"
    );
    expect(() => buildPath("/targets/{target_id}/", {})).toThrow("missing path parameter");
  });

  test("buildQuery serializes arrays and skips empty values", () => {
    const params = queryParamsOf("GET", "/targets/{target_id}/findings/");
    const query = buildQuery(params, { page: 2, label: ["a", "b"], search: "" });
    expect(query).toBe("?page=2&label=a&label=b");
  });

  test("requiredPathParams reports the template parameters", () => {
    expect(requiredPathParams("get_target_asset")).toEqual(["target_id", "id"]);
    expect(requiredPathParams("get_account")).toEqual([]);
  });
});

describe("SDK requests", () => {
  test("GET sends the JWT header and returns parsed JSON", async () => {
    const client = createClient({ baseUrl, token: "secret-token" });
    const response = await client.call<{ count: number }>("get_targets", { query: { page: 1 } });
    expect(response.status).toBe(200);
    expect(response.data.count).toBe(1);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/targets/");
    expect(last?.query).toBe("?page=1");
    expect(last?.auth).toBe("JWT secret-token");
  });

  test("POST serializes the JSON body", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call<{ id: string }>("post_targets", { body: { name: "demo" } });
    expect(response.status).toBe(201);
    expect(response.data.id).toBe("created-1");
  });

  test("path parameters are interpolated into the URL", async () => {
    const client = createClient({ baseUrl });
    const response = await client.call<{ count: number }>("get_target_findings", {
      pathParams: { target_id: "t-1" },
      query: { page: 1 },
    });
    expect(response.data.count).toBe(2);
    expect(recorded[recorded.length - 1]?.path).toBe("/targets/t-1/findings/");
  });

  test("unknown operation ids are rejected", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("does_not_exist")).rejects.toThrow("unknown operationId");
  });
});

describe("resilience", () => {
  test("retries a 429 honoring Retry-After", async () => {
    attempts = 0;
    const client = createClient({ baseUrl, retries: 1, retryDelayMs: 1 });
    const response = await client.request<{ ok: boolean }>("GET", "/throttled/");
    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(attempts).toBe(2);
  });

  test("malformed JSON falls back to raw text", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request<string>("GET", "/broken/");
    expect(response.data).toBe("{oops");
  });

  test("error statuses are surfaced without throwing", async () => {
    const client = createClient({ baseUrl });
    const response = await client.request("GET", "/missing/");
    expect(response.ok).toBe(false);
    expect(response.status).toBe(404);
  });
});

describe("MCP server", () => {
  test("every tool has a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });

  test("generated schemas enforce required path parameters", () => {
    const tool = getTool("get_target_asset");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ target_id: "t-1", id: "a-1" }).success).toBe(true);
  });

  test("tool handlers execute real HTTP calls through the SDK client", async () => {
    const mcp = createMcpServer({ baseUrl, token: "tok" });
    const response = await mcp.call("get_target_findings", { target_id: "t-1", query: { page: 3 } });
    expect(response.status).toBe(200);
    const last = recorded[recorded.length - 1];
    expect(last?.path).toBe("/targets/t-1/findings/");
    expect(last?.query).toBe("?page=3");
    expect(last?.auth).toBe("JWT tok");
  });

  test("tool handlers reject invalid input", async () => {
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.call("get_target_asset", {})).rejects.toBeInstanceOf(ApiError);
  });
});
