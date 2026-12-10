import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Application,
  type ApplicationListResult,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.Solutions/applications/read", display: { provider: "Microsoft.Solutions" } }],
};

const APPLICATION: Application = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp",
  kind: "ServiceCatalog",
  location: "East US 2",
  name: "myApp",
  properties: { provisioningState: "Created" },
  type: "Microsoft.Solutions/applications",
};

const APPLICATION_LIST: ApplicationListResult = { value: [APPLICATION] };

const VALID_JIT_BODY = {
  location: "West US",
  properties: {
    applicationResourceId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/a",
    jitAuthorizationPolicies: [{ principalId: "p", roleDefinitionId: "r" }],
    jitSchedulingPolicy: { type: "Once", duration: "PT2H", startTime: "2024-01-01T00:00:00Z" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.Solutions/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}/refreshPermissions"
    );
    expect(keys).toContain("PUT /{applicationId}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Solutions/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationsListBySubscription interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION_LIST));
    const client = createClient({ fetch });
    const result = await client.applicationsListBySubscription({ subscriptionId: "sub id" });
    expect(result).toEqual(APPLICATION_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Solutions/applications");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("applicationsGet sends the bearer token and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg one",
      applicationName: "myApp",
    });
    expect(result).toEqual(APPLICATION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Solutions/applications/myApp"
    );
  });

  test("applicationsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(APPLICATION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "myApp",
      body: APPLICATION,
    });
    expect(result.name).toBe("myApp");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(APPLICATION));
  });

  test("applicationsRefreshPermissions issues POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationsRefreshPermissions({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "myApp",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/refreshPermissions")).toBe(true);
  });

  test("applicationsDeleteById uses the raw id path and tolerates an empty 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const id = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp";
    const result = await client.applicationsDeleteById({ applicationId: id });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(id);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(APPLICATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.applicationsGet({ subscriptionId: "s", resourceGroupName: "rg", applicationName: "a1" })
    ).resolves.toEqual(APPLICATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Solutions/operations")).toThrow("Unsupported protocol");
    expect(() => client.applicationsListBySubscription({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.applicationsDeleteById({ applicationId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.Solutions/operations");
    expect(keys).toContain("PATCH /{applicationId}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("applications_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("applications_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("applications_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      applicationName: "myApp",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("applications_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(APPLICATION_LIST)).fetch }));
    const ok = await server.callTool("applications_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(APPLICATION_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });

  test("applications_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "applications_delete");
    if (!tool) {
      throw new Error("applications_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationName: "myApp",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("jit_requests_create_or_update forwards a schema-valid body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "jit1", properties: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jit_requests_create_or_update");
    if (!tool) {
      throw new Error("jit_requests_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jitRequestName: "jit1",
      body: VALID_JIT_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(VALID_JIT_BODY));
  });

  test("jit_requests_create_or_update rejects a body missing required properties", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "jit1", properties: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jit_requests_create_or_update");
    if (!tool) {
      throw new Error("jit_requests_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jitRequestName: "jit1",
      body: { properties: { applicationResourceId: "/apps/1" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("application_definitions_create_or_update validates the lockLevel enum", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "def1", properties: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_definitions_create_or_update");
    if (!tool) {
      throw new Error("application_definitions_create_or_update tool missing");
    }
    const bad = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationDefinitionName: "def1",
      body: { properties: { lockLevel: "Bogus" } },
    });
    expect(bad.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const good = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      applicationDefinitionName: "def1",
      body: {
        location: "East US 2",
        properties: { lockLevel: "ReadOnly", packageFileUri: "https://example.test/pkg.zip" },
      },
    });
    expect(good.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });
});
