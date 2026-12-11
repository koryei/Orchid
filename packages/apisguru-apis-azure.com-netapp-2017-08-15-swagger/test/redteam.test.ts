import { describe, expect, test } from "bun:test";
import { NetAppClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenSource } from "../src/oauth";
import {
  SecurityError,
  assertSafePayload,
  encodePathSegment,
  redactSecrets,
} from "../src/security";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response
): { fetch: FetchLike; urls: URL[]; headers: Headers[] } {
  const urls: URL[] = [];
  const headers: Headers[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url);
    headers.push(new Headers(init?.headers));
    return handler(url, init);
  };
  return { fetch: fetchImpl, urls, headers };
}

function deepObject(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let level = 0; level < depth; level += 1) {
    const next: Record<string, unknown> = {};
    cursor["level"] = next;
    cursor = next;
  }
  return root;
}

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "acct" };
const FAKE_TOKEN = "fake-bearer-token-value";

describe("red-team: SSRF / origin override", () => {
  test("refuses metadata, loopback and private base URLs", () => {
    const hostile = [
      "http://169.254.169.254/latest/meta-data",
      "http://localhost:8080",
      "http://127.0.0.1",
      "http://10.0.0.5",
      "http://192.168.1.10",
      "ftp://management.azure.com",
    ];
    for (const baseUrl of hostile) {
      expect(() => new NetAppClient({ baseUrl })).toThrow(SecurityError);
    }
  });

  test("refuses credential-embedding base URLs and pins the origin", () => {
    expect(() => new NetAppClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
    const client = new NetAppClient({ baseUrl: "https://management.azure.com/azure" });
    const url = client.buildUrl("/providers/Microsoft.NetApp/operations", {
      "api-version": "2017-08-15",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-15");
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal segments", () => {
    const hostile = [
      "../secrets",
      "..",
      ".",
      "%2e%2e",
      "%2e%2e%2fsecrets",
      "..%2F..%2Fsecrets",
      "..%252f..%252fsecrets",
      "a%5c..%5cb",
      "a\u0000b",
    ];
    for (const value of hostile) {
      expect(() => encodePathSegment("accountName", value)).toThrow();
    }
  });

  test("encodes benign segments and blocks traversal through the client", async () => {
    expect(encodePathSegment("accountName", "my account")).toBe("my%20account");
    const { fetch } = recordingFetch(() => json({}));
    const client = new NetAppClient({ fetch });
    await expect(client.getAccount({ ...SCOPE, accountName: "%2e%2e%2fsecrets" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(
      client.getSnapshot({
        ...SCOPE,
        poolName: "pool",
        volumeName: "vol",
        snapshotName: "..%252f..%252f",
      })
    ).rejects.toThrow("Path traversal segment rejected");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in payloads and queries", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertSafePayload(protoPayload)).toThrow("Prototype pollution key rejected");
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafePayload(constructorPayload)).toThrow("Prototype pollution key rejected");

    const client = new NetAppClient({ fetch: recordingFetch(() => json({})).fetch });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers", hostileQuery)).toThrow(
      "Prototype pollution key rejected"
    );

    const probe = {} as Record<string, unknown>;
    expect(probe["polluted"]).toBeUndefined();
  });

  test("MCP tools refuse a polluted input and leave Object.prototype clean", async () => {
    const server = createMcpServer(new NetAppClient({ fetch: recordingFetch(() => json({})).fetch }));
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"subscriptionId":"s"}');
    const result = await server.callTool("accounts_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    const probe = {} as Record<string, unknown>;
    expect(probe["polluted"]).toBeUndefined();
  });
});

describe("red-team: CRLF / header injection", () => {
  test("rejects CRLF in configured headers, header names and bearer tokens", async () => {
    const options = JSON.parse('{"headers":{"X-Test":"a\\r\\nX-Injected: 1"}}') as ClientOptions;
    expect(() => new NetAppClient(options)).toThrow("CRLF injection blocked");
    const badName = JSON.parse('{"headers":{"Bad Header":"value"}}') as ClientOptions;
    expect(() => new NetAppClient(badName)).toThrow("Invalid header name");

    const { fetch, headers } = recordingFetch(() => json({}));
    const client = new NetAppClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("CRLF injection blocked");
    expect(headers).toHaveLength(0);
  });

  test("never forwards an injected header on a clean request", async () => {
    const { fetch, headers } = recordingFetch(() => json({ value: [] }));
    const client = new NetAppClient({ fetch, token: FAKE_TOKEN, headers: { "X-Trace": "abc" } });
    await client.listOperations();
    expect(headers[0]?.get("X-Trace")).toBe("abc");
    expect(headers[0]?.get("X-Injected")).toBeNull();
    expect(headers[0]?.get("Authorization")).toBe(`Bearer ${FAKE_TOKEN}`);
  });
});

describe("red-team: ReDoS / oversized and deeply nested payloads", () => {
  test("bounds nesting depth, node count and string length", async () => {
    const server = createMcpServer(new NetAppClient({ fetch: recordingFetch(() => json({})).fetch }));

    const deep = await server.callTool("operations_list", deepObject(200));
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("maximum nesting depth");

    const many = await server.callTool("operations_list", { items: new Array(6_000).fill(1) });
    expect(many.isError).toBe(true);
    expect(many.content[0]?.text).toContain("node budget");

    const long = await server.callTool("accounts_get", {
      ...SCOPE,
      accountName: "a".repeat(10_000),
    });
    expect(long.isError).toBe(true);

    const oversizedRules = await server.callTool("volumes_update", {
      ...SCOPE,
      poolName: "pool",
      volumeName: "vol",
      body: { properties: { exportPolicy: { rules: new Array(500).fill({ ruleIndex: 1 }) } } },
    });
    expect(oversizedRules.isError).toBe(true);
  });

  test("accepts a bounded legitimate payload", async () => {
    const { fetch } = recordingFetch(() => json({ location: "eastus", properties: {} }));
    const server = createMcpServer(new NetAppClient({ fetch }));
    const result = await server.callTool("pools_update", {
      ...SCOPE,
      poolName: "pool",
      body: { properties: { serviceLevel: "Premium", size: 4398046511104 } },
    });
    expect(result.isError).toBeUndefined();
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("redacts the bearer token from transport errors", async () => {
    const { fetch } = recordingFetch(() => {
      throw new Error(`upstream rejected ${FAKE_TOKEN}`);
    });
    const client = new NetAppClient({ fetch, token: FAKE_TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(FAKE_TOKEN);
    expect(message).toContain("[redacted]");
  });

  test("keeps the token out of HTTP error messages and MCP tool text", async () => {
    const { fetch } = recordingFetch(() => json({ code: "Unauthorized", message: "denied" }, 401));
    const client = new NetAppClient({ fetch, token: FAKE_TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(FAKE_TOKEN);

    const server = createMcpServer(client);
    const toolResult = await server.callTool("operations_list", {});
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text).not.toContain(FAKE_TOKEN);
    expect(redactSecrets(`Authorization: Bearer ${FAKE_TOKEN}`)).toBe(
      "Authorization: Bearer [redacted]"
    );
  });

  test("collapses concurrent refreshes into exactly one rotation", async () => {
    let issued = 0;
    const source = new TokenSource({
      token: "expired-token",
      ttlMs: 0,
      refresh: async () => {
        issued += 1;
        await Promise.resolve();
        return `rotated-${issued}`;
      },
    });
    const results = await Promise.all([
      source.getToken(),
      source.getToken(),
      source.getToken(),
      source.getToken(),
    ]);
    expect(issued).toBe(1);
    expect(source.refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["rotated-1"]));
  });

  test("a failed refresh discards the stale token instead of leaking it", async () => {
    const source = new TokenSource({
      token: "expired-token",
      ttlMs: 0,
      refresh: async () => {
        throw new Error("refresh denied");
      },
    });
    await expect(source.getToken()).rejects.toThrow("refresh denied");
    expect(source.peek()).toBeUndefined();
    expect(source.refreshes).toBe(0);
  });
});
