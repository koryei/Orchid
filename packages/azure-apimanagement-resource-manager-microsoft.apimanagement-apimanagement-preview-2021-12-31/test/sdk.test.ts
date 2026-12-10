import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_INFO,
  ACCESS_LIST,
  ACCESS_NAME,
  ACCESS_PATH,
  ACCESS_SECRETS,
  ACCESS_TEMPLATE,
  CONFIG_NAME,
  CONFIG_PATH,
  CONFIG_TEMPLATE,
  OPERATION_RESULT,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SERVICE_PATH,
  SUB_ID,
  SYNC_STATE,
  TENANT_PATH,
  TENANT_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const ACCESS_PARAMS = { ...SERVICE_PARAMS, accessName: ACCESS_NAME } as const;
const CONFIG_PARAMS = { ...SERVICE_PARAMS, configurationName: CONFIG_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers all 14 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`GET ${TENANT_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${ACCESS_TEMPLATE}`);
    expect(keys).toContain(`PUT ${ACCESS_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${ACCESS_TEMPLATE}`);
    expect(keys).toContain(`POST ${ACCESS_TEMPLATE}/listSecrets`);
    expect(keys).toContain(`POST ${ACCESS_TEMPLATE}/git/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${CONFIG_TEMPLATE}/deploy`);
    expect(keys).toContain(`GET ${CONFIG_TEMPLATE}/syncState`);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("tenantAccessListByService forwards $filter and api-version with auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.tenantAccessListByService({ ...SERVICE_PARAMS, filter: "enabled eq true" });
    expect(result).toEqual(ACCESS_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(TENANT_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("enabled eq true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("tenantAccessGetEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const etag = await client.tenantAccessGetEntityTag(ACCESS_PARAMS);
    expect(etag).toBe("\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(ACCESS_PATH);
  });

  test("tenantAccessCreate sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_INFO, 200, { ETag: "\"etag-2\"" }));
    const client = new OrchidClient({ fetch });
    const created = await client.tenantAccessCreate({
      ...ACCESS_PARAMS,
      ifMatch: "*",
      body: { enabled: true, primaryKey: "p", secondaryKey: "s" },
    });
    expect(created).toEqual(ACCESS_INFO);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: true, primaryKey: "p", secondaryKey: "s" });
  });

  test("tenantAccessUpdate patches only the enabled flag", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_INFO));
    const client = new OrchidClient({ fetch });
    await client.tenantAccessUpdate({ ...ACCESS_PARAMS, ifMatch: "\"etag-3\"", body: { enabled: false } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-3\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ enabled: false });
  });

  test("key regeneration posts to each path and resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.tenantAccessRegeneratePrimaryKey(ACCESS_PARAMS);
    await client.tenantAccessRegenerateSecondaryKey(ACCESS_PARAMS);
    await client.tenantAccessGitRegeneratePrimaryKey(ACCESS_PARAMS);
    await client.tenantAccessGitRegenerateSecondaryKey(ACCESS_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCESS_PATH}/regeneratePrimaryKey`,
      `${ACCESS_PATH}/regenerateSecondaryKey`,
      `${ACCESS_PATH}/git/regeneratePrimaryKey`,
      `${ACCESS_PATH}/git/regenerateSecondaryKey`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("tenantAccessListSecrets returns the secrets contract", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_SECRETS));
    const client = createClient({ fetch });
    const secrets = await client.tenantAccessListSecrets(ACCESS_PARAMS);
    expect(secrets).toEqual(ACCESS_SECRETS);
    expect(calls[0]?.url.pathname).toBe(`${ACCESS_PATH}/listSecrets`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("tenant configuration operations hit deploy, save, validate and syncState", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncState") ? json(SYNC_STATE) : json(OPERATION_RESULT, 202)
    );
    const client = new OrchidClient({ fetch });
    await client.tenantConfigurationDeploy({ ...CONFIG_PARAMS, body: { branch: "main" } });
    await client.tenantConfigurationSave({ ...CONFIG_PARAMS, body: { branch: "main", force: true } });
    await client.tenantConfigurationValidate({ ...CONFIG_PARAMS, body: { branch: "main" } });
    const sync = await client.tenantConfigurationGetSyncState(CONFIG_PARAMS);
    expect(sync).toEqual(SYNC_STATE);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${CONFIG_PATH}/deploy`,
      `POST ${CONFIG_PATH}/save`,
      `POST ${CONFIG_PATH}/validate`,
      `GET ${CONFIG_PATH}/syncState`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ branch: "main", force: true });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCESS_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantAccessListByService(SERVICE_PARAMS)).resolves.toEqual(ACCESS_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tenantAccessGet(ACCESS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tenantAccessListSecrets(ACCESS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantAccessGet(ACCESS_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ACCESS_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: b" } });
    await expect(client.tenantAccessListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantAccessGet(ACCESS_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACCESS_INFO));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler(ACCESS_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCESS_INFO));
  });

  test("tenant_configuration_get_sync_state handler returns the sync state", async () => {
    const { fetch } = mockFetch(() => json(SYNC_STATE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_configuration_get_sync_state", CONFIG_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SYNC_STATE);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_access_get", { ...SERVICE_PARAMS, accessName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("tenant_access_get", SERVICE_PARAMS);
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("tenant_access_get", ACCESS_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCESS_LIST)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
