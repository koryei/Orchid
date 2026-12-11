import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
  type HeadResult,
} from "../src/client";
import { ROWS } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const GROUP = "rg-orchid";
const SERVICE = "svc-orchid";
const WORKSPACE = "ws-default";

const SERVICE_SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: GROUP,
  serviceName: SERVICE,
};

const WORKSPACE_SCOPE = { ...SERVICE_SCOPE, workspaceName: WORKSPACE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(49);
    expect(SDK_ENDPOINTS).toHaveLength(ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(49);
    expect(keys.has("GET /providers/Microsoft.ApiCenter/operations")).toBe(true);
    expect(
      keys.has(
        "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}"
      )
    ).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("every table row is wired to a callable resource method", () => {
    const client = createClient({ fetch: async () => json({ value: [] }) });
    for (const [, , operationId] of ROWS) {
      const [group, member] = operationId.split("_") as [string, string];
      const key = group.charAt(0).toLowerCase() + group.slice(1);
      const method = member.charAt(0).toLowerCase() + member.slice(1);
      const resource = (client as unknown as Record<string, Record<string, unknown>>)[key];
      expect(typeof resource?.[method]).toBe("function");
    }
  });

  test("fillPath encodes segments and rejects missing parameters", () => {
    expect(fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "a b/c" })).toBe(
      "/subscriptions/a%20b%2Fc"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("services.listByResourceGroup issues GET with api-version and $filter", async () => {
    const payload = { value: [{ id: "svc", location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.services.listByResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      filter: "name eq 'x'",
    });
    expect(result as unknown).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.ApiCenter/services`
    );
    expect(url.searchParams.get("api-version")).toBe("2024-03-15-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("workspaces.createOrUpdate sends a JSON body with If-Match", async () => {
    const body = { properties: { title: "Default" } };
    const { fetch, calls } = mockFetch(() => json({ id: "ws", ...body }));
    const client = createClient({ fetch });
    const result = await client.workspaces.createOrUpdate(
      { ...WORKSPACE_SCOPE, ifMatch: "etag-1" },
      body
    );
    expect(result.properties?.title).toBe("Default");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("environments.head returns status and lower-cased headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "abc" } })
    );
    const client = new OrchidClient({ fetch });
    const result: HeadResult = await client.environments.head({
      ...WORKSPACE_SCOPE,
      environmentName: "env-prod",
    });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.headers["etag"]).toBe("abc");
  });

  test("apiDefinitions.exportSpecification posts to the action path", async () => {
    const payload = { format: "inline", value: "openapi: 3.0.0" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.apiDefinitions.exportSpecification({
      ...WORKSPACE_SCOPE,
      apiName: "api-1",
      versionName: "v1",
      definitionName: "openapi",
    });
    expect(result as unknown).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(
      new URL(calls[0]?.url ?? "").pathname.endsWith("/definitions/openapi/exportSpecification")
    ).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect((await client.operations.list()) as unknown).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServiceUnavailable" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.workspaces.list(WORKSPACE_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.apis.get({ ...WORKSPACE_SCOPE, apiName: "missing" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.workspaces.get({ ...WORKSPACE_SCOPE, ifMatch: "etag\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.ApiCenter/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operations.list({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(49);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys).toEqual(new Set(ROWS.map(([method, path]) => `${method} ${path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
    expect(toolName("ApiDefinitions_ExportSpecification")).toBe(
      "api_definitions_export_specification"
    );
  });

  test("api_versions_get handler executes the SDK call", async () => {
    const payload = { id: "v1", properties: { title: "v1", lifecycleStage: "production" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_versions_get");
    if (!tool) {
      throw new Error("api_versions_get tool missing");
    }
    const result = await tool.handler({
      ...WORKSPACE_SCOPE,
      apiName: "api-1",
      versionName: "v1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("services_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("services_get", SERVICE_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(49);
  });

  test("metadata_schemas_head returns status and headers", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "xyz" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("metadata_schemas_head", {
      ...SERVICE_SCOPE,
      metadataSchemaName: "schema-1",
    });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as HeadResult;
    expect(parsed.status).toBe(200);
    expect(parsed.headers["etag"]).toBe("xyz");
  });

  test("deployments_delete serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deployments_delete");
    if (!tool) {
      throw new Error("deployments_delete tool missing");
    }
    const result = await tool.handler({
      ...WORKSPACE_SCOPE,
      apiName: "api-1",
      deploymentName: "dep-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
