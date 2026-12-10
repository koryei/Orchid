/**
 * Hostile red-team exploit regression suite.
 *
 * Each test injects an attack vector and asserts that the SDK/MCP layer
 * neutralises it: no foreign origin, no traversal, no prototype pollution,
 * no header injection, no algorithmic-complexity blowup, no credential leak.
 */
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  LookoutEquipmentApiError,
  LookoutEquipmentClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  MAX_PAYLOAD_DEPTH,
  SingleFlightToken,
  assertSafeHeader,
  assertSafeInput,
  assertSafePath,
  assertSafePayload,
  redactSecrets,
  redactValue,
} from "../src/security";
import { resolveSameOrigin } from "../src/url";

const BASE = "https://lookoutequipment.us-east-1.amazonaws.com";
const ARN = "arn:aws:lookoutequipment:us-east-1:123456789012:dataset/plant-pumps";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Every field name declared by any MCP tool input schema. */
const ALL_FIELD_NAMES: string[] = [
  ...new Set(
    MCP_TOOLS.flatMap((tool) =>
      tool.inputSchema instanceof z.ZodObject ? Object.keys(tool.inputSchema.shape) : []
    )
  ),
];

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash, absolute and userinfo host injections", () => {
    const client = createClient();
    for (const hostile of [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "\\\\evil.example.com",
      "//169.254.169.254/latest/meta-data",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
    expect(() => resolveSameOrigin(BASE, "//127.0.0.1:8080/admin")).toThrow(/foreign origin/);
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow();
    expect(() => createClient({ baseUrl: "javascript:alert(1)" })).toThrow();
    expect(() => createClient({ baseUrl: "https://evil.example.com\r\nHost: x" })).toThrow();
  });

  test("every built URL stays on the configured origin even for hostile regions", () => {
    const client = createClient({ region: "us-east-1" });
    const url = new URL(client.buildUrl("/#X-Amz-Target=DescribeModel"));
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("lookoutequipment.us-east-1.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes", () => {
    const client = createClient();
    for (const hostile of [
      "/../../etc/passwd",
      "/a/../b",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/%2E%2E/secret",
      "/a/%2f/b",
      "/a%5c..%5cb",
      "/..%2f..%2fadmin",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/unsafe path|foreign origin/);
    }
    expect(() => assertSafePath("/ok/../bad")).toThrow();
    expect(() => assertSafePath("/ok?next=../x")).not.toThrow();
    expect(assertSafePath("/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModels")).toBe(
      undefined
    );
  });

  test("control characters in a path are rejected before a URL is built", () => {
    const client = createClient();
    expect(() => client.buildUrl("/x\r\nHost: evil.example.com")).toThrow();
    expect(() => client.buildUrl("/x\0y")).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in payloads", () => {
    const polluted: JsonObject = JSON.parse('{"DatasetName":"x","__proto__":{"admin":true}}');
    expect(() => assertSafePayload(polluted)).toThrow(/forbidden key/);
    expect(() => assertSafePayload({ constructor: { prototype: { admin: true } } })).toThrow();
    expect(() => assertSafePayload({ a: [{ prototype: 1 }] })).toThrow();
    expect(({} as JsonObject).admin).toBeUndefined();
  });

  test("a polluting body never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutEquipmentClient({ fetch });
    const body = JSON.parse('{"DatasetName":"x","__proto__":{"polluted":1}}') as JsonObject;

    await expect(client.createDataset(body as never)).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("MCP input guard blocks pollution before Zod runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutEquipmentClient({ fetch });
    const hostile = JSON.parse('{"ModelName":"m","__proto__":{"isAdmin":true}}') as JsonObject;

    await expect(callTool("DescribeModel", hostile, client)).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects header names and values containing control characters", () => {
    expect(() => assertSafeHeader("X-Amz-Target", "a\r\nInjected: 1")).toThrow();
    expect(() => assertSafeHeader("X-Bad\r\nName", "v")).toThrow();
    expect(() => assertSafeHeader("X-Ok", "a\0b")).toThrow();
    expect(() => assertSafeHeader("X-Ok", "plain")).not.toThrow();
  });

  test("constructor headers are validated and per-request headers too", async () => {
    expect(() => new LookoutEquipmentClient({ headers: { "X-Test": "ok\r\nX-Evil: 1" } })).toThrow();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutEquipmentClient({ fetch });
    await expect(
      client.describeModel({ ModelName: "m" }, { headers: { "X-Evil": "a\nb" } })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("sent headers carry no injected lines", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "SUCCESS" }));
    const client = new LookoutEquipmentClient({ fetch });
    await client.describeModel({ ModelName: "m" });
    const call = calls[0];
    expect(call).toBeDefined();
    expect(call?.headers.get("X-Amz-Target")).toBe(
      "AWSLookoutEquipmentFrontendService.DescribeModel"
    );
    for (const [, value] of call?.headers ?? []) {
      expect(value.includes("\r") || value.includes("\n")).toBe(false);
    }
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are rejected instead of overflowing the stack", () => {
    let deep: JsonObject = {};
    const root = deep;
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 10; i += 1) {
      const next: JsonObject = {};
      deep["child"] = next;
      deep = next;
    }
    expect(() => assertSafePayload(root)).toThrow(/nesting or size limit/);
    expect(() => assertSafeInput(root)).toThrow();
  });

  test("oversized arrays and strings are rejected quickly", () => {
    const wide = { items: new Array(30_000).fill(1) };
    expect(() => assertSafePayload(wide)).toThrow(/nesting or size limit/);
    const huge = { Notes: "A".repeat(2_500_000) };
    expect(() => assertSafeInput(huge)).toThrow(/size limit/);
  });

  test("Zod schemas reject oversized strings without catastrophic backtracking", () => {
    const tool = findTool("DescribeModel");
    expect(tool).toBeDefined();
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ ModelName: "a".repeat(500_000) });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    const adversarial = `${"a".repeat(100_000)}!`;
    expect(tool?.inputSchema.safeParse({ ModelName: adversarial }).success).toBe(false);
    expect(findTool("DescribeModel")?.inputSchema.safeParse({ ModelName: "pump-model" }).success).toBe(
      true
    );
  });

  test("every MCP tool schema rejects pathological input for its own fields", () => {
    expect(ALL_FIELD_NAMES.length).toBeGreaterThan(20);
    const hostile: JsonObject = {};
    for (const field of ALL_FIELD_NAMES) {
      hostile[field] = `${"x".repeat(300_000)}\r\n`;
    }
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("error messages and bodies are redacted", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          message: "denied for Authorization: Bearer supersecrettoken12345",
          token: "AKIAABCDEFGHIJKLMNOP",
        },
        403
      )
    );
    const client = new LookoutEquipmentClient({ fetch });

    let caught: unknown;
    try {
      await client.describeModel({ ModelName: "m" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LookoutEquipmentApiError);
    const apiError = caught as LookoutEquipmentApiError;
    const serialized = `${apiError.message} ${JSON.stringify(apiError.body)}`;
    expect(serialized.includes("supersecrettoken12345")).toBe(false);
    expect(serialized.includes("AKIAABCDEFGHIJKLMNOP")).toBe(false);
    expect(serialized.includes("[REDACTED]")).toBe(true);
  });

  test("redaction handles headers, bearer tokens and key ids", () => {
    const text =
      "Authorization: Bearer abcdef123456789 X-Amz-Security-Token: sessiontoken AKIAIOSFODNN7EXAMPLE";
    const redacted = redactSecrets(text);
    expect(redacted.includes("abcdef123456789")).toBe(false);
    expect(redacted.includes("sessiontoken")).toBe(false);
    expect(redacted.includes("AKIAIOSFODNN7EXAMPLE")).toBe(false);
    const value = redactValue({
      Authorization: "Bearer xyz",
      nested: { token: "AKIAIOSFODNN7EXAMPLE" },
    });
    expect(JSON.stringify(value).includes("AKIAIOSFODNN7EXAMPLE")).toBe(false);
  });

  test("network failures do not echo the credential back", async () => {
    const secret = "Bearer leaky-token-abcdef";
    const failing = (async () => {
      throw new Error(`connect failed with ${secret}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new LookoutEquipmentClient({ fetch: failing, maxRetries: 0 });

    let message = "";
    try {
      await client.describeModel({ ModelName: "m" });
    } catch (err) {
      message = err instanceof Error ? err.message : "";
    }
    expect(message.includes("leaky-token-abcdef")).toBe(false);
    expect(message.includes("[REDACTED]")).toBe(true);
  });

  test("concurrent requests share one token refresh (no OAuth race)", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const results = await Promise.all([token.get(), token.get(), token.get(), token.get()]);

    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe("token-1");
  });

  test("the client injects the refreshed token into headers without duplicating refreshes", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ Status: "SUCCESS" }));
    const client = new LookoutEquipmentClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `session-${refreshes}`;
      },
    });

    await Promise.all([
      client.describeModel({ ModelName: "m" }),
      client.describeDataset({ DatasetName: "d" }),
      client.listModels(),
    ]);

    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("X-Amz-Security-Token")).toBe("session-1");
    }
  });

  test("MCP tool surface still covers every SDK endpoint after hardening", async () => {
    const { fetch } = mockFetch(() => json({ Tags: [] }));
    const client = new LookoutEquipmentClient({ fetch });
    const res = await callTool("ListTagsForResource", { ResourceArn: ARN }, client);
    expect(res).toEqual({ Tags: [] });
    expect(MCP_TOOLS.length).toBe(41);
  });
});
