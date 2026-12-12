import { describe, expect, test } from "bun:test";
import { ComprehendMedicalClient } from "../src/client";
import { CredentialRefresher, findGuardedTool } from "../src/guarded";
import { assertSafeBaseUrl, assertSafePath, createHardenedClient, guardedFetch } from "../src/hardened";
import {
  MAX_PAYLOAD_STRING,
  SecurityError,
  SingleFlight,
  assertSafePayload,
  errorMessage,
  redactSecrets,
  sanitizeHeaders,
} from "../src/security";
import { findTool } from "../src/mcp";

const ORIGIN = "https://comprehendmedical.us-east-1.amazonaws.com";

function okFetch(): typeof globalThis.fetch {
  return (async () => new Response("{}", { status: 200 })) as unknown as typeof globalThis.fetch;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses non-HTTPS, credential-bearing and query-bearing base URLs", () => {
    expect(assertSafeBaseUrl(ORIGIN)).toBe(ORIGIN);
    expect(() => assertSafeBaseUrl("http://comprehendmedical.us-east-1.amazonaws.com")).toThrow(
      SecurityError
    );
    expect(() => assertSafeBaseUrl("https://user:pass@evil.example.com")).toThrow(SecurityError);
    expect(() => assertSafeBaseUrl(`${ORIGIN}?next=https://evil.example.com`)).toThrow(SecurityError);
    expect(() => assertSafeBaseUrl("not a url")).toThrow(SecurityError);
  });

  test("guarded fetch refuses a foreign origin and a smuggled path", async () => {
    const guard = guardedFetch(okFetch(), ORIGIN);
    await expect(guard("https://evil.example.com/")).rejects.toThrow(/foreign origin/);
    await expect(guard("http://comprehendmedical.us-east-1.amazonaws.com/")).rejects.toThrow(
      /foreign origin/
    );
    const response = await guard(`${ORIGIN}/`);
    expect(response.status).toBe(200);
  });

  test("hardened client locks every request onto the configured origin", () => {
    const client = createHardenedClient();
    expect(new URL(client.buildUrl("/")).origin).toBe(ORIGIN);
    expect(() => client.buildUrl("/../admin")).toThrow(SecurityError);
    expect(() => createHardenedClient({ baseUrl: "http://evil.example.com" })).toThrow(SecurityError);
  });
});

describe("redteam: path traversal", () => {
  test("refuses plain, encoded, double-encoded and backslash traversal", () => {
    for (const path of [
      "/../etc/passwd",
      "/a/../../b",
      "/%2e%2e/%2e%2e/etc",
      "/%252e%252e%252fetc",
      "/a\\..\\b",
      "/a%00b",
    ]) {
      expect(() => assertSafePath(path)).toThrow(SecurityError);
    }
    expect(() => assertSafePath("/jobs/%E0%A4%A")).toThrow(/malformed percent-encoding/);
    expect(() => assertSafePath("/jobs/j-1")).not.toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in parsed JSON", () => {
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => assertSafePayload(protoAttack)).toThrow(/unsafe object key/);
    expect(() => assertSafePayload(ctorAttack)).toThrow(/unsafe object key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("Zod tool schema strips pollution keys instead of merging them", () => {
    const tool = findTool("DetectPHI");
    if (tool === undefined) {
      throw new Error("DetectPHI tool is missing");
    }
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"Text":"clinical"}') as unknown;
    const parsed = tool.inputSchema.safeParse(hostile);
    expect(parsed.success).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in header values, bad names and reserved headers", () => {
    expect(() => sanitizeHeaders({ "X-Trace": "ok" })).not.toThrow();
    expect(() => sanitizeHeaders({ "X-Trace": "value\r\nX-Evil: 1" })).toThrow(
      /control characters/
    );
    expect(() => sanitizeHeaders({ "Bad Header": "x" })).toThrow(/invalid header name/);
    expect(() => sanitizeHeaders({ Host: "evil.example.com" })).toThrow(/reserved header/);
    expect(() => sanitizeHeaders({ "X-Amz-Target": "Other.Operation" })).toThrow(/reserved header/);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deep nesting, oversized strings and key floods", () => {
    let nested: unknown = {};
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    expect(() => assertSafePayload(nested)).toThrow(/nested too deeply/);
    expect(() => assertSafePayload({ Text: "x".repeat(MAX_PAYLOAD_STRING + 1) })).toThrow(
      /oversized string/
    );
    const flood: Record<string, number> = {};
    for (let i = 0; i < 2000; i += 1) {
      flood[`k${i}`] = i;
    }
    expect(() => assertSafePayload(flood)).toThrow(/too many keys/);
    expect(() => assertSafePayload(new Date())).toThrow(/non-plain object/);
  });

  test("Zod schemas reject oversized and pathological strings quickly", () => {
    const tool = findTool("DetectPHI");
    const jobTool = findTool("DescribePHIDetectionJob");
    if (tool === undefined || jobTool === undefined) {
      throw new Error("expected tools are missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ Text: "a".repeat(500_000) }).success).toBe(false);
    expect(jobTool.inputSchema.safeParse({ JobId: "a".repeat(100_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts credentials from error messages", async () => {
    const token = "super-secret-token-value";
    const failing = (async () => {
      throw new Error(`upstream rejected credential ${token}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new ComprehendMedicalClient({ fetch: failing, maxRetries: 0 });
    const tool = findGuardedTool("DetectPHI");
    if (tool === undefined) {
      throw new Error("DetectPHI guarded tool is missing");
    }
    let message = "";
    try {
      await tool.safeHandler({ Text: "clinical" }, client, [token]);
    } catch (error) {
      message = errorMessage(error);
    }
    expect(message).toContain("[redacted]");
    expect(message).not.toContain(token);
    expect(redactSecrets(`Bearer ${token}`, [token])).not.toContain(token);
  });

  test("concurrent token refreshes collapse into a single flight", async () => {
    let issued = 0;
    const refresher = new CredentialRefresher(async () => {
      issued += 1;
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all([
      refresher.token(),
      refresher.token(),
      refresher.token(),
      refresher.token(),
    ]);
    expect(new Set(tokens).size).toBe(1);
    expect(refresher.refreshCount).toBe(1);
    expect(issued).toBe(1);
  });

  test("SingleFlight starts one task and resets after settlement", async () => {
    const flight = new SingleFlight<number>();
    let runs = 0;
    const task = async (): Promise<number> => {
      runs += 1;
      return 7;
    };
    expect(await Promise.all([flight.run(task), flight.run(task)])).toEqual([7, 7]);
    expect(flight.started).toBe(1);
    expect(await flight.run(task)).toBe(7);
    expect(runs).toBe(2);
  });
});
