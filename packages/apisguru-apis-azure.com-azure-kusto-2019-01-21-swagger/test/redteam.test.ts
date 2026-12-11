import { describe, expect, test } from "bun:test";
import { ApiError, KustoClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  assertBoundedInput,
  assertSafeKeys,
  isBoundedRecord,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DATABASE = "KustoDatabase8";

const SUB = { subscriptionId: SUBSCRIPTION };
const SCOPE = { ...SUB, resourceGroupName: RESOURCE_GROUP };
const CLUSTER_SCOPE = { ...SCOPE, clusterName: CLUSTER };
const DB_SCOPE = { ...CLUSTER_SCOPE, databaseName: DATABASE };

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red team: SSRF and origin override", () => {
  test("keeps every built URL on the configured origin and rejects credentialed or opaque bases", () => {
    const client = new KustoClient({ baseUrl: "https://management.azure.com" });
    const attacks = [
      "//evil.example/steal",
      "/\\evil.example/steal",
      "https://evil.example/steal",
      "/@evil.example/steal",
      "/providers/Microsoft.Kusto/operations?next=https://evil.example",
    ];
    for (const attack of attacks) {
      const url = client.buildUrl(attack);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
      expect(url.host.includes("evil.example")).toBe(false);
    }

    expect(() => client.buildUrl("/providers#evil.example")).toThrow("URL fragment rejected");
    expect(() => new KustoClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/providers")).toThrow(
      "Credentials in base URL are rejected"
    );
    expect(() => new KustoClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new KustoClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("never dispatches a request to an attacker controlled host", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.call("Clusters_Get", { ...SCOPE, clusterName: "evil.example" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith("/clusters/evil.example")).toBe(true);
  });
});

describe("red team: path traversal", () => {
  test("rejects every traversal spelling before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KustoClient({ fetch });
    const cases: readonly { value: string; message: string }[] = [
      { value: "..", message: "Path traversal segment rejected" },
      { value: ".", message: "Path traversal segment rejected" },
      { value: "%2e%2e", message: "Path traversal segment rejected" },
      { value: "%2E%2E", message: "Path traversal segment rejected" },
      { value: "%2e%2e%2fetc%2fpasswd", message: "Path traversal segment rejected" },
      { value: "..%5c..%5cwindows", message: "Path traversal segment rejected" },
      { value: "../../etc/passwd", message: "Path separators rejected" },
      { value: "..\\..\\windows", message: "Path separators rejected" },
      { value: "a/b", message: "Path separators rejected" },
      { value: "", message: "Missing path parameter" },
      { value: "bad\u0000value", message: "Control characters rejected" },
      { value: "x".repeat(600), message: "Path parameter too long" },
    ];
    for (const entry of cases) {
      await expect(client.call("Clusters_Get", { ...SCOPE, clusterName: entry.value })).rejects.toThrow(
        entry.message
      );
      await expect(
        client.call("Databases_Get", { ...CLUSTER_SCOPE, databaseName: entry.value })
      ).rejects.toThrow(entry.message);
    }
    expect(calls).toHaveLength(0);
  });

  test("encodes legitimate identifiers without losing path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KustoClient({ fetch });
    await client.call("Databases_Get", { ...CLUSTER_SCOPE, databaseName: "Kusto Database 8" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}/databases/Kusto%20Database%208`
    );
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype payloads without touching Object.prototype", () => {
    const protoPayload: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => assertSafeKeys(protoPayload, "body")).toThrow('unsafe key "__proto__" rejected');

    const ctorPayload: unknown = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafeKeys(ctorPayload, "body")).toThrow('unsafe key "constructor" rejected');

    const nested: unknown = JSON.parse('{"tags":{"a":{"__proto__":{"polluted":true}}}}');
    expect(() => assertSafeKeys(nested, "body")).toThrow('unsafe key "__proto__" rejected');

    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    expect(isBoundedRecord(JSON.parse('{"__proto__":{"a":1}}'))).toBe(false);
    expect(isBoundedRecord({ ok: "value" })).toBe(true);

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeKeys(cyclic, "body")).toThrow("cyclic reference rejected");
  });

  test("MCP tool handlers refuse prototype polluting bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new KustoClient({ fetch }));
    const pollutedBody: unknown = JSON.parse('{"kind":"EventHub","properties":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("data_connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
      dataConnectionName: "conn1",
      body: pollutedBody,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("unsafe key")).toBe(true);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF, control characters and invalid header names before dispatch", async () => {
    const crlfValue = new KustoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(crlfValue.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");

    const nulValue = new KustoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "ok\u0000bad" },
      maxRetries: 0,
    });
    await expect(nulValue.call("Operations_List")).rejects.toThrow("Invalid control character in header value");

    const badName = new KustoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "Bad Name": "v" },
      maxRetries: 0,
    });
    await expect(badName.call("Operations_List")).rejects.toThrow("Invalid header name");

    const crlfToken = new KustoClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(crlfToken.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
    expect(sanitizeHeaderValue("plain-value")).toBe("plain-value");
    expect(() => sanitizeHeaderName("X Trace")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("a\rb")).toThrow("Invalid CRLF sequence in header value");
  });

  test("no injected header reaches fetch even when several headers are hostile", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KustoClient({ fetch, headers: { "X-One": "1", "X-Two": "b\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  test("bounds deep nesting, oversized strings, node floods and non-finite numbers", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 12; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertBoundedInput(deep)).toThrow("nesting too deep");
    expect(() => assertBoundedInput("a".repeat(9000))).toThrow("string too long");
    const flood = Array.from({ length: 200 }, () => Array.from({ length: 200 }, () => 1));
    expect(() => assertBoundedInput(flood)).toThrow("payload too large");
    expect(() => assertBoundedInput(Number.POSITIVE_INFINITY)).toThrow("non-finite number");
    expect(() => assertBoundedInput(JSON.parse('{"__proto__":1}'))).toThrow('unsafe key "__proto__"');
    expect(() => assertBoundedInput({ ok: ["fine", 1, true, null] })).not.toThrow();
  });

  test("keeps Zod validation linear on adversarial identifiers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "clusters_list");
    if (!tool) {
      throw new Error("clusters_list tool missing");
    }
    const adversarial = `${"a-".repeat(250)}!`;
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ subscriptionId: adversarial });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(250);

    const oversized = tool.inputSchema.safeParse({ subscriptionId: "a".repeat(5000) });
    expect(oversized.success).toBe(false);

    const traversal = tool.inputSchema.safeParse({ subscriptionId: "../../subscriptions/other" });
    expect(traversal.success).toBe(false);

    const valid = tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION });
    expect(valid.success).toBe(true);
  });

  test("MCP handlers report bounded-input failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new KustoClient({ fetch }));
    const huge = await server.callTool("clusters_list", { subscriptionId: "a".repeat(600) });
    expect(huge.isError).toBe(true);
    const nested = await server.callTool("clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      extra: { a: { b: { c: { d: { e: { f: { g: { h: { i: 1 } } } } } } } } },
    });
    expect(nested.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("red team: token leakage and refresh races", () => {
  const TOKEN = "super-secret-bearer-value";

  test("redacts the bearer token from transport errors", async () => {
    const leaking = new KustoClient({
      fetch: async () => {
        throw new Error(`connect ECONNREFUSED while sending ${TOKEN}`);
      },
      token: TOKEN,
      maxRetries: 0,
    });
    const error = await leaking.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(TOKEN)).toBe(false);
      expect(error.message.includes("[REDACTED]")).toBe(true);
    }
    expect(redactSecrets(`token=${TOKEN}`, [TOKEN])).toBe("token=[REDACTED]");
  });

  test("never embeds the token in ApiError messages for failing status codes", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: "denied" } }, 401));
    const client = new KustoClient({ fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message.includes(TOKEN)).toBe(false);
      expect(JSON.stringify(error.body).includes(TOKEN)).toBe(false);
    }
  });

  test("keeps concurrent requests on one consistent bearer token with no cross-talk", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KustoClient({ fetch, token: TOKEN });
    await Promise.all(Array.from({ length: 25 }, () => client.call("Clusters_List", SUB)));
    expect(calls).toHaveLength(25);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    }

    const rotated = new KustoClient({ fetch, token: "rotated-token" });
    await rotated.call("Clusters_List", SUB);
    expect(calls[25]?.headers.get("Authorization")).toBe("Bearer rotated-token");
    expect(calls[25]?.headers.get("Authorization")?.includes(TOKEN)).toBe(false);
  });

  test("survives a 401 storm without leaking the token into any failure", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new KustoClient({ fetch, token: TOKEN, maxRetries: 0 });
    const failures = await Promise.all(
      Array.from({ length: 10 }, () => client.call("Operations_List").catch((err: unknown) => err))
    );
    expect(failures).toHaveLength(10);
    for (const failure of failures) {
      expect(failure instanceof ApiError).toBe(true);
      if (failure instanceof ApiError) {
        expect(failure.message.includes(TOKEN)).toBe(false);
      }
    }
  });
});
