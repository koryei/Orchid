import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  DataCatalogClient,
  ENDPOINTS,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMCPTools,
  handleToolCall,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("authorization") ?? "",
      });
      if (url.pathname.endsWith("/rate-limited")) {
        return json({ error: "slow down" }, 429);
      }
      if (url.pathname.endsWith("/boom")) {
        return new Response("bad gateway", { status: 502 });
      }
      if (request.method === "DELETE") return json({});
      return json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const reset = (): void => {
  recorded.length = 0;
};

describe("SDK client", () => {
  test("exposes every OpenAPI operation in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBe(23);
    const key = (e: { method: string; path: string }) => `${e.method} ${e.path}`;
    const keys = new Set(SDK_ENDPOINTS.map(key));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /v1beta1/catalog:search")).toBe(true);
    expect(keys.has("GET /v1beta1/entries:lookup")).toBe(true);
    expect(keys.has("POST /v1beta1/{resource}:testIamPermissions")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/taxonomies:export")).toBe(true);
  });

  test("substitutes path params, encodes them, and forwards query params", async () => {
    reset();
    const client = new DataCatalogClient({ baseUrl, accessToken: "token-1", retries: 0 });
    const name = "projects/p1/locations/us/taxonomies/t1/policyTags/pt1";
    const response = await client.request("GET", "/v1beta1/{name}", {
      pathParams: { name },
      query: { readMask: "displayName", pageSize: 5, empty: "" },
    });
    expect(response).toEqual({ ok: true, method: "GET", path: `/v1beta1/${name}` });
    expect(recorded.length).toBe(1);
    expect(recorded[0]?.path).toBe(`/v1beta1/${name}`);
    const params = new URLSearchParams(recorded[0]?.query ?? "");
    expect(params.get("readMask")).toBe("displayName");
    expect(params.get("pageSize")).toBe("5");
    expect(params.has("empty")).toBe(false);
    expect(recorded[0]?.authorization).toBe("Bearer token-1");
  });

  test("sends JSON bodies and supports async access token providers", async () => {
    reset();
    let calls = 0;
    const client = new DataCatalogClient({
      baseUrl,
      accessToken: async () => {
        calls += 1;
        return "fresh-token";
      },
      retries: 0,
    });
    await client.request("POST", "/v1beta1/{parent}/taxonomies:import", {
      pathParams: { parent: "projects/p1/locations/us" },
      body: { inlineSource: { taxonomies: [] } },
    });
    expect(calls).toBe(1);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.authorization).toBe("Bearer fresh-token");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ inlineSource: { taxonomies: [] } });
    expect(recorded[0]?.path).toBe("/v1beta1/projects/p1/locations/us/taxonomies:import");
  });

  test("retries 429 responses and surfaces ApiError after retries are exhausted", async () => {
    reset();
    const retrying = new DataCatalogClient({ baseUrl, retries: 1, retryDelayMs: 1 });
    const ok = await retrying.request("GET", "/v1beta1/entries:lookup");
    expect(ok).toEqual({ ok: true, method: "GET", path: "/v1beta1/entries:lookup" });
    expect(recorded.length).toBe(1);

    const failing = new DataCatalogClient({ baseUrl, retries: 1, retryDelayMs: 1 });
    let caught: unknown;
    try {
      await failing.request("GET", "/v1beta1/rate-limited");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(429);
    expect(recorded.filter((r) => r.path === "/v1beta1/rate-limited").length).toBe(2);

    const boom = new DataCatalogClient({ baseUrl, retries: 0 });
    await expect(boom.request("GET", "/v1beta1/boom")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing path parameters and honours AbortSignal", async () => {
    const client = new DataCatalogClient({ baseUrl, retries: 0 });
    await expect(client.request("GET", "/v1beta1/{name}")).rejects.toThrow("missing path parameter: name");

    reset();
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.request("GET", "/v1beta1/entries:lookup", { signal: controller.signal })
    ).rejects.toBeDefined();
  });
});

describe("MCP server", () => {
  test("exports one tool per endpoint with a real Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("generates schemas from path parameters and rejects invalid args", async () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "datacatalog.projects.locations.taxonomies.policyTags.get");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ name: "projects/p1/locations/us/taxonomies/t1/policyTags/pt1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: 42 }).success).toBe(false);

    const invalid = await tool.handler({});
    expect(invalid.isError).toBe(true);
  });

  test("handlers execute the SDK call against the mock server", async () => {
    reset();
    const tools = createMCPTools({ baseUrl, accessToken: "mcp-token" });
    const tool = tools.find((t) => t.operationId === "datacatalog.projects.locations.entryGroups.entries.list");
    expect(tool).toBeDefined();
    if (!tool) return;
    const out = await tool.handler({
      parent: "projects/p1/locations/us/entryGroups/eg1",
      pageSize: 10,
    });
    expect(out.isError).toBeUndefined();
    expect(out.content[0]?.type).toBe("text");
    expect(JSON.parse(out.content[0]?.text ?? "{}")).toEqual({
      ok: true,
      method: "GET",
      path: "/v1beta1/projects/p1/locations/us/entryGroups/eg1/entries",
    });
    expect(recorded[0]?.authorization).toBe("Bearer mcp-token");
  });

  test("handleToolCall dispatches by name and reports unknown tools", async () => {
    reset();
    const tools = createMCPTools({ baseUrl, retries: 0 } as never);
    const search = tools.find((t) => t.operationId === "datacatalog.catalog.search");
    expect(search).toBeDefined();
    if (!search) return;
    const out = await handleToolCall(search.name, { body: { query: "x" } }, tools);
    expect(out.isError).toBeUndefined();
    expect(recorded[0]?.method).toBe("POST");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ query: "x" });

    const unknown = await handleToolCall("nope", {}, tools);
    expect(unknown.isError).toBe(true);
  });

  test("default MCP_TOOLS uses the public Data Catalog base URL", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "datacatalog.entries.lookup");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/v1beta1/entries:lookup");
  });
});
