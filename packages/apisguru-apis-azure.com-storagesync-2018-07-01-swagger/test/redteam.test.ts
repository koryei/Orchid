import { describe, expect, test } from "bun:test";
import { StorageSyncClient, type FetchLike, type ScopeParams } from "../src/client";
import { HardenedStorageSyncClient, createHardenedClient } from "../src/hardened";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  assertSafeBaseUrl,
  assertSafePayload,
  encodePathSegment,
  isBoundedJson,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "SampleResourceGroup_1";
const SERVICE = "SampleStorageSyncService_1";
const SYNC_GROUP = "SampleSyncGroup_1";
const SECRET = "super-secret-bearer-token-value";

const scope: ScopeParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  storageSyncServiceName: SERVICE,
};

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Resolve with the rejection reason, or fail loudly when the attack succeeded. */
function refusal(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => {
      throw new Error("attack was not refused");
    },
    (error: unknown) => (error instanceof Error ? error : new Error(String(error)))
  );
}

function nestedPayload(depth: number): unknown {
  let payload: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    payload = { child: payload };
  }
  return payload;
}

describe("redteam: SSRF and origin override", () => {
  test("cross-origin absolute paths and smuggled authorities are refused", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createHardenedClient({ fetch });

    expect(() => client.buildUrl("https://evil.example/steal")).toThrow(/SSRF blocked/);
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(/SSRF blocked/);
    expect(() => client.buildUrl("/providers\\@evil.example")).toThrow(/traversal|SSRF/);
    expect(() =>
      client.buildUrl("/providers/Microsoft.StorageSync/operations", { "api-version": "1\r\nHost: evil" })
    ).toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
    expect(client.buildUrl("/providers/Microsoft.StorageSync/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("base URLs with embedded credentials or foreign schemes are refused", () => {
    expect(() => assertSafeBaseUrl("https://management.azure.com@evil.example")).toThrow(
      /credentials|authority/
    );
    expect(() => assertSafeBaseUrl("ftp://management.azure.com")).toThrow(/Unsupported protocol/);
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow(/Unsupported protocol/);
    expect(() => createHardenedClient({ baseUrl: "https://user:pass@evil.example" })).toThrow(
      /credentials/
    );
    expect(assertSafeBaseUrl("https://management.azure.com")).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded separators and backslashes never reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createHardenedClient({ fetch });

    for (const hostile of ["..", "../admin", "%2e%2e", "a%2fb", "..\\admin"]) {
      const error = await refusal(client.getSyncGroup(scope, hostile));
      expect(error.message.length).toBeGreaterThan(0);
    }
    expect(calls).toHaveLength(0);

    expect(() => encodePathSegment("syncGroupName", "..")).toThrow(/traversal/i);
    expect(() => encodePathSegment("syncGroupName", "a/b")).toThrow(/traversal/i);
    expect(() => encodePathSegment("syncGroupName", "%2e%2e")).toThrow(/traversal/i);
    expect(encodePathSegment("syncGroupName", "group one")).toBe("group%20one");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting bodies are refused while Object.prototype stays clean", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createHardenedClient({ fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as {
      properties: Record<string, unknown>;
    };

    await expect(client.createSyncGroup(scope, SYNC_GROUP, polluted)).rejects.toThrow(
      /Unsafe payload key/
    );
    await expect(
      client.createSyncGroup(scope, SYNC_GROUP, JSON.parse('{"constructor":{"prototype":{"x":1}}}'))
    ).rejects.toThrow(/Unsafe payload key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    expect(() => assertSafePayload(JSON.parse('{"__proto__":{"a":1}}'))).toThrow(/Unsafe payload key/);
    expect(assertSafePayload({ properties: { friendlyName: "ok" } })).toEqual({
      properties: { friendlyName: "ok" },
    });
  });
});

describe("redteam: CRLF and header injection", () => {
  test("auth and custom headers with CRLF are refused before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    const injectedToken = createHardenedClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(injectedToken.listOperations()).rejects.toThrow(/CRLF/);

    const injectedHeader = createHardenedClient({ fetch, headers: { "x-test": "a\r\nHost: evil" } });
    await expect(injectedHeader.listOperations()).rejects.toThrow(/CRLF/);

    expect(calls).toHaveLength(0);
  });

  test("header names, NUL bytes and oversized values are refused by the sanitizers", () => {
    expect(() => sanitizeHeaderName("x bad name")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderName("x-test\r\nHost")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderValue("a\r\nb")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow(/control character/);
    expect(() => sanitizeHeaderValue("a".repeat(10_000))).toThrow(/too long/);
    expect(sanitizeHeaderName("x-ms-correlation-id")).toBe("x-ms-correlation-id");
  });
});

describe("redteam: ReDoS and payload denial-of-service", () => {
  test("oversized, deeply nested and control-character MCP inputs are rejected", async () => {
    const tools = createMcpTools(new StorageSyncClient({ fetch: mockFetch(() => json({})).fetch }));
    const getTool = tools.find((entry) => entry.name === "sync_groups_get");
    const createTool = tools.find((entry) => entry.name === "sync_groups_create");
    expect(getTool).toBeDefined();
    expect(createTool).toBeDefined();

    const oversized = "a".repeat(5_000_000);
    expect(getTool?.inputSchema.safeParse({ ...scope, syncGroupName: oversized }).success).toBe(false);
    expect(
      getTool?.inputSchema.safeParse({ ...scope, syncGroupName: "ok\r\nX: 1" }).success
    ).toBe(false);
    expect(isBoundedJson(nestedPayload(64))).toBe(false);
    expect(isBoundedJson(nestedPayload(3))).toBe(true);

    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const createResult = await createTool?.handler({
      ...scope,
      syncGroupName: SYNC_GROUP,
      properties: polluted,
    });
    expect(createResult?.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const pathTraversal = await getTool?.handler({ ...scope, syncGroupName: "../../secrets" });
    expect(pathTraversal?.isError).toBe(true);
  });

  test("every MCP tool schema stays linear on hostile long inputs", () => {
    const hostile = `${"a.".repeat(20_000)}!`;
    const started = Date.now();
    for (const tool of MCP_TOOLS) {
      const result = tool.inputSchema.safeParse({ syncGroupName: hostile, subscriptionId: hostile });
      expect(result.success).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    });
    const client = createHardenedClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await refusal(client.listOperations());
    expect(error.message).not.toContain(SECRET);
    expect(redactSecret(`token=${SECRET}`, SECRET)).toBe("token=[redacted]");
  });

  test("concurrent 401s trigger exactly one OAuth refresh", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      return header.endsWith("fresh-token") ? json({ value: [] }) : json({ message: "expired" }, 401);
    });
    const client = createHardenedClient({
      fetch,
      token: "stale-token",
      refreshToken: async () => {
        issued += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return "fresh-token";
      },
    });

    const results = await Promise.all([
      client.listSyncGroups(scope),
      client.listSyncGroups(scope),
      client.listSyncGroups(scope),
      client.listSyncGroups(scope),
    ]);

    expect(issued).toBe(1);
    expect(client.refreshCount).toBe(1);
    expect(results).toHaveLength(4);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token").length).toBe(4);
  });

  test("MCP tool errors surface status without the token", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${SECRET}` }, 403));
    const server = createMcpServer(new HardenedStorageSyncClient({ fetch, token: SECRET }));
    const result = await server.callTool("storage_sync_services_get", scope);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("hardened client is a StorageSyncClient and keeps the endpoint manifest intact", () => {
    const client = new HardenedStorageSyncClient({ fetch: mockFetch(() => json({})).fetch });
    expect(client instanceof StorageSyncClient).toBe(true);
    expect(MCP_TOOLS).toHaveLength(35);
  });
});
