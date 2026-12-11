import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiManagementClient, SDK_ENDPOINTS, pathParameters } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Captured {
  method: string;
  url: string;
  body: string;
  contentType: string | null;
}

function startMockServer() {
  const captured: Captured[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      captured.push({
        method: request.method,
        url: url.pathname + url.search,
        body,
        contentType: request.headers.get("content-type"),
      });
      if (url.searchParams.get("flaky") === "1" && captured.length === 1) {
        return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
      }
      return Response.json({ ok: true, path: url.pathname, query: Object.fromEntries(url.searchParams) }, {
        headers: { etag: '"tag-1"' },
      });
    },
  });
  return {
    captured,
    baseUrl: `http://127.0.0.1:${server.port}`,
    stop: () => server.stop(true),
  };
}

function clientFor(baseUrl: string): ApiManagementClient {
  return new ApiManagementClient({
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "svc-1",
    baseUrl,
    token: "token-1",
  });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };

describe("sdk client", () => {
  test("SDK_ENDPOINTS covers every operation in the OpenAPI spec", () => {
    const specPath = join(
      import.meta.dir,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-28.json"
    );
    const spec = JSON.parse(readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected = new Set<string>();
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const method of methods) {
        if (ops[method]) expected.add(`${method.toUpperCase()} ${path}`);
      }
    }
    const actual = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(expected.size).toBeGreaterThan(0);
    for (const key of expected) expect(actual.has(key)).toBe(true);
  });

  test("GET resolves path parameters and appends api-version", async () => {
    const mock = startMockServer();
    try {
      const client = clientFor(mock.baseUrl);
      const response = await client.request("Api_ListByService", {
        query: { $filter: "name eq 'a'", $top: 5 },
      });
      expect(response.status).toBe(200);
      const first = mock.captured[0];
      expect(first?.method).toBe("GET");
      expect(first?.url).toContain(
        "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apis"
      );
      expect(first?.url).toContain("api-version=2022-04-01-preview");
      expect(first?.url).toContain("%24filter=name+eq+%27a%27");
    } finally {
      mock.stop();
    }
  });

  test("PUT sends JSON body and exposes the ETag header", async () => {
    const mock = startMockServer();
    try {
      const client = clientFor(mock.baseUrl);
      const response = await client.request("ApiSchema_CreateOrUpdate", {
        pathParams: { apiId: "api-1", schemaId: "schema-1" },
        body: { properties: { contentType: "application/json" } },
        headers: { "if-match": "*" },
      });
      expect(response.ok).toBe(true);
      expect(response.etag).toBe('"tag-1"');
      const put = mock.captured.find((entry) => entry.method === "PUT");
      expect(put?.contentType).toBe("application/json");
      expect(put?.body).toContain("application/json");
    } finally {
      mock.stop();
    }
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const mock = startMockServer();
    try {
      const client = clientFor(mock.baseUrl);
      const response = await client.request("Api_Get", {
        pathParams: { apiId: "api-1" },
        query: { flaky: 1 },
        maxRetries: 1,
      });
      expect(response.status).toBe(200);
      expect(mock.captured.length).toBe(2);
    } finally {
      mock.stop();
    }
  });

  test("rejects a missing path parameter before issuing a request", () => {
    const client = new ApiManagementClient({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "" });
    expect(() => client.buildUrl("/apis/{apiId}", { pathParams: {} })).toThrow();
    expect(pathParameters("/apis/{apiId}/schemas/{schemaId}")).toEqual(["apiId", "schemaId"]);
  });
});

describe("mcp server", () => {
  test("every MCP tool has a Zod inputSchema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const required = pathParameters(tool.path);
      expect(tool.inputSchema.safeParse(Object.fromEntries(required.map((name) => [name, "x"]))).success).toBe(true);
      expect(tool.inputSchema.safeParse({}).success).toBe(required.length === 0);
    }
  });

  test("callTool invokes the handler and surfaces transport errors", async () => {
    const mock = startMockServer();
    try {
      const server = createMcpServer(clientFor(mock.baseUrl));
      const tools = server.listTools();
      expect(tools.length).toBe(MCP_TOOLS.length);
      const result = await server.callTool("api_get", { ...scope, apiId: "api-9" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toContain("200");
      const invalid = await server.callTool("api_get", { ...scope });
      expect(invalid.isError).toBe(true);
    } finally {
      mock.stop();
    }
  });
});
