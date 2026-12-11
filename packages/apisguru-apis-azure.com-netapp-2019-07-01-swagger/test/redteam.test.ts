import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { SecureClient, TokenProvider, createSecureClient } from "../src/secure";
import {
  DEFAULT_LIMITS,
  SingleFlight,
  assertDepth,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafeUrl,
  guardResponse,
  redactSecrets,
  sanitizeJson,
} from "../src/security";

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "account-1";
const POOL = "pool-1";
const VOLUME = "volume-1";
const SNAPSHOT = "snapshot-1";
const TOKEN = "super-secret-bearer-token";

const accountParams = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };

function jsonFetch(body: unknown, status = 200): FetchLike {
  return async () => new Response(JSON.stringify(body), { status });
}

describe("red-team: SSRF and origin override", () => {
  test("baseUrl with embedded credentials is refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://evil.test@management.azure.com" })).toThrow(
      "URL credentials are not allowed"
    );
  });

  test("non-HTTP baseUrl scheme is refused on request", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");
  });

  test("protocol-relative path cannot retarget the origin", () => {
    const client = new OrchidClient({ fetch: jsonFetch({}) });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative path is not allowed");
  });

  test("assertSafeUrl rejects a foreign origin", () => {
    expect(() => assertSafeUrl(new URL("https://evil.test/x"), "https://management.azure.com")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });
});

describe("red-team: path traversal", () => {
  test("dot-dot segments are refused", () => {
    expect(() => assertSafePath("/subscriptions/../../admin")).toThrow("Path traversal is not allowed");
  });

  test("encoded traversal and encoded separators are refused", () => {
    expect(() => assertSafePath("/subscriptions/%2e%2e/%2e%2e/admin")).toThrow("Encoded path traversal");
    expect(() => assertSafePath("/subscriptions/a%2fb")).toThrow("Encoded path traversal");
    expect(() => assertSafePath("/subscriptions/a%5cb")).toThrow("Encoded path traversal");
  });

  test("query and fragment delimiters inside the path are refused", () => {
    expect(() => assertSafePath("/subscriptions/sub?api-version=evil")).toThrow("Unsafe character in path");
    expect(() => assertSafePath("/subscriptions/sub#fragment")).toThrow("Unsafe character in path");
    expect(() => assertSafePath("/subscriptions/sub\u0000")).toThrow("Unsafe character in path");
  });

  test("SecureClient.buildUrl refuses traversal on every request", () => {
    const client = createSecureClient({ fetch: jsonFetch({}) });
    expect(() => client.buildUrl("/providers/../../../secrets")).toThrow("Path traversal is not allowed");
  });

  test("path parameters carrying traversal are refused, safe ones are encoded", () => {
    const client = new OrchidClient({ fetch: jsonFetch({}) });
    const hostile = `/subscriptions/${encodeURIComponent("../../admin")}/providers/Microsoft.NetApp/operations`;
    expect(() => client.buildUrl(hostile)).toThrow("Encoded path traversal");
    const safe = client.buildUrl(
      `/subscriptions/${encodeURIComponent("sub 1")}/providers/Microsoft.NetApp/operations`
    );
    expect(safe.origin).toBe("https://management.azure.com");
    expect(safe.pathname).toContain("sub%201");
  });
});

