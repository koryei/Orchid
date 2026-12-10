import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  SDK_ENDPOINTS,
  SiteRecoveryClient,
  createClient,
  findOperation,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createTool, findTool, findToolByOperation } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUBSCRIPTION = "c183865e-6077-46f2-a3b1-deb0f4f4650a";
const RESOURCE_GROUP = "resourceGroupPS1";
const VAULT = "vault1";

const SCOPE: Record<string, string> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  resourceName: VAULT,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    if (init?.signal?.aborted) {
      throw new Error("The operation was aborted");
    }
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const FABRIC_PAYLOAD = {
  id: `/Subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/replicationFabrics/cloud1`,
  name: "cloud1",
  type: "Microsoft.RecoveryServices/vaults/replicationFabrics",
  properties: { friendlyName: "cloud1", health: "Normal" },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS is deduplicated and every entry has a method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(OPERATIONS.length);
    const seen = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.path.startsWith("/Subscriptions/{subscriptionId}/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      const key = `${endpoint.method} ${endpoint.path}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  test("MCP_TOOLS exposes one tool per SDK endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("findOperation and findToolByOperation resolve by operationId", () => {
    expect(findOperation("ReplicationFabrics_Get")?.method).toBe("GET");
    expect(findOperation("ReplicationFabrics_Purge")?.method).toBe("DELETE");
    expect(findOperation("does_not_exist")).toBeUndefined();
    expect(findToolByOperation("ReplicationFabrics_Get")?.name).toBe("replication_fabrics_get");
    expect(findTool("replication_fabrics_get")?.operationId).toBe("ReplicationFabrics_Get");
    expect(findTool("nope")).toBeUndefined();
  });
});

describe("SiteRecoveryClient", () => {
  test("builds the vault-scoped URL with api-version and path parameters", async () => {
    const mock = makeFetch([jsonResponse(FABRIC_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE });
    const result = await client.getFabric("cloud1");

    expect(result).toEqual(FABRIC_PAYLOAD as never);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/Subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/replicationFabrics/cloud1`,
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-10");
  });

  test("accepts subscriptionId and resourceGroupName shortcuts", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      defaultPathParams: { resourceName: VAULT },
    });
    await client.listPolicies();
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/Subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/replicationPolicies`,
    );
  });

  test("encodes path parameters and keeps the base URL origin and prefix", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = new SiteRecoveryClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/prefix",
      defaultPathParams: SCOPE,
    });
    await client.request("ReplicationEvents_Get", { pathParams: { eventName: "event-name-1" } });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/prefix/Subscriptions/")).toBe(true);
    expect(url.pathname.endsWith("/replicationEvents/event-name-1")).toBe(true);
  });

  test("forwards query parameters and the JSON request body", async () => {
    const mock = makeFetch([jsonResponse({ jobName: "job1" })]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE });
    await client.request("ReplicationJobs_Resume", {
      pathParams: { jobName: "job1" },
      body: { properties: { comments: "resume" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { comments: "resume" } });

    const listMock = makeFetch([jsonResponse({ value: [] })]);
    await createClient({ fetch: listMock.fetch, defaultPathParams: SCOPE }).listJobs("state eq 'Failed'");
    const listUrl = new URL(listMock.calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("$filter")).toBe("state eq 'Failed'");
  });

  test("injects a bearer token from the access token provider", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, getAccessToken: () => "token-123" });
    await client.listPolicies();
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseDelayMs: 1 });
    const result = await client.listRecoveryPlans();
    expect(result).toEqual({ value: [] } as never);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ health: "Normal" }),
    ]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getVaultHealth();
    expect(result).toEqual({ health: "Normal" } as never);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseDelayMs: 1 });
    await expect(client.getPolicy("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseDelayMs: 1 });
    await expect(client.listFabrics()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing path parameters and unsafe path segments", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.request("ReplicationFabrics_Get", {})).rejects.toThrow("Missing path parameter");
    await expect(client.getFabric("../secrets")).rejects.toThrow("Missing path parameter");
    const scoped = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE });
    await expect(scoped.getFabric("../secrets")).rejects.toThrow("Unsafe path parameter");
    await expect(scoped.getFabric("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects unknown operations and non-HTTP base URLs", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE });
    await expect(client.request("Nope_DoesNotExist")).rejects.toThrow("Unknown operation");
    const fileClient = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseUrl: "file:///etc/passwd" });
    await expect(fileClient.listFabrics()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({
      fetch: mock.fetch,
      defaultPathParams: SCOPE,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listFabrics()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("honours an external abort signal", async () => {
    const controller = new AbortController();
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, defaultPathParams: SCOPE, baseDelayMs: 1, maxRetries: 0 });
    controller.abort();
    await expect(client.request("ReplicationFabrics_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("handler validates input, fills path params and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(FABRIC_PAYLOAD)]);
    const tool = createTool("ReplicationFabrics_Get", { fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...SCOPE, fabricName: "cloud1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual(FABRIC_PAYLOAD as never);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/replicationFabrics/cloud1")).toBe(true);
  });

  test("handler forwards query parameters and request bodies", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tool = createTool("ReplicationJobs_List", { fetch: mock.fetch });
    await tool.handler({ ...SCOPE, $filter: "state eq 'Failed'" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Failed'");

    const bodyMock = makeFetch([jsonResponse({ ok: true })]);
    const resume = createTool("ReplicationJobs_Resume", { fetch: bodyMock.fetch });
    await resume.handler({ ...SCOPE, jobName: "job1", body: { properties: { comments: "go" } } });
    expect(JSON.parse(bodyMock.calls[0]?.body ?? "{}")).toEqual({ properties: { comments: "go" } });
  });

  test("schema rejects missing required path params and unknown properties", () => {
    const tool = createTool("ReplicationFabrics_Get");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SCOPE, fabricName: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SCOPE, fabricName: "cloud1", unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SCOPE, fabricName: "cloud1" }).success).toBe(true);
  });

  test("callTool dispatches by tool name and rejects unknown tools", async () => {
    const mock = makeFetch([jsonResponse({ health: "Normal" })]);
    const original = globalThis.fetch;
    globalThis.fetch = mock.fetch;
    try {
      const result = await callTool("replication_vault_health_get", SCOPE);
      expect(result).toEqual({ health: "Normal" } as never);
      await expect(callTool("missing_tool", {})).rejects.toThrow("Unknown MCP tool");
    } finally {
      globalThis.fetch = original;
    }
  });
});
