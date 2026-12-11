import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  buildUrl,
  endpointByOperationId,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, schemaForRow, toolNameFromOperationId } from "../src/mcp";
import { API_BASE_PATH, ENDPOINT_TABLE, rowPath } from "../src/endpoints";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

interface MockServer {
  baseUrl: string;
  calls: RecordedCall[];
  stop: () => void;
}

const servers: MockServer[] = [];

function startServer(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: new Headers(request.headers),
        body: await request.text(),
      };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(baseUrl: string, extra: { maxRetries?: number; baseDelayMs?: number } = {}): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl,
    token: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SERVICE_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

const PATH_PARAMS = { ...SERVICE_PARAMS, workspaceId: "ws-1" };

const WORKSPACES_TEMPLATE = `${API_BASE_PATH}/workspaces`;
const WORKSPACES_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/workspaces";

describe("endpoint table", () => {
  test("describes every operation exactly once with a fully formed row", () => {
    expect(ENDPOINT_TABLE.length).toBeGreaterThan(100);
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.method).toMatch(/^(GET|POST|PUT|PATCH|DELETE|HEAD)$/);
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toBe(true);
      expect(ep.operationId.length).toBeGreaterThan(0);
    }
  });

  test("contains the workspace, product link and export operations", () => {
    expect(OPERATION_IDS.get(`GET ${WORKSPACES_TEMPLATE}`)).toBe("Workspace_ListByService");
    expect(endpointByOperationId("WorkspaceProductApiLink_Delete")?.[0]).toBe("DELETE");
    expect(endpointByOperationId("WorkspaceApiExport_Get")?.[1]).toBe("/workspaces/{workspaceId}/apis/{apiId}?export=true");
    expect(endpointByOperationId("does_not_exist")).toBeUndefined();
  });
});

describe("ApiManagementClient", () => {
  test("sends a bearer-authenticated GET with the default api-version", async () => {
    const server = startServer(() => jsonResponse(200, { value: [{ name: "ws-1" }] }));
    const client = makeClient(server.baseUrl);
    const result = await client.call<{ value: Array<{ name: string }> }>("Workspace_ListByService", {
      pathParams: SERVICE_PARAMS,
    });
    expect(result.value[0]?.name).toBe("ws-1");
    expect(server.calls).toHaveLength(1);
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
    const url = new URL(String(call?.url));
    expect(url.pathname).toBe(WORKSPACES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("interpolates every path parameter and forwards a JSON body", async () => {
    const server = startServer(() => jsonResponse(200, { id: "ws-1", name: "renamed" }));
    const client = makeClient(server.baseUrl);
    const body = { properties: { displayName: "renamed" } };
    const result = await client.call<{ id: string }>("Workspace_Update", {
      pathParams: PATH_PARAMS,
      query: { $filter: "displayName eq 'x'" },
      body,
    });
    expect(result.id).toBe("ws-1");
    const call = server.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual(body);
    const url = new URL(String(call?.url));
    expect(url.pathname).toBe(`${WORKSPACES_PATH}/ws-1`);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'x'");
  });

  test("keeps the literal query suffix of the export operation", async () => {
    const server = startServer(() => jsonResponse(200, { link: "https://blob" }));
    const client = makeClient(server.baseUrl);
    await client.call("WorkspaceApiExport_Get", {
      pathParams: { ...PATH_PARAMS, apiId: "api-1" },
      query: { format: "swagger-link" },
    });
    const url = new URL(String(server.calls[0]?.url));
    expect(url.pathname).toBe(`${WORKSPACES_PATH}/ws-1/apis/api-1`);
    expect(url.searchParams.get("export")).toBe("true");
    expect(url.searchParams.get("format")).toBe("swagger-link");
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const server = startServer((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(server.baseUrl, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("Workspace_ListByService", { pathParams: SERVICE_PARAMS });
    expect(result.ok).toBe(true);
    expect(server.calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const server = startServer(() => jsonResponse(404, { error: { code: "NotFound", message: "Workspace not found" } }));
    const client = makeClient(server.baseUrl);
    const caught = await client.call("Workspace_Get", { pathParams: PATH_PARAMS }).catch((err: unknown) => err);
    expect(caught instanceof ApiManagementError).toBe(true);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("NotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const server = startServer(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.call("Workspace_ListByService", { pathParams: SERVICE_PARAMS });
    await client.call("Workspace_ListByService", { pathParams: SERVICE_PARAMS });
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and drops undefined query values", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/workspaces/{workspaceId}",
      { workspaceId: "ws 1" },
      { $top: 10, $skip: undefined }
    );
    expect(url).toBe("https://management.azure.com/workspaces/ws%201?%24top=10");
  });

  test("rejects path traversal, missing parameters and non-http protocols", () => {
    expect(() => buildUrl("https://management.azure.com", "/workspaces/{workspaceId}", { workspaceId: "../../secret" })).toThrow();
    expect(() => buildUrl("https://management.azure.com", "/workspaces/{workspaceId}", {})).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/workspaces")).toThrow();
  });

  test("never emits CR or LF from query values", () => {
    const url = buildUrl("https://management.azure.com", "/workspaces", undefined, { $filter: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one schema-backed tool per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("generates path parameters from the row template", () => {
    const row = endpointByOperationId("WorkspaceApiPolicy_Delete");
    expect(row).toBeDefined();
    if (!row) {
      return;
    }
    const schema = schemaForRow(row);
    expect(schema.safeParse({ ...PATH_PARAMS, apiId: "api-1", policyId: "policy" }).success).toBe(true);
    expect(schema.safeParse({ ...PATH_PARAMS, apiId: "api-1" }).success).toBe(false);
    expect(schema.safeParse({ ...PATH_PARAMS, apiId: "api-1", policyId: "p", extra: 1 }).success).toBe(false);
  });

  test("maps operation ids to stable snake_case tool names", () => {
    expect(toolNameFromOperationId("WorkspaceNotificationRecipientUser_ListByNotification")).toBe(
      "workspace_notification_recipient_user_list_by_notification"
    );
    const listRow = endpointByOperationId("Workspace_ListByService");
    expect(listRow).toBeDefined();
    if (listRow) {
      expect(MCP_TOOLS_BY_NAME.get("workspace_list_by_service")?.path).toBe(rowPath(listRow));
    }
  });

  test("workspace_list_by_service handler reaches the SDK client", async () => {
    const server = startServer(() => jsonResponse(200, { value: [{ name: "ws-1" }] }));
    const client = makeClient(server.baseUrl);
    const result = await callMcpTool("workspace_list_by_service", { ...SERVICE_PARAMS }, client);
    expect(result).toEqual({ value: [{ name: "ws-1" }] });
    expect(server.calls).toHaveLength(1);
    expect(new URL(String(server.calls[0]?.url)).pathname).toBe(WORKSPACES_PATH);
  });

  test("workspace_create_or_update handler forwards the body", async () => {
    const server = startServer(() => jsonResponse(200, { id: "ws-1" }));
    const client = makeClient(server.baseUrl);
    const body = { properties: { displayName: "demo" } };
    const result = await callMcpTool("workspace_create_or_update", { ...PATH_PARAMS, body }, client);
    expect(result).toEqual({ id: "ws-1" });
    expect(server.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(server.calls[0]?.body))).toEqual(body);
  });

  test("rejects unknown tools and invalid arguments", async () => {
    const server = startServer(() => jsonResponse(200, {}));
    const client = makeClient(server.baseUrl);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
    await expect(callMcpTool("workspace_get", {}, client)).rejects.toThrow();
    expect(server.calls).toHaveLength(0);
  });
});