describe("red-team: prototype pollution", () => {
  test("pollution keys are stripped from nested JSON", () => {
    const hostile: unknown = JSON.parse('{"__proto__":{"polluted":true},"safe":1,"nested":{"constructor":{"x":1}}}');
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.safe).toBe(1);
    expect(Object.keys(clean.nested as Record<string, unknown>).length).toBe(0);
  });

  test("SecureClient sanitizes the outgoing JSON body", async () => {
    let sent = "";
    const fetchImpl: FetchLike = async (_input, init) => {
      sent = typeof init?.body === "string" ? init.body : "";
      return new Response(JSON.stringify({}), { status: 200 });
    };
    const client = new SecureClient({ fetch: fetchImpl });
    const polluted: unknown = JSON.parse('{"location":"eastus","__proto__":{"isAdmin":true},"tags":{"a":"b"}}');
    await client.accountsCreateOrUpdate(accountParams, polluted as never);
    expect(sent).not.toContain("__proto__");
    expect(JSON.parse(sent)).toEqual({ location: "eastus", tags: { a: "b" } });
  });

  test("MCP tag schema never surfaces a polluted prototype key", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "snapshots_update");
    if (!tool) {
      throw new Error("snapshots_update tool missing");
    }
    const hostile: unknown = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","accountName":"a","poolName":"p","volumeName":"v","snapshotName":"n","body":{"tags":{"__proto__":"x","env":"test"}}}'
    );
    const parsed = tool.inputSchema.safeParse(hostile);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    if (parsed.success) {
      const tags = (parsed.data as { body: { tags: Record<string, string> } }).body.tags;
      expect(Object.prototype.hasOwnProperty.call(tags, "__proto__")).toBe(false);
      expect(tags.env).toBe("test");
    } else {
      expect(parsed.success).toBe(false);
    }
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in a header value is refused", () => {
    expect(() => assertSafeHeaderValue("X-Test", "a\r\nX-Injected: 1")).toThrow("Invalid control character");
    expect(() => assertSafeHeaderValue("X-Test", "a\nX-Injected: 1")).toThrow("Invalid control character");
    expect(() => assertSafeHeaderValue("X-Test", "a\u0000b")).toThrow("Invalid control character");
  });

  test("malformed header names are refused", () => {
    expect(() => assertSafeHeaderValue("X-Test: evil", "v")).toThrow("Invalid header name");
  });

  test("constructor refuses CRLF in custom headers", () => {
    expect(() => new OrchidClient({ headers: { "X-Evil": "v\nX-Other: 1" } })).toThrow(
      "Invalid control character"
    );
  });

  test("CRLF in the bearer token is refused before any request is sent", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "token\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid control character");
    expect(calls).toBe(0);
  });

  test("SecureClient forwards only sanitized headers to fetch", async () => {
    let seen: Headers | undefined;
    const fetchImpl: FetchLike = async (_input, init) => {
      seen = new Headers(init?.headers);
      return new Response("{}", { status: 200 });
    };
    const client = new SecureClient({ fetch: fetchImpl, accessToken: TOKEN });
    await client.operationsList();
    expect(seen?.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(seen?.get("X-Injected")).toBeNull();
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deeply nested payload is refused before schema parsing", async () => {
    let deep: unknown = { leaf: true };
    for (let index = 0; index < 200; index += 1) {
      deep = { nested: deep };
    }
    expect(() => assertDepth(deep, DEFAULT_LIMITS.maxDepth)).toThrow("Payload nesting exceeds");
    const tool = MCP_TOOLS.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, extra: deep });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting exceeds");
  });

  test("oversized string fields are refused by the bounded schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const huge = "a".repeat(64 * 1024);
    expect(tool.inputSchema.safeParse({ ...accountParams, accountName: huge }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...accountParams, accountName: ACCOUNT }).success).toBe(true);
  });

  test("oversized response bodies are refused", async () => {
    const response = new Response(JSON.stringify({ value: "x".repeat(2_000) }), { status: 200 });
    await expect(guardResponse(response, { maxBytes: 128, maxDepth: 8 })).rejects.toThrow(
      "Response body exceeds 128 bytes"
    );
  });

  test("deeply nested response bodies are refused", async () => {
    let deep: unknown = 1;
    for (let index = 0; index < 40; index += 1) {
      deep = [deep];
    }
    const response = new Response(JSON.stringify(deep), { status: 200 });
    await expect(guardResponse(response, { maxBytes: 100_000, maxDepth: 8 })).rejects.toThrow(
      "Payload nesting exceeds 8 levels"
    );
  });

  test("MCP identifier schemas refuse traversal and control characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "pools_get");
    if (!tool) {
      throw new Error("pools_get tool missing");
    }
    const base = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
    expect(tool.inputSchema.safeParse({ ...base, poolName: "../../admin" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, poolName: "pool\u0000name" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, poolName: POOL }).success).toBe(true);
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("redactSecrets removes every token occurrence", () => {
    expect(redactSecrets(`Bearer ${TOKEN} failed; ${TOKEN}`, [TOKEN])).toBe(
      "Bearer [redacted] failed; [redacted]"
    );
  });

  test("network errors never surface the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed with Authorization: Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("HTTP error messages never surface the bearer token", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response(`{"echo":"${TOKEN}"}`, { status: 400 }),
      accessToken: TOKEN,
      maxRetries: 0,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(TOKEN);
  });

  test("concurrent callers trigger exactly one OAuth refresh", async () => {
    let resolveRefresh: (value: string) => void = () => undefined;
    const provider = new TokenProvider({
      ttlMs: 1_000,
      refresh: () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    });
    const waiters = Array.from({ length: 8 }, () => provider.getToken());
    expect(provider.refreshes).toBe(1);
    resolveRefresh("fresh-token");
    const tokens = await Promise.all(waiters);
    expect(new Set(tokens)).toEqual(new Set(["fresh-token"]));
    expect(provider.refreshes).toBe(1);
    expect(await provider.getToken()).toBe("fresh-token");
    expect(provider.refreshes).toBe(1);
  });

  test("a failed refresh is not cached and redacts the previous token", async () => {
    let step = 0;
    const provider = new TokenProvider({
      ttlMs: 0,
      refresh: async () => {
        step += 1;
        if (step === 1) {
          return "old-token";
        }
        if (step === 2) {
          throw new Error("refresh rejected for old-token");
        }
        return "recovered-token";
      },
    });
    expect(await provider.getToken()).toBe("old-token");
    const failure = await provider.getToken().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    expect((failure as Error).message).not.toContain("old-token");
    expect(await provider.getToken()).toBe("recovered-token");
    expect(provider.refreshes).toBe(3);
  });

  test("SingleFlight coalesces concurrent tasks and releases after settle", async () => {
    let runs = 0;
    const flight = new SingleFlight(async () => {
      runs += 1;
      return runs;
    });
    const results = await Promise.all([flight.run(), flight.run(), flight.run()]);
    expect(results).toEqual([1, 1, 1]);
    expect(await flight.run()).toBe(2);
  });

  test("MCP tool errors never echo the bound token", async () => {
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error(`boom ${TOKEN}`);
      },
      accessToken: TOKEN,
      maxRetries: 0,
    });
    const tool = createMcpTools(client).find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });
});

describe("red-team: hostile input does not break the happy path", () => {
  test("every tool still rejects unknown keys and accepts a valid snapshot request", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const snapshotTool = MCP_TOOLS.find((entry) => entry.name === "snapshots_get");
    if (!snapshotTool) {
      throw new Error("snapshots_get tool missing");
    }
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      snapshotName: SNAPSHOT,
    };
    expect(snapshotTool.inputSchema.safeParse(params).success).toBe(true);
  });
});
