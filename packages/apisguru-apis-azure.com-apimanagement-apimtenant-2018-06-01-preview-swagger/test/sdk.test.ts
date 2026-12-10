import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AccessInformationContract,
  type FetchLike,
  type OperationResultContract,
} from "../src/client";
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

const ACCESS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tenant/access";
const CONFIGURATION_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tenant/configuration";

const SAMPLE_ACCESS: AccessInformationContract = {
  id: "5600b59375ff190048030003",
  enabled: true,
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
};

const SAMPLE_OPERATION_RESULT: OperationResultContract = {
  id: "5a1af57d2a6d2e0b688d751b",
  status: "Succeeded",
  resultInfo: "The configuration was successfully saved to master.",
};

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    const servicePath =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
    expect(keys).toContain(`GET ${servicePath}/tenant/{accessName}`);
    expect(keys).toContain(`HEAD ${servicePath}/tenant/{accessName}`);
    expect(keys).toContain(`PATCH ${servicePath}/tenant/{accessName}`);
    expect(keys).toContain(`GET ${servicePath}/tenant/{accessName}/git`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{accessName}/git/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{accessName}/git/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{accessName}/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{accessName}/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{configurationName}/deploy`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{configurationName}/save`);
    expect(keys).toContain(`GET ${servicePath}/tenant/{configurationName}/syncState`);
    expect(keys).toContain(`POST ${servicePath}/tenant/{configurationName}/validate`);
  });
});

describe("OrchidClient", () => {
  test("tenantAccessGet builds the template path and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(SAMPLE_ACCESS, 200, { ETag: "AAAAAAAABBBBBBB" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const access = await client.tenantAccessGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
    });
    expect(access.enabled).toBe(true);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ACCESS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("tenantAccessGetEntityTag returns the ETag from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "etag-1" } })
    );
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.tenantAccessGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
    });
    expect(result.etag).toBe("etag-1");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCESS_PATH);
  });

  test("tenantAccessUpdate sends If-Match and the JSON body with PATCH", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.tenantAccessUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
      ifMatch: "*",
      body: { enabled: false },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: false });
  });

  test("tenantAccessGitGet targets the git sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ACCESS));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const access = await client.tenantAccessGitGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
    });
    expect(access.enabled).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCESS_PATH}/git`);
  });

  test("regenerate key operations use POST on their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const scope = {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access" as const,
    };
    await client.tenantAccessGitRegeneratePrimaryKey(scope);
    await client.tenantAccessGitRegenerateSecondaryKey(scope);
    await client.tenantAccessRegeneratePrimaryKey(scope);
    await client.tenantAccessRegenerateSecondaryKey(scope);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${ACCESS_PATH}/git/regeneratePrimaryKey`,
      `${ACCESS_PATH}/git/regenerateSecondaryKey`,
      `${ACCESS_PATH}/regeneratePrimaryKey`,
      `${ACCESS_PATH}/regenerateSecondaryKey`,
    ]);
  });

  test("tenantConfigurationSave posts the branch body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_OPERATION_RESULT));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.tenantConfigurationSave({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      configurationName: "configuration",
      body: { branch: "master", force: true },
    });
    expect(result.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIGURATION_PATH}/save`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "master", force: true });
  });

  test("tenantConfigurationDeploy and Validate both return operation results", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_OPERATION_RESULT, 202));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const scope = {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      configurationName: "configuration" as const,
      body: { branch: "master" },
    };
    await client.tenantConfigurationDeploy(scope);
    await client.tenantConfigurationValidate(scope);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${CONFIGURATION_PATH}/deploy`,
      `${CONFIGURATION_PATH}/validate`,
    ]);
  });

  test("tenantConfigurationGetSyncState returns the sync state", async () => {
    const state = {
      branch: "master",
      commitId: "44c29c27a876372e2ea18d9c381cc493a6a89fc5",
      isExport: true,
      isGitEnabled: true,
      isSynced: false,
    };
    const { fetch, calls } = mockFetch(() => json(state));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.tenantConfigurationGetSyncState({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      configurationName: "configuration",
    });
    expect(result.isSynced).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIGURATION_PATH}/syncState`);
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ACCESS));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "s/1",
    });
    await client.tenantAccessGet({
      resourceGroupName: "rg one",
      serviceName: "svc",
      accessName: "access",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/tenant/access")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_ACCESS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const access = await client.tenantAccessGet({
      resourceGroupName: "rg1",
      serviceName: "svc",
      accessName: "access",
    });
    expect(access.enabled).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .tenantAccessGet({ resourceGroupName: "rg1", serviceName: "svc", accessName: "access" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.tenantAccessGet({ resourceGroupName: "rg1", serviceName: "svc", accessName: "access" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.tenantAccessGet({ resourceGroupName: "rg1", serviceName: "svc", accessName: "access" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.tenantAccessGet(
        { resourceGroupName: "rg1", serviceName: "svc", accessName: "access" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/providers/Microsoft.ApiManagement/operations")).toThrow(
      "Unsupported protocol"
    );

    const { fetch } = mockFetch(() => json(SAMPLE_ACCESS));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.tenantAccessGet({ resourceGroupName: "rg1", serviceName: "svc", accessName: "access" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_ACCESS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_ACCESS);
  });

  test("tenant_access_update handler forwards If-Match and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("tenant_access_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      accessName: "access",
      ifMatch: "*",
      body: { enabled: true },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ updated: true });
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: true });
  });

  test("sync state handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("tenant_configuration_get_sync_state", {
      resourceGroupName: "",
      serviceName: "svc",
      configurationName: "configuration",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_configuration_get_sync_state", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      configurationName: "configuration",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tenant_configuration_save handler returns the operation result", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_OPERATION_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("tenant_configuration_save", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      configurationName: "configuration",
      body: { branch: "master" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_OPERATION_RESULT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIGURATION_PATH}/save`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
