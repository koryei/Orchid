import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceUsageClient,
  createClient,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  body: string | null;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let boomHits = 0;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body: request.method === "GET" ? null : await request.text(),
      });
      if (url.pathname.includes(":boom")) {
        boomHits += 1;
        if (boomHits === 1) {
          return json({ message: "slow down" }, 429, { "Retry-After": "0" });
        }
        return json({ ok: true, name: url.pathname });
      }
      if (url.pathname.includes("missing")) {
        return json({ error: { message: "not found" } }, 404);
      }
      if (url.pathname.includes(":broken")) {
        return new Response("{not-json", { status: 200 });
      }
      return json({ ok: true, name: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function newClient(overrides: { maxRetries?: number } = {}): ServiceUsageClient {
  return createClient({ baseUrl, maxRetries: overrides.maxRetries ?? 0 });
}

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation of the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(16);
    expect(SDK_ENDPOINTS.some((e) => e.path === "/v1beta1/{name}:enable" && e.method === "POST")).toBe(
      true
    );
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
  });
});

describe("ServiceUsageClient against a local mock server", () => {
  test("lists operations with query parameters", async () => {
    calls.length = 0;
    const result = await newClient().listOperations({ pageSize: 5, filter: "done:true" });
    expect(result).toEqual({ ok: true, name: "/v1beta1/operations" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.pathname).toBe("/v1beta1/operations");
    expect(calls[0]?.search).toBe("?pageSize=5&filter=done%3Atrue");
  });

  test("enables a service with a JSON body and auth header", async () => {
    calls.length = 0;
    const client = createClient({
      baseUrl,
      maxRetries: 0,
      headers: { Authorization: "Bearer test-token" },
    });
    await client.enableService("projects/123/services/serviceusage.googleapis.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.pathname).toBe("/v1beta1/projects/123/services/serviceusage.googleapis.com:enable");
    expect(calls[0]?.authorization).toBe("Bearer test-token");
  });

  test("disables a service through the generic call table", async () => {
    calls.length = 0;
    await newClient().call("serviceusage.services.disable", {
      params: { name: "projects/9/services/compute.googleapis.com" },
      body: { disableDependentServices: true },
    });
    expect(calls[0]?.pathname).toBe("/v1beta1/projects/9/services/compute.googleapis.com:disable");
    expect(calls[0]?.body).toBe(JSON.stringify({ disableDependentServices: true }));
  });

  test("patches a consumer override with updateMask", async () => {
    calls.length = 0;
    await newClient().request("PATCH", "/v1beta1/{name}", {
      params: { name: "projects/1/services/x/consumerQuotaMetrics/m/limits/l/consumerOverrides/o" },
      query: { updateMask: "overrideValue" },
      body: { overrideValue: "10" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.search).toBe("?updateMask=overrideValue");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    calls.length = 0;
    boomHits = 0;
    const client = createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const response = await client.request("GET", "/v1beta1/{name}:boom", { params: { name: "x" } });
    expect(response).toEqual({ ok: true, name: "/v1beta1/x:boom" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 4xx without retrying", async () => {
    calls.length = 0;
    const error = await newClient()
      .request("GET", "/v1beta1/{name}:missing", { params: { name: "x" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects unsafe path parameters and malformed JSON", async () => {
    const client = newClient();
    await expect(
      client.request("GET", "/v1beta1/{name}", { params: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1beta1/{name}", {})).toThrow("Missing required path parameter");
    await expect(
      client.request("GET", "/v1beta1/{name}:broken", { params: { name: "x" } })
    ).rejects.toThrow("Malformed JSON response");
  });
});

describe("semantic MCP server", () => {
  test("generates strict Zod schemas from path parameters", () => {
    const enable = SDK_ENDPOINTS.find((e) => e.path === "/v1beta1/{name}:enable");
    if (!enable) {
      throw new Error("enable endpoint missing");
    }
    const schema = schemaFor(enable);
    expect(schema.safeParse({ name: "projects/1/services/x" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ name: "a", unexpected: 1 }).success).toBe(false);
  });

  test("handlers execute SDK calls and report errors", async () => {
    calls.length = 0;
    const tools = createMcpTools(newClient());
    const listTool = tools.find((tool) => tool.operationId === "serviceusage.services.list");
    if (!listTool) {
      throw new Error("list tool missing");
    }
    const ok = await listTool.handler({ parent: "projects/123", query: { pageSize: 2 } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ ok: true, name: "/v1beta1/projects/123/services" }));
    expect(calls[0]?.search).toBe("?pageSize=2");

    const invalid = await listTool.handler({ parent: "" });
    expect(invalid.isError).toBe(true);

    const failing = await listTool.handler({ parent: "projects/missing" });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("server dispatches by tool name and rejects unknown tools", async () => {
    const server = createMcpServer(newClient());
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi");
    const operations = await server.callTool("operations_list", { query: { pageSize: 1 } });
    expect(operations.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});

describe("tool naming", () => {
  test("derives stable snake_case names from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("services_enable");
    expect(names).toContain("services_consumer_quota_metrics_import_admin_overrides");
  });
});
