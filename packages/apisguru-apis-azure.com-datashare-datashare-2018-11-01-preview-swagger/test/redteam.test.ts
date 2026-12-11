import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafeKey,
  encodeSegment,
  redactSecrets,
  safeJsonBody,
  sanitizeHeaderValue,
  type FetchLike,
} from "../src/client";
import { INPUT_LIMITS, assertBoundedInput, boundedSchema, findInputViolation } from "../src/guard";
import { GUARDED_MCP_TOOLS, createGuardedMcpServer } from "../src/mcp";

const ACCOUNT_SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  accountName: "account-1",
};

const SHARE_SCOPE = { ...ACCOUNT_SCOPE, shareName: "share-1" };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(handler: () => Response): { fetch: FetchLike; calls: URL[] } {
  const calls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(new URL(input instanceof Request ? input.url : String(input)));
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute and scheme-relative paths that escape the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("operations")).toThrow("Invalid endpoint path");
  });

  test("rejects unsupported protocols and embedded credentials in the base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@example.test" }).buildUrl("/x")).toThrow(
      "Credentials in the base URL are not allowed"
    );
  });

  test("keeps the request URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.DataShare/operations").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/providers/../..//evil.example").host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw traversal sequences", () => {
    expect(() => encodeSegment("../etc/passwd", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("..\\windows", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("a/b", "shareName")).toThrow("Unsafe path parameter");
  });

  test("rejects percent-encoded and double-encoded traversal", () => {
    expect(() => encodeSegment("%2e%2e%2fetc", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("%2E%2E", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("%252e%252e%252f", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("..%5c", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("%2f", "accountName")).toThrow("Unsafe path parameter");
  });

  test("rejects malformed encodings, NUL bytes, control characters and oversized segments", () => {
    expect(() => encodeSegment("%zz", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("abc\0def", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("abc\r\nSet-Cookie: x=1", "accountName")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("a".repeat(600), "accountName")).toThrow("Path parameter too long");
  });

  test("still encodes ordinary names", () => {
    expect(encodeSegment("acc 1", "accountName")).toBe("acc%201");
    expect(encodeSegment("rg-1", "resourceGroupName")).toBe("rg-1");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects pollution keys in JSON bodies", () => {
    const protoBody: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    const constructorBody: unknown = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    const nestedBody: unknown = JSON.parse('{"nested":{"__proto__":{"polluted":true}}}');
    expect(() => safeJsonBody(protoBody)).toThrow("Unsafe object key rejected");
    expect(() => safeJsonBody(constructorBody)).toThrow("Unsafe object key rejected");
    expect(() => safeJsonBody(nestedBody)).toThrow("Unsafe object key rejected");
    expect(safeJsonBody({ tags: { ok: "1" } })).toBe('{"tags":{"ok":"1"}}');
  });

  test("rejects pollution keys in query parameters", () => {
    const client = new OrchidClient();
    const protoQuery: Record<string, string> = JSON.parse('{"__proto__":"1"}');
    expect(() => client.buildUrl("/x", protoQuery)).toThrow("Unsafe object key rejected");
    const constructorQuery: Record<string, string> = JSON.parse('{"constructor":"1"}');
    expect(() => client.buildUrl("/x", constructorQuery)).toThrow("Unsafe object key rejected");
    expect(client.buildUrl("/x", { "api-version": "2018-11-01-preview" }).search).toBe("?api-version=2018-11-01-preview");
  });

  test("does not pollute Object.prototype through the MCP server", async () => {
    const server = createGuardedMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const payload = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","accountName":"a","__proto__":{"polluted":"yes"}}'
    );
    const result = await server.callTool("accounts_get", payload);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in header values", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\rb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\0b")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("rejects unsafe header names while allowing ordinary names", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe object key rejected");
    expect(() => assertSafeKey("constructor")).toThrow("Unsafe object key rejected");
    expect(assertSafeKey("X-Trace")).toBe("X-Trace");
  });

  test("refuses to send a request whose header value is injected", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer x\r\nX-Evil: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and denial of service in MCP schemas", () => {
  test("rejects deeply nested payloads without recursion", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < INPUT_LIMITS.maxDepth + 6; i += 1) {
      deep = { nested: deep };
    }
    expect(findInputViolation(deep)).toContain("nesting exceeds");
    expect(() => assertBoundedInput(deep)).toThrow("nesting exceeds");
  });

  test("rejects oversized strings, arrays and key counts", () => {
    expect(findInputViolation({ s: "a".repeat(INPUT_LIMITS.maxStringLength + 1) })).toContain("string exceeds");
    expect(findInputViolation({ a: new Array(INPUT_LIMITS.maxArrayLength + 1).fill(0) })).toContain("array exceeds");
    const many: Record<string, number> = {};
    for (let i = 0; i < INPUT_LIMITS.maxKeys + 10; i += 1) {
      many[`k${i}`] = i;
    }
    expect(findInputViolation(many)).toContain("keys");
    expect(findInputViolation({ ok: "value" })).toBeNull();
  });

  test("bounded schema rejects hostile input quickly and accepts valid input", () => {
    const first = GUARDED_MCP_TOOLS[0];
    if (first === undefined) {
      throw new Error("guarded tool catalogue is empty");
    }
    const schema = boundedSchema(first.inputSchema);
    const started = Date.now();
    const hostile = { skipToken: "a".repeat(INPUT_LIMITS.maxStringLength + 1) };
    expect(schema.safeParse(hostile).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(schema.safeParse({ apiVersion: "2018-11-01-preview" }).success).toBe(true);
  });

  test("guarded server rejects hostile payloads with an error result", async () => {
    const server = createGuardedMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = [deep];
    }
    const result = await server.callTool("operations_list", { apiVersion: deep });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: auth token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens and credential query parameters", () => {
    const redacted = redactSecrets("Bearer sk-live-12345 failed; access_token=abc123&x=1");
    expect(redacted).not.toContain("sk-live-12345");
    expect(redacted).not.toContain("abc123");
    expect(redacted).toContain("[REDACTED]");
  });

  test("does not leak the access token in transport error messages", async () => {
    const secret = "super-secret-token-value";
    const client = new OrchidClient({
      accessToken: secret,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`socket closed for Bearer ${secret}`);
      },
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(secret);
    expect(String((error as Error).message)).toContain("[REDACTED]");
  });

  test("collapses concurrent OAuth refreshes into one call", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(refreshes).toBe(1);
  });

  test("refreshes again only after the cached token is invalidated", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.operationsList();
    await client.operationsList();
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.operationsList();
    expect(refreshes).toBe(2);
  });

  test("clamps hostile retry, timeout and backoff options", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, maxRetries: -5, timeoutMs: Number.POSITIVE_INFINITY, baseDelayMs: -1 });
    await client.operationsList();
    expect(calls).toHaveLength(1);
    const capped = new OrchidClient({ fetch, maxRetries: 10_000 });
    await expect(capped.operationsList()).resolves.toEqual({ value: [] });
  });

  test("session scope helpers stay usable for legitimate calls", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.sharesListByAccount(SHARE_SCOPE);
    expect(calls[0]?.pathname.endsWith("/shares")).toBe(true);
  });
});

describe("redteam: cyclic payloads", () => {
  test("rejects a self-referencing object instead of looping forever", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(findInputViolation(cyclic)).toBe("Cyclic input rejected");
    expect(() => assertBoundedInput(cyclic)).toThrow("Cyclic input rejected");
  });

  test("rejects a cyclic array", () => {
    const cyclic: unknown[] = ["a"];
    cyclic.push(cyclic);
    expect(findInputViolation(cyclic)).toBe("Cyclic input rejected");
  });

  test("rejects a cycle hidden deep inside a payload", () => {
    const leaf: Record<string, unknown> = { ok: true };
    const root: Record<string, unknown> = { nested: { deeper: [leaf] } };
    leaf.back = root;
    expect(findInputViolation(root)).toBe("Cyclic input rejected");
  });

  test("guarded MCP schema rejects a cyclic input", () => {
    const cyclic: Record<string, unknown> = { apiVersion: "2018-11-01-preview" };
    cyclic.self = cyclic;
    const first = GUARDED_MCP_TOOLS[0];
    if (first === undefined) {
      throw new Error("guarded tool catalogue is empty");
    }
    expect(first.inputSchema.safeParse(cyclic).success).toBe(false);
  });
});
