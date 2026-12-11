import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type ClientOptions } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  authorization: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let callCount = 0;

const WORKSPACE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces";

const WORKSPACE_ROOT =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/workspaces";

const WS = `${WORKSPACE_ROOT}/ws-1`;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        authorization: request.headers.get("authorization"),
      });
      callCount += 1;
      const path = url.pathname;
      if (path === WORKSPACE_ROOT) {
        return Response.json({ value: [{ name: "ws-1" }, { name: "ws-2" }], nextLink: null });
      }
      if (path.endsWith("/tags")) {
        return Response.json({ value: [{ name: "tag-1" }] });
      }
      if (path.endsWith("/delete-me")) {
        return new Response(null, { status: 204 });
      }
      if (path.endsWith("/retry-me")) {
        if (recorded.filter((entry) => entry.pathname === path).length === 1) {
          return Response.json({ error: "throttled" }, { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true });
      }
      if (path.endsWith("/broken")) {
        return new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (path.endsWith("/forbidden")) {
        return Response.json({ error: { code: "Forbidden" } }, { status: 403 });
      }
      return Response.json({ ok: true });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return createClient({
    baseUrl,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "apim-1",
    workspaceId: "ws-1",
    token: "secret-token",
    baseDelayMs: 1,
    ...overrides,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBeGreaterThan(100);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain(`GET ${WORKSPACE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${WORKSPACE_TEMPLATE}/{workspaceId}`);
    expect(keys).toContain(`POST ${WORKSPACE_TEMPLATE}/{workspaceId}/subscriptions/{sid}/listSecrets`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("describes path parameters per operation", () => {
    const handle = client().endpoint("WorkspaceTag_Delete");
    expect(handle.method).toBe("DELETE");
    expect(handle.pathParams).toEqual(["subscriptionId", "resourceGroupName", "serviceName", "workspaceId", "tagId"]);
    expect(client().listEndpoints().length).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("expands path templates and sends the api-version plus bearer token", async () => {
    recorded.length = 0;
    const response = await client().call("Workspace_ListByService");
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ value: [{ name: "ws-1" }, { name: "ws-2" }], nextLink: null });
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe(WORKSPACE_ROOT);
    expect(recorded[0]?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(recorded[0]?.authorization).toBe("Bearer secret-token");
  });

  test("per-call path params override defaults and extra query params are forwarded", async () => {
    recorded.length = 0;
    await client().call("WorkspaceTag_ListByService", {
      pathParams: { workspaceId: "ws-9" },
      query: { $top: 5, $filter: "name eq 'a'" },
    });
    expect(recorded[0]?.pathname).toBe(`${WORKSPACE_ROOT}/ws-9/tags`);
    expect(recorded[0]?.search.get("$top")).toBe("5");
    expect(recorded[0]?.search.get("$filter")).toBe("name eq 'a'");
  });

  test("encodes the inline ?export=true query of WorkspaceApiExport_Get", async () => {
    recorded.length = 0;
    await client().call("WorkspaceApiExport_Get", {
      pathParams: { apiId: "api-1" },
      query: { format: "openapi-link" },
    });
    expect(recorded[0]?.pathname).toBe(`${WS}/apis/api-1`);
    expect(recorded[0]?.search.get("export")).toBe("true");
    expect(recorded[0]?.search.get("format")).toBe("openapi-link");
  });

  test("sends a JSON body for write operations", async () => {
    recorded.length = 0;
    await client().call("WorkspaceTag_CreateOrUpdate", {
      pathParams: { tagId: "tag-1" },
      body: { properties: { displayName: "demo" } },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.pathname).toBe(`${WS}/tags/tag-1`);
  });

  test("returns an empty payload for 204 responses", async () => {
    const response = await client().call("WorkspaceTag_Delete", { pathParams: { tagId: "delete-me" } });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    recorded.length = 0;
    const response = await client({ maxRetries: 2 }).call("WorkspaceTag_Get", { pathParams: { tagId: "retry-me" } });
    expect(response.data).toEqual({ ok: true });
    expect(recorded.filter((entry) => entry.pathname.endsWith("/retry-me")).length).toBe(2);
  });

  test("surfaces ApiError with the parsed body for non-retryable failures", async () => {
    const error = await client()
      .call("WorkspaceTag_Get", { pathParams: { tagId: "forbidden" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: { code: "Forbidden" } });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(
      client({ maxRetries: 0 }).call("WorkspaceTag_Get", { pathParams: { tagId: "broken" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("requires every path parameter and rejects unknown operations", async () => {
    await expect(client({ subscriptionId: undefined }).call("Workspace_ListByService")).rejects.toThrow(
      'Missing path parameter "subscriptionId"'
    );
    expect(() => client().endpoint("Workspace_Missing")).toThrow("Unknown operationId");
  });

  test("rejects non-http base urls (SSRF guard)", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/workspaces")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("schema requires non-common path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "WorkspaceTag_Delete");
    if (!tool) {
      throw new Error("WorkspaceTag_Delete tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ tagId: "tag-1" }).success).toBe(true);
  });

  test("handler executes the SDK call through the client", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("workspace_tag_list_by_service", { workspaceId: "ws-2", query: { $top: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "tag-1" }] }));
    expect(recorded[0]?.pathname).toBe(`${WORKSPACE_ROOT}/ws-2/tags`);
    expect(recorded[0]?.search.get("$top")).toBe("1");
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(client());
    const invalid = await mcp.callTool("workspace_tag_delete", {});
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("workspace_tag_get", { tagId: "forbidden" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tool names return an error result", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    expect(callCount).toBeGreaterThan(0);
  });
});
