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
  body: string | null;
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const TEMPLATE_TENANT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";
const TEMPLATE_ACCESS = `${TEMPLATE_TENANT}/{accessName}`;
const TEMPLATE_ACCESS_GIT = `${TEMPLATE_ACCESS}/git`;
const TEMPLATE_CONFIG = `${TEMPLATE_TENANT}/{configurationName}`;
const TENANT_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/tenant`;
const ACCESS_PATH = `${TENANT_PATH}/access`;
const ACCESS_GIT_PATH = `${ACCESS_PATH}/git`;
const CONFIG_PATH = `${TENANT_PATH}/configuration`;

const ACCESS: AccessInformationContract = {
  enabled: true,
  id: "5600b59375ff190048030003",
  primaryKey: "primary",
  secondaryKey: "secondary",
};

const SYNC_STATE = {
  branch: "master",
  commitId: "44c29c27a876372e2ea18d9c381cc493a6a89fc5",
  configurationChangeDate: "2017-06-03T00:41:30.9670873Z",
  isExport: true,
  isGitEnabled: true,
  isSynced: false,
  syncDate: "2016-10-24T19:17:14.3641403Z",
};

const OPERATION: OperationResultContract = {
  id: "5a1af57d2a6d2e0b688d751b",
  resultInfo: "The configuration was successfully saved to master as commit cdb6878.",
  started: "2017-11-26T17:10:21.957Z",
  status: "Succeeded",
  updated: "2017-11-26T17:10:36.06Z",
};

const serviceParams = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_ACCESS}`,
      `PATCH ${TEMPLATE_ACCESS}`,
      `GET ${TEMPLATE_ACCESS_GIT}`,
      `POST ${TEMPLATE_ACCESS_GIT}/regeneratePrimaryKey`,
      `POST ${TEMPLATE_ACCESS_GIT}/regenerateSecondaryKey`,
      `POST ${TEMPLATE_ACCESS}/regeneratePrimaryKey`,
      `POST ${TEMPLATE_ACCESS}/regenerateSecondaryKey`,
      `POST ${TEMPLATE_CONFIG}/deploy`,
      `POST ${TEMPLATE_CONFIG}/save`,
      `GET ${TEMPLATE_CONFIG}/syncState`,
      `POST ${TEMPLATE_CONFIG}/validate`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("getTenantAccess hits the access path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getTenantAccess({ ...serviceParams, accessName: "access" });
    expect(result.enabled).toBe(true);
    expect(result.primaryKey).toBe("primary");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ACCESS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateTenantAccess sends PATCH with If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const result = await client.updateTenantAccess(
      { ...serviceParams, accessName: "access", etag: "*" },
      { enabled: false }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").enabled).toBe(false);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCESS_PATH);
  });

  test("getTenantAccessGit reads the git access configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS));
    const client = new OrchidClient({ fetch });
    const result = await client.getTenantAccessGit({ ...serviceParams, accessName: "access" });
    expect(result.secondaryKey).toBe("secondary");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCESS_GIT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("regenerate key operations POST to their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const params = { ...serviceParams, accessName: "access" as const };
    await client.regenerateGitPrimaryKey(params);
    await client.regenerateGitSecondaryKey(params);
    await client.regeneratePrimaryKey(params);
    await client.regenerateSecondaryKey(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${ACCESS_GIT_PATH}/regeneratePrimaryKey`,
      `${ACCESS_GIT_PATH}/regenerateSecondaryKey`,
      `${ACCESS_PATH}/regeneratePrimaryKey`,
      `${ACCESS_PATH}/regenerateSecondaryKey`,
    ]);
  });

  test("deployConfiguration posts the branch payload", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.deployConfiguration(
      { ...serviceParams, configurationName: "configuration" },
      { branch: "master", force: true }
    );
    expect(result.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIG_PATH}/deploy`);
    expect(JSON.parse(calls[0]?.body ?? "{}").branch).toBe("master");
  });

  test("saveConfiguration posts to save and returns the operation result", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const result = await client.saveConfiguration(
      { ...serviceParams, configurationName: "configuration" },
      { branch: "master" }
    );
    expect(result.id).toBe("5a1af57d2a6d2e0b688d751b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIG_PATH}/save`);
  });

  test("getSyncState reads the sync state and validateConfiguration posts", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SYNC_STATE) : json(OPERATION)
    );
    const client = new OrchidClient({ fetch });
    const params = { ...serviceParams, configurationName: "configuration" as const };
    const state = await client.getSyncState(params);
    expect(state.isGitEnabled).toBe(true);
    expect(state.branch).toBe("master");
    const validated = await client.validateConfiguration(params, { branch: "master" });
    expect(validated.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIG_PATH}/syncState`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CONFIG_PATH}/validate`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(ACCESS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTenantAccess({ ...serviceParams, accessName: "access" });
    expect(result).toEqual(ACCESS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getTenantAccess({ ...serviceParams, accessName: "access" })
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getTenantAccess({ ...serviceParams, accessName: "access" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getTenantAccess({ ...serviceParams, accessName: "access" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and invalid service names", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getTenantAccess({ subscriptionId: SUB, resourceGroupName: "../other", serviceName: SERVICE, accessName: "access" })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.getTenantAccess({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-", accessName: "access" })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.getTenantAccess({ ...serviceParams, accessName: "access" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getTenantAccess({ ...serviceParams, accessName: "access" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get access tool executes the SDK call through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_tenant_access_get");
    if (!tool) {
      throw new Error("access get tool missing");
    }
    const result = await tool.handler({ ...serviceParams, accessName: "access" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").enabled).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCESS_PATH);
  });

  test("update access tool passes the body and If-Match through", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_tenant_access_update", {
      ...serviceParams,
      accessName: "access",
      ifMatch: "*",
      body: { enabled: true },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").updated).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("configuration tools execute against the tenant configuration endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SYNC_STATE) : json(OPERATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const synced = await server.callTool("api_management_tenant_configuration_get_sync_state", {
      ...serviceParams,
      configurationName: "configuration",
    });
    expect(synced.isError).toBeUndefined();
    expect(JSON.parse(synced.content[0]?.text ?? "{}").branch).toBe("master");
    const saved = await server.callTool("api_management_tenant_configuration_save", {
      ...serviceParams,
      configurationName: "configuration",
      body: { branch: "master" },
    });
    expect(saved.isError).toBeUndefined();
    expect(JSON.parse(saved.content[0]?.text ?? "{}").status).toBe("Succeeded");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CONFIG_PATH}/save`);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCESS)).fetch }));
    const invalid = await server.callTool("api_management_tenant_access_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
    const badEnum = await server.callTool("api_management_tenant_access_get", {
      ...serviceParams,
      accessName: "not-access",
    });
    expect(badEnum.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_tenant_access_get", {
      ...serviceParams,
      accessName: "access",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
