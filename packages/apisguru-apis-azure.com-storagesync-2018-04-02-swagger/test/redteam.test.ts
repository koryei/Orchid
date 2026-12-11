import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL) => Response = () => new Response("{}", { status: 200 })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

const SUB = "52b8da2f-61e0-4a1f-8dde-336911f367fb";
const RG = "SampleResourceGroup_1";
const SVC = "SampleStorageSyncService_1";
const GROUP = "SampleSyncGroup_1";

const serviceParams = { subscriptionId: SUB, resourceGroupName: RG, storageSyncServiceName: SVC };
const syncGroupParams = { ...serviceParams, syncGroupName: GROUP };

function polluted(value: unknown): unknown {
  return (value as Record<string, unknown>).polluted;
}

function nested(depth: number): unknown {
  let value: unknown = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("redteam: SSRF / origin override", () => {
  test("rejects credential-bearing, query-bearing and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "must not contain credentials"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com?next=http://evil.test" })
    ).toThrow("must not contain a query string");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("refuses protocol-relative paths and keeps the configured origin", () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("rooted absolute path");
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("rooted absolute path");
    const url = client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "@evil.test" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/%40evil.test");
  });
});

describe("redteam: path traversal", () => {
  test("blocks ../, encoded dots and encoded slashes in path parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const attacks = ["../../etc/passwd", "..%2f..%2fadmin", "%2e%2e%2fsecret", "a\\..\\b"];
    for (const attack of attacks) {
      await expect(
        client.storageSyncServices_Get({ ...serviceParams, storageSyncServiceName: attack })
      ).rejects.toThrow("Path traversal blocked");
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks null bytes, control characters and oversized path parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(
      client.syncGroups_Get({ ...syncGroupParams, syncGroupName: `grp${String.fromCharCode(0)}x` })
    ).rejects.toThrow("Invalid control character");
    await expect(client.workflows_Get({ ...serviceParams, workflowId: "wf%00" })).rejects.toThrow(
      "Path traversal blocked"
    );
    await expect(
      client.workflows_Get({ ...serviceParams, workflowId: "w".repeat(300) })
    ).rejects.toThrow("Path parameter too long");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype keys from JSON bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const attack = JSON.parse('{"__proto__":{"polluted":true},"safe":1}') as Record<string, unknown>;
    await client.syncGroups_Create(syncGroupParams, attack);
    expect(calls[0]?.body).toBe('{"safe":1}');
    expect(polluted({})).toBeUndefined();

    const nestedAttack = JSON.parse(
      '{"constructor":{"prototype":{"polluted":true}},"keep":"ok"}'
    ) as Record<string, unknown>;
    await client.syncGroups_Create(syncGroupParams, nestedAttack);
    expect(calls[1]?.body).toBe('{"keep":"ok"}');
    expect(polluted({})).toBeUndefined();
    expect(polluted([])).toBeUndefined();
  });

  test("MCP handlers never forward polluting keys to the wire", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sync_groups_create");
    if (!tool) {
      throw new Error("sync_groups_create tool missing");
    }
    const attack = JSON.parse('{"__proto__":{"polluted":true},"name":"g"}') as Record<string, unknown>;
    const result = await tool.handler({ ...syncGroupParams, body: attack });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe('{"name":"g"}');
    expect(polluted({})).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("rejects CRLF in header names, header values, tokens and query values", async () => {
    const { fetch, calls } = mockFetch();
    await expect(
      new OrchidClient({ fetch, headers: { "X-Evil\r\nInjected": "1" } }).operationsList()
    ).rejects.toThrow("Invalid header name");
    await expect(
      new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nX-Injected: 1" } }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({ fetch, accessToken: `tok${String.fromCharCode(10)}X-Injected: 1` }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ fetch }).buildUrl("/x", {}, { q: "a\r\nb" })).toThrow(
      "Invalid control character in query parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("accepts well-formed headers and sends exactly one Authorization header", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessToken: "good-token", headers: { "X-Trace": "abc" } });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer good-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("redteam: ReDoS / oversized payloads in MCP schemas", () => {
  test("MCP identifier schemas reject oversized and traversal input quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "sync_groups_get");
    if (!tool) {
      throw new Error("sync_groups_get tool missing");
    }
    const started = Date.now();
    const oversized = tool.inputSchema.safeParse({ ...syncGroupParams, syncGroupName: "a".repeat(100_000) });
    const traversal = tool.inputSchema.safeParse({ ...syncGroupParams, syncGroupName: "../../x" });
    const elapsed = Date.now() - started;
    expect(oversized.success).toBe(false);
    expect(traversal.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("MCP body schema rejects deep nesting, huge strings and oversized inputs", async () => {
    const { fetch, calls } = mockFetch();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sync_groups_create");
    if (!tool) {
      throw new Error("sync_groups_create tool missing");
    }
    const deep = tool.inputSchema.safeParse({ ...syncGroupParams, body: nested(40) });
    expect(deep.success).toBe(false);
    const huge = tool.inputSchema.safeParse({ ...syncGroupParams, body: { blob: "a".repeat(9_000) } });
    expect(huge.success).toBe(false);
    const result = await tool.handler({ ...syncGroupParams, body: { blob: "a".repeat(70_000) } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and concurrent auth races", () => {
  test("transport errors redact the bearer token", async () => {
    const token = "super-secret-token-123";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket failed while using ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("ApiError messages redact the token and keep the status line", async () => {
    const token = "leaky-token-456";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ error: "denied" }), { status: 500 });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.storageSyncServices_Get(serviceParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.message).toContain("HTTP 500");
      expect(error.message).not.toContain(token);
      expect(error.body).toEqual({ error: "denied" });
    }
  });

  test("concurrent requests keep their own token (no cross-request leakage)", async () => {
    const tokens = ["token-a", "token-b", "token-c", "token-d"];
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      await Promise.resolve();
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response("{}", { status: 200 });
    };
    await Promise.all(
      tokens.map((token) =>
        new OrchidClient({ fetch: fetchImpl, accessToken: token }).storageSyncServices_Get(serviceParams)
      )
    );
    expect(seen.slice().sort()).toEqual(tokens.map((token) => `Bearer ${token}`).sort());
  });
});
