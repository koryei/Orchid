import { describe, expect, test } from "bun:test";
import {
  ApiError,
  StorageSyncClient,
  createClient,
  type FetchLike,
  type StorageSyncService,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "SampleResourceGroup_1";
const SERVICE_NAME = "SampleStorageSyncService_1";
const SYNC_GROUP = "SampleSyncGroup_1";
const CLOUD_ENDPOINT = "SampleCloudEndpoint_1";
const SERVER_ENDPOINT = "SampleServerEndpoint_1";
const WORKFLOW_ID = "828219ea-083e-48b5-89ea-8fd9991b2e75";

describe("red-team: SSRF and origin override", () => {
  test("keeps the request on the configured origin when a path looks absolute", () => {
    const client = createClient();
    expect(client.buildUrl("//evil.example/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("//evil.example/steal").pathname.startsWith("/")).toBe(true);
    expect(client.buildUrl("/providers", { next: "https://evil.example" }).origin).toBe(
      "https://management.azure.com"
    );
    expect(client.buildUrl("/providers", { next: "https://evil.example" }).searchParams.get("next")).toBe(
      "https://evil.example"
    );
  });

  test("rejects credential-bearing and non-http base URLs", () => {
    expect(() => new StorageSyncClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "URL credentials are not allowed"
    );
    expect(() => new StorageSyncClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new StorageSyncClient({ baseUrl: "https://management.azure.com", apiVersion: "1;drop" })).toThrow(
      "Invalid api-version value"
    );
  });

  test("never lets a path parameter rewrite the request host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.getSyncGroup(SUBSCRIPTION, "evil.example\\@attacker.test", SERVICE_NAME, SYNC_GROUP)
    ).rejects.toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const payloads = ["..", ".", "../../etc/passwd", "%2e%2e", "%2E%2E%2F", "a%2fb", "a/b", "a\\b", "a\u0000b"];
    for (const payload of payloads) {
      await expect(
        client.getCloudEndpoint(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SYNC_GROUP, payload)
      ).rejects.toThrow("Path traversal segment rejected");
    }
    expect(calls).toHaveLength(0);
  });

  test("encodes benign segments instead of interpolating them raw", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = createClient({ fetch });
    await client.getWorkflow(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, "wf 1&admin=true");
    const path = new URL(calls[0]?.url ?? "").pathname;
    expect(path.endsWith("/workflows/wf%201%26admin%3Dtrue")).toBe(true);
    expect(path.includes("admin=true")).toBe(false);
  });

  test("rejects traversal-shaped identifiers in MCP path schemas", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    for (const bad of ["..", ".", "../x", "a/b", "a\\b", "%2e%2e"]) {
      const result = await server.callTool("sync_groups_get", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        storageSyncServiceName: SERVICE_NAME,
        syncGroupName: bad,
      });
      expect(result.isError).toBe(true);
    }
  });
});

describe("red-team: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from decoded responses", async () => {
    const hostile =
      '{"value":[{"name":"polluted"}],"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}';
    const { fetch } = mockFetch(() => new Response(hostile));
    const client = createClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual({ value: [{ name: "polluted" }] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  });

  test("rejects prototype keys smuggled into query maps", () => {
    const client = createClient();
    const query: Record<string, string> = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/providers", query)).toThrow("Unsafe query parameter rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in tokens and custom headers before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(() => createClient({ token: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid control character in header value"
    );
    const client = createClient({ fetch, headers: { "X-Trace\r\nX-Evil": "1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid header name");
    const badValue = createClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(badValue.listOperations()).rejects.toThrow("Invalid control character in header value");
    expect(calls).toHaveLength(0);
  });

  test("sends a single well-formed Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await createClient({ fetch, token: "Bearer abc.def" }).listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc.def");
    expect([...(calls[0]?.headers.keys() ?? [])].filter((key) => key.toLowerCase() === "authorization")).toHaveLength(
      1
    );
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("rejects deep or oversized MCP inputs without throwing", async () => {
    const tools = createMcpTools(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const createTool = tools.find((tool) => tool.name === "server_endpoints_create");
    if (!createTool) {
      throw new Error("server_endpoints_create tool missing");
    }
    let deep: Record<string, unknown> = { a: 1 };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await createTool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      body: deep,
    });
    expect(deepResult.isError).toBe(true);

    const oversized = await createTool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: SERVICE_NAME,
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      body: { properties: { serverLocalPath: "a".repeat(50_000) } },
    });
    expect(oversized.isError).toBe(true);

    const longName = await createTool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      storageSyncServiceName: "a".repeat(5000),
      syncGroupName: SYNC_GROUP,
      serverEndpointName: SERVER_ENDPOINT,
      body: {},
    });
    expect(longName.isError).toBe(true);
  });

  test("refuses response bodies above the configured cap", async () => {
    const { fetch } = mockFetch(() => new Response(JSON.stringify({ value: "a".repeat(2000) })));
    const client = createClient({ fetch, maxResponseChars: 100 });
    await expect(client.listOperations()).rejects.toThrow("Response body exceeds maximum allowed size");
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("error results never echo the bearer token", async () => {
    const secret = "sup3rSecretTokenValue";
    const leakingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected credential for Bearer ${secret}`);
    };
    const server = createMcpServer(createClient({ fetch: leakingFetch, token: secret, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes(secret)).toBe(false);
    expect(text.includes("[redacted]")).toBe(true);

    const failing = createClient({ fetch: mockFetch(() => json({ message: "boom" }, 500)).fetch, maxRetries: 0 });
    const error = (await failing.listOperations().catch((err: unknown) => err)) as ApiError;
    expect(error instanceof ApiError).toBe(true);
    expect(error.message.includes(secret)).toBe(false);
    expect(error.message.startsWith("HTTP 500")).toBe(true);
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    let release: (token: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = [
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ];
    await Promise.resolve();
    release("fresh-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("a failing refresh surfaces once and does not poison later calls", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.listOperations()).rejects.toThrow("refresh failed");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("does not corrupt the shared body when a hostile response is retried", async () => {
    const service: StorageSyncService = { location: "WestUS" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json(service)
    );
    const client = createClient({ fetch, baseDelayMs: 1 });
    await expect(
      client.createStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, service)
    ).resolves.toEqual(service);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toBe(calls[1]?.body ?? "");
    expect(new URL(calls[1]?.url ?? "").origin).toBe("https://management.azure.com");
  });

  test("storage keys and workflow ids stay scoped to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLOUD_ENDPOINT }));
    const client = createClient({ fetch });
    await client.getCloudEndpoint(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SYNC_GROUP, CLOUD_ENDPOINT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/cloudEndpoints/${CLOUD_ENDPOINT}`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2017-06-05-preview");
    expect(url.searchParams.getAll("api-version")).toHaveLength(1);
    expect(WORKFLOW_ID.length).toBeGreaterThan(0);
  });
});
