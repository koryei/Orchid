import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiCenterClient, ApiCenterError, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SLUG = "azure-apicenter-resource-manager-microsoft.apicenter-apicenter-stable-2024-03-01-apicenter";

interface Captured {
  method: string;
  pathname: string;
  search: string;
  body: string;
  contentType: string | null;
  authorization: string | null;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve> | undefined;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body,
        contentType: request.headers.get("content-type"),
        authorization: request.headers.get("authorization"),
      });
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { message: "Resource not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "DELETE") return new Response(null, { status: 204 });
      if (request.method === "HEAD") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/workspaces")) {
        return new Response(JSON.stringify({ value: [{ name: "ws-1" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ id: url.pathname, method: request.method }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
});

afterAll(() => {
  server?.stop(true);
});

const origin = (): string => {
  if (server === undefined) throw new Error("mock server not started");
  return server.url.origin;
};

const makeClient = (): ApiCenterClient =>
  new ApiCenterClient({ baseUrl: origin(), subscriptionId: "sub-1", token: "test-token" });

const lastCaptured = (): Captured => {
  const entry = captured[captured.length - 1];
  if (entry === undefined) throw new Error("no request captured");
  return entry;
};

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}";

describe("endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly once", () => {
    const specPath = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);
    const spec = JSON.parse(fs.readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [specPathKey, operations] of Object.entries(spec.paths)) {
      for (const method of methods) {
        if (operations && typeof operations[method] === "object") {
          expected.push(`${method.toUpperCase()} ${specPathKey}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(actual.length).toBe(new Set(actual).size);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(MCP_TOOLS.length).toBe(expected.length);
  });

  test("every MCP tool has a Zod input schema with safeParse and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("SDK client", () => {
  test("GET resolves path parameters, encodes them and sets api-version", async () => {
    const client = makeClient();
    const response = await client.invoke("Services_Get", {
      pathParams: { resourceGroupName: "rg one", serviceName: "svc-1" },
    });
    expect(response.status).toBe(200);
    const request = lastCaptured();
    expect(request.method).toBe("GET");
    expect(request.pathname).toContain("/subscriptions/sub-1/resourceGroups/rg%20one/");
    expect(request.pathname.endsWith("/services/svc-1")).toBe(true);
    expect(request.search).toContain("api-version=2024-03-01");
    expect(request.authorization).toBe("Bearer test-token");
  });

  test("PUT sends a JSON request body", async () => {
    const client = makeClient();
    await client.invoke("Services_CreateOrUpdate", {
      pathParams: { resourceGroupName: "rg", serviceName: "svc" },
      body: { location: "westus", properties: {} },
    });
    const request = lastCaptured();
    expect(request.method).toBe("PUT");
    expect(request.contentType).toContain("application/json");
    expect(JSON.parse(request.body)).toEqual({ location: "westus", properties: {} });
  });

  test("list operations forward the OData $filter query parameter", async () => {
    const client = makeClient();
    const response = await client.invoke("Workspaces_List", {
      pathParams: { resourceGroupName: "rg", serviceName: "svc" },
      query: { $filter: "kind eq 'development'" },
    });
    expect(response.data).toEqual({ value: [{ name: "ws-1" }] });
    const params = new URLSearchParams(lastCaptured().search);
    expect(params.get("$filter")).toBe("kind eq 'development'");
  });

  test("DELETE returns an empty payload for 204 responses", async () => {
    const client = makeClient();
    const response = await client.invoke("Services_Delete", {
      pathParams: { resourceGroupName: "rg", serviceName: "svc" },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("non-2xx responses throw ApiCenterError with the service message", async () => {
    const client = makeClient();
    let error: unknown;
    try {
      await client.invoke("Services_Get", {
        pathParams: { resourceGroupName: "rg", serviceName: "missing" },
      });
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(ApiCenterError);
    const apiError = error as ApiCenterError;
    expect(apiError.status).toBe(404);
    expect(apiError.message).toBe("Resource not found");
  });

  test("missing path parameters and unknown operations are rejected", async () => {
    const client = makeClient();
    let missingError: unknown;
    try {
      await client.invoke("Services_Get", { pathParams: { resourceGroupName: "rg" } });
    } catch (thrown) {
      missingError = thrown;
    }
    expect(String(missingError)).toContain("serviceName");
    let unknownError: unknown;
    try {
      await client.invoke("Not_An_Operation");
    } catch (thrown) {
      unknownError = thrown;
    }
    expect(String(unknownError)).toContain("Not_An_Operation");
    expect(SERVICE_PATH.includes("{serviceName}")).toBe(true);
  });
});

describe("MCP server", () => {
  test("input schemas require every path parameter and reject unknown keys", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "Apis_Get");
    if (tool === undefined) throw new Error("Apis_Get tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        resourceGroupName: "rg",
        serviceName: "svc",
        workspaceName: "ws",
        apiName: "api",
      }).success,
    ).toBe(true);
    expect(
      tool.inputSchema.safeParse({
        resourceGroupName: "rg",
        serviceName: "svc",
        workspaceName: "ws",
        apiName: "api",
        extra: true,
      }).success,
    ).toBe(false);
  });

  test("handlers execute real requests through the SDK client", async () => {
    const mcp = createMcpServer(makeClient());
    const result = (await mcp.callTool("workspaces_list", {
      resourceGroupName: "rg",
      serviceName: "svc",
    })) as { status: number; data: unknown };
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ value: [{ name: "ws-1" }] });

    const created = (await mcp.callTool("services_create_or_update", {
      resourceGroupName: "rg",
      serviceName: "svc",
      body: { location: "westus" },
    })) as { status: number };
    expect(created.status).toBe(200);
    expect(lastCaptured().method).toBe("PUT");
    expect(mcp.listTools().length).toBe(MCP_TOOLS.length);
  });

  test("unknown tool names are rejected", async () => {
    const mcp = createMcpServer(makeClient());
    let error: unknown;
    try {
      await mcp.callTool("does_not_exist", {});
    } catch (thrown) {
      error = thrown;
    }
    expect(String(error)).toContain("does_not_exist");
  });
});
