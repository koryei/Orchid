import { describe, expect, test } from "bun:test";
import {
  MAX_PATH_PARAM_LENGTH,
  OrchidClient,
  assertNoPrototypePollution,
  assertSafePathParam,
  redactSecrets,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "svc",
};

function deepObject(levels: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < levels; i++) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("host-override payloads never escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const payloads = [
      "//evil.example.com/steal",
      "https://evil.example.com/steal",
      "@evil.example.com/steal",
      "/\\evil.example.com/steal",
      "evil.example.com:8443/steal",
      "http://169.254.169.254/metadata/instance",
    ];
    for (const payload of payloads) {
      const url = client.buildUrl(payload);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });

  test("path parameters are encoded so they cannot inject a host or scheme", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "@evil.example.com" });
    await client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "evil.example.com:8443" });
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
      expect(url.pathname.includes("evil.example.com")).toBe(true);
    }
    expect(() =>
      client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "https://evil.example.com" })
    ).toThrow("Path separator");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "../admin" })).toThrow(
      "Path traversal"
    );
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "a/../../b" })).toThrow(
      "Path traversal"
    );
    expect(() => assertSafePathParam("name", "....//....")).toThrow("Path traversal");
  });

  test("rejects percent-encoded traversal and encoded path separators", () => {
    const client = new OrchidClient();
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "%2e%2e%2fadmin" })).toThrow(
      "Path traversal"
    );
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "..%5cadmin" })).toThrow(
      "Path traversal"
    );
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "a%2Fb" })).toThrow(
      "Path separator"
    );
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: "a%5Cb" })).toThrow(
      "Path separator"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys and leaves Object.prototype clean", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertNoPrototypePollution(polluted)).toThrow("Prototype pollution key rejected");
    expect(() => assertNoPrototypePollution({ nested: [{ constructor: { prototype: {} } }] })).toThrow(
      "Prototype pollution key rejected"
    );
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(() => serializeBody(polluted)).toThrow("Prototype pollution key rejected");
    expect(probe.polluted).toBeUndefined();
  });

  test("the SDK refuses to send a polluted body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"westus","properties":{"__proto__":{"polluted":true}}}') as {
      location: string;
      properties: Record<string, unknown>;
    };
    await expect(client.storageSyncServicesCreate(SERVICE_PARAMS, body)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("MCP tool handlers surface pollution attempts as errors without polluting", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_sync_services_update");
    if (!tool) {
      throw new Error("storage_sync_services_update tool missing");
    }
    const properties = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const result = await tool.handler({ ...SERVICE_PARAMS, body: { properties } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in configured custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Evil": "value\r\nX-Injected: 1" },
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in bearer tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: "token\r\nX-Injected: 1",
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in request paths and query values", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/Microsoft.StorageSync/operations\r\nX: 1")).toThrow(
      "Invalid CRLF sequence in request path"
    );
    expect(() =>
      client.buildUrl("/providers/Microsoft.StorageSync/operations", { "api-version": "2018-10-01\r\nX: 1" })
    ).toThrow("Invalid CRLF sequence in query parameter");
    expect(() =>
      client.buildUrl("/providers/Microsoft.StorageSync/operations", { "api-version": "v".repeat(2050) })
    ).toThrow("Query parameter too long");
  });
});

describe("redteam: ReDoS and payload limits", () => {
  test("oversized path parameters are rejected before any request", () => {
    const client = new OrchidClient();
    const huge = "a".repeat(MAX_PATH_PARAM_LENGTH + 1);
    expect(() => client.storageSyncServicesGet({ ...SERVICE_PARAMS, subscriptionId: huge })).toThrow(
      "Path parameter too long"
    );
  });

  test("adversarial long inputs validate in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "storage_sync_services_get");
    if (!tool) {
      throw new Error("storage_sync_services_get tool missing");
    }
    const hostile = `${"a".repeat(200_000)}/${"%2e".repeat(50_000)}/..\\..`;
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: hostile,
      resourceGroupName: hostile,
      storageSyncServiceName: hostile,
    });
    const elapsed = Date.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(2000);
    const clientStarted = Date.now();
    expect(() => assertSafePathParam("subscriptionId", hostile)).toThrow();
    expect(Date.now() - clientStarted).toBeLessThan(2000);
  });

  test("MCP schemas reject deeply nested payloads", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_sync_services_update", {
      ...SERVICE_PARAMS,
      body: { properties: deepObject(40) },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nest deeper");
  });

  test("MCP schemas reject oversized payloads", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("storage_sync_services_create", {
      ...SERVICE_PARAMS,
      body: { location: "westus", properties: { blob: "x".repeat(70_000) } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("must not exceed");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport errors never echo bearer tokens", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error("socket hang up: Authorization: Bearer super-secret"));
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, accessToken: "super-secret" });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("super-secret");
    expect(message).toContain("[redacted]");
    expect(redactSecrets("sig=abc123&x=1")).toBe("sig=[redacted]&x=1");
  });

  test("MCP error results redact tokens returned by the transport", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error("proxy said Bearer leaky-token"));
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0, accessToken: "leaky-token" }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("leaky-token");
    expect(text).toContain("[redacted]");
  });

  test("concurrent requests share exactly one token with no cross-talk", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? json({ error: { code: "Unauthorized" } }, 401) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, accessToken: "shared-token", maxRetries: 0 });
    const results = await Promise.allSettled([
      client.operationsList(),
      client.storageSyncServicesListBySubscription({ subscriptionId: "sub" }),
      client.storageSyncServicesListByResourceGroup(SERVICE_PARAMS),
      client.storageSyncServicesGet(SERVICE_PARAMS),
      client.storageSyncServicesGet(SERVICE_PARAMS),
      client.workflowsListByStorageSyncService(SERVICE_PARAMS),
      client.syncGroupsListByStorageSyncService(SERVICE_PARAMS),
      client.cloudEndpointsListBySyncGroup({ ...SERVICE_PARAMS, syncGroupName: "sg" }),
      client.serverEndpointsListBySyncGroup({ ...SERVICE_PARAMS, syncGroupName: "sg" }),
      client.registeredServersListByStorageSyncService(SERVICE_PARAMS),
      client.workflowsGet({ ...SERVICE_PARAMS, workflowId: "wf-1" }),
      client.workflowsAbort({ ...SERVICE_PARAMS, workflowId: "wf-1" }),
    ]);
    const rejected = results.filter((entry) => entry.status === "rejected");
    const fulfilled = results.filter((entry) => entry.status === "fulfilled");
    expect(rejected).toHaveLength(1);
    expect(fulfilled).toHaveLength(11);
    const authHeaders = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(authHeaders.size).toBe(1);
    expect([...authHeaders][0]).toBe("Bearer shared-token");
    for (const entry of rejected) {
      const reason = entry.status === "rejected" ? entry.reason : undefined;
      expect(reason instanceof Error).toBe(true);
      expect(String(reason instanceof Error ? reason.message : "")).not.toContain("shared-token");
    }
  });
});
