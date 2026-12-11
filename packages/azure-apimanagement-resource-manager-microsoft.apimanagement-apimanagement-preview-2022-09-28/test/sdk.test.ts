import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string;
}

const captured: Captured[] = [];
let flakyHits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function specEndpoints(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-28.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
      if (ops[method]) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        body: await request.text(),
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { message: "not found" } }, { status: 404 });
      }
      if (url.pathname.endsWith("/flaky")) {
        flakyHits += 1;
        if (flakyHits < 3) {
          return Response.json({ error: { message: "slow down" } }, { status: 429, headers: { "Retry-After": "0" } });
        }
      }
      return Response.json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function lastCapture(): Captured {
  const entry = captured[captured.length - 1];
  if (entry === undefined) {
    throw new Error("no request captured");
  }
  return entry;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations without duplicates", () => {
    const expected = specEndpoints().sort();
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(actual).toEqual(expected);
    expect(new Set(actual).size).toBe(actual.length);
  });
});

describe("OrchidClient", () => {
  test("invoke fills path parameters, query and api-version", async () => {
    const client = createClient({ baseUrl });
    const result = await client.invoke("Api_ListByService", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      top: 5,
    });
    expect(result).toEqual({
      ok: true,
      method: "GET",
      path: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apis",
    });
    const entry = lastCapture();
    expect(entry.method).toBe("GET");
    expect(entry.search.get("api-version")).toBe("2022-09-01-preview");
    expect(entry.search.get("top")).toBe("5");
  });

  test("call sends a JSON body for write operations", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.call(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        apiId: "api-1",
        body: { properties: { displayName: "Echo" } },
      }
    );
    const entry = lastCapture();
    expect(entry.method).toBe("PUT");
    expect(entry.pathname.endsWith("/apis/api-1")).toBe(true);
    expect(entry.body).toBe(JSON.stringify({ properties: { displayName: "Echo" } }));
  });

  test("missing path parameters are rejected before any request", async () => {
    const client = createClient({ baseUrl });
    await expect(client.invoke("Api_Get", { subscriptionId: "sub-1" })).rejects.toThrow(
      "Missing required path parameter: resourceGroupName"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const client = createClient({ baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await client.call("GET", "/flaky");
    expect(captured.filter((entry) => entry.pathname === "/flaky").length).toBe(3);
  });

  test("surfaces ApiError for non-retryable HTTP failures", async () => {
    const client = createClient({ baseUrl, maxRetries: 0 });
    const error = await client.call("GET", "/missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { message: "not found" } });
    }
  });

  test("rejects non-HTTP base URLs", () => {
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/apis")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    }
  });

  test("tool schema requires the path parameters of its row", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Api_Get");
    if (!tool) {
      throw new Error("Api_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        apiId: "api-1",
      }).success
    ).toBe(true);
  });

  test("handler executes the SDK call through the mock server", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "ApiWiki_Get");
    if (!tool) {
      throw new Error("ApiWiki_Get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiId: "api-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/apis/api-1/wikis/default");
  });

  test("server callTool reports validation and HTTP errors", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("api_get", {});
    expect(invalid.isError).toBe(true);
    const missing = await mcp.callTool("api_get", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiId: "missing",
    });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
