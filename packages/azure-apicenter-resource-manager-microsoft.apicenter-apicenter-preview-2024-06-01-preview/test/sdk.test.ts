import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  workspaceName: "ws-1",
  apiName: "api-1",
  versionName: "v1",
  definitionName: "def-1",
  deploymentName: "dep-1",
  environmentName: "env-1",
  apiSourceName: "src-1",
  metadataSchemaName: "meta-1",
  deletedServiceName: "gone-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(54);
    expect(keys).toContain("GET /providers/Microsoft.ApiCenter/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/importSpecification"
    );
  });

  test("every endpoint declares a non-empty operationId", () => {
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("resolves templated paths and sends api-version plus bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "svc-1", properties: {} }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const service = await client.servicesGet({
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      serviceName: SCOPE.serviceName,
    });
    expect(service).toEqual({ name: "svc-1", properties: {} });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiCenter/services/svc-1");
    expect(url.searchParams.get("api-version")).toBe("2024-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list operations forward the OData filter and decode nextLink payloads", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "ws-1" }], nextLink: "https://management.azure.com/next" })
    );
    const client = createClient({ fetch, apiVersion: "2024-06-01-preview" });
    const result = await client.workspacesList(
      {
        subscriptionId: SCOPE.subscriptionId,
        resourceGroupName: SCOPE.resourceGroupName,
        serviceName: SCOPE.serviceName,
      },
      { filter: "kind eq 'production'" }
    );
    expect(result.value).toEqual([{ name: "ws-1" }]);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiCenter/services/svc-1/workspaces"
    );
    expect(url.searchParams.get("$filter")).toBe("kind eq 'production'");
  });

  test("create-or-update sends a JSON body with the resource payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/services/svc-1" }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { location: "eastus", properties: { restore: false } };
    const created = await client.servicesCreateOrUpdate(
      {
        subscriptionId: SCOPE.subscriptionId,
        resourceGroupName: SCOPE.resourceGroupName,
        serviceName: SCOPE.serviceName,
      },
      payload
    );
    expect(created).toEqual({ id: "/services/svc-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("head requests tolerate an empty body and delete requests decode 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      serviceName: SCOPE.serviceName,
      workspaceName: SCOPE.workspaceName,
      environmentName: SCOPE.environmentName,
    };
    expect(await client.environmentsHead(scope)).toBeUndefined();
    expect(await client.environmentsDelete(scope)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.servicesGet({
        subscriptionId: SCOPE.subscriptionId,
        resourceGroupName: SCOPE.resourceGroupName,
        serviceName: SCOPE.serviceName,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ApiCenter/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    const template = "/subscriptions/{subscriptionId}/services";
    expect(() => safe.resolvePath(template, { subscriptionId: "../escape" })).toThrow("Invalid path parameter");
    expect(() => safe.resolvePath(template, { subscriptionId: "a b" })).toThrow("Invalid path parameter");
    expect(() => safe.resolvePath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
    expect(safe.resolvePath(template, { subscriptionId: "sub-1" })).toBe("/subscriptions/sub-1/services");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.ApiCenter/services/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.ApiCenter/services/read"}]}');
  });

  test("services_get validates path parameters and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("services_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      serviceName: SCOPE.serviceName,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("workspaces_list handler forwards the filter to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workspaces_list", {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      serviceName: SCOPE.serviceName,
      filter: "title eq 'main'",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("title eq 'main'");
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name.endsWith("2024-06-01-preview")).toBe(true);
  });
});
