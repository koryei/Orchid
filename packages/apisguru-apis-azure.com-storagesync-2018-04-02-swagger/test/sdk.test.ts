import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "52b8da2f-61e0-4a1f-8dde-336911f367fb";
const RG = "SampleResourceGroup_1";
const SVC = "SampleStorageSyncService_1";
const GROUP = "SampleSyncGroup_1";

const serviceParams = { subscriptionId: SUB, resourceGroupName: RG, storageSyncServiceName: SVC };
const syncGroupParams = { ...serviceParams, syncGroupName: GROUP };

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [{ name: "op" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-04-02");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSyncServices_Get fills path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SVC }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.storageSyncServices_Get(serviceParams);
    expect(result).toEqual({ name: SVC });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.StorageSync/storageSyncServices/${SVC}`
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("storageSyncServices_Create sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SVC }));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServices_Create(serviceParams, { location: "WestUS" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "WestUS" }));
  });

  test("path parameter values are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServices_Get({ ...serviceParams, storageSyncServiceName: "a b/c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/storageSyncServices/a%20b%2Fc");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const bad = { subscriptionId: SUB, resourceGroupName: RG } as unknown as typeof serviceParams;
    expect(() => client.buildUrl("/x/{storageSyncServiceName}", bad)).toThrow(
      "Missing path parameter: storageSyncServiceName"
    );
    expect(calls).toHaveLength(0);
  });

  test("syncGroups_Create targets the nested sync group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.syncGroups_Create(syncGroupParams, { location: "WestUS" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.endsWith(`/syncGroups/${GROUP}`)).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("cloudEndpoints_PostBackup posts the backup body", async () => {
    const endpointParams = { ...syncGroupParams, cloudEndpointName: "SampleCloudEndpoint_1" };
    const { fetch, calls } = mockFetch(() => json({ backupMetadata: { cloudEndpointName: "cep" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.cloudEndpoints_PostBackup(endpointParams, {
      azureFileShare: "share",
    });
    expect(result).toEqual({ backupMetadata: { cloudEndpointName: "cep" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/cloudEndpoints/SampleCloudEndpoint_1/postbackup");
    expect(calls[0]?.body).toBe(JSON.stringify({ azureFileShare: "share" }));
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.syncGroups_Delete(syncGroupParams)).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.syncGroups_ListByStorageSyncService(serviceParams)).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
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

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.workflows_Get({ ...serviceParams, workflowId: "wf-1" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection before dispatching a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nX-Injected: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);

    const tokenInjected = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    await expect(tokenInjected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(33);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.StorageSync/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ value: [{ name: "Microsoft.StorageSync/read" }] })
    );
  });

  test("sync_groups_get validates input and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("sync_groups_get", syncGroupParams);
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(`/syncGroups/${GROUP}`);
    const invalid = await server.callTool("sync_groups_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
  });

  test("HTTP failures are reported as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("storage_sync_services_create", {
      ...serviceParams,
      body: { location: "WestUS" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("server_endpoints_recall_action sends the recall body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_endpoints_recall_action");
    if (!tool) {
      throw new Error("server_endpoints_recall_action tool missing");
    }
    const result = await tool.handler({
      ...syncGroupParams,
      serverEndpointName: "SampleServerEndpoint_1",
      body: { pattern: "*.txt", recallPath: "/data" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/serverEndpoints/SampleServerEndpoint_1/recallAction");
    expect(calls[0]?.body).toBe(JSON.stringify({ pattern: "*.txt", recallPath: "/data" }));
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(33);
    expect(server.name).toBe("apisguru-apis-azure.com-storagesync-2018-04-02-swagger");
  });
});
