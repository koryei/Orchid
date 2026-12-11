import { describe, expect, test } from "bun:test";
import { PATHS } from "../src/client";
import { HardenedGlacierClient, guardedFetch } from "../src/hardened";
import { callToolHardened, requireTool } from "../src/mcp-guard";
import {
  AuthTokenProvider,
  UnsafeInputError,
  assertSafeHeader,
  assertSafeJson,
  assertSafeQueryKey,
  jsonSafetyProblem,
  redactSecrets,
  redactUrl,
} from "../src/security";

const BASE = "https://glacier.us-east-1.amazonaws.com";
const ACCOUNT = "111122223333";
const VAULT = "my-vault";
const TOKEN = "SUPERSECRETTOKEN123";

function hardened(): HardenedGlacierClient {
  return new HardenedGlacierClient();
}

function noopFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => new Response("{}", { status: 200 });
  return impl as unknown as typeof globalThis.fetch;
}

function jsonHeaders(raw: string): Record<string, string> {
  return JSON.parse(raw) as unknown as Record<string, string>;
}

describe("origin override and SSRF", () => {
  test("refuses credential-bearing, relative and non-HTTP base URLs", () => {
    expect(() => new HardenedGlacierClient({ baseUrl: "http://user:pass@evil.example" })).toThrow(
      /credentials/
    );
    expect(() => new HardenedGlacierClient({ baseUrl: "file:///etc/passwd" })).toThrow(/protocol/);
    expect(() => new HardenedGlacierClient({ baseUrl: "not-a-url" })).toThrow(/absolute/);
  });

  test("keeps every resolved URL on the pinned origin", () => {
    const client = hardened();
    expect(client.pinnedOrigin).toBe(BASE);
    const url = client.buildUrl(PATHS.vault, {
      accountId: ACCOUNT,
      vaultName: "//evil.example/steal",
    });
    expect(new URL(url).origin).toBe(BASE);
    expect(() =>
      client.buildUrl("/{accountId}//evil.example", { accountId: ACCOUNT })
    ).not.toThrow();
    expect(new URL(url).hostname).toBe("glacier.us-east-1.amazonaws.com");
  });
});

describe("path traversal", () => {
  test("rejects dot-segments, encoded slashes, backslashes and control characters", () => {
    const client = hardened();
    expect(() =>
      client.buildUrl(PATHS.vault, { accountId: ACCOUNT, vaultName: "../../admin" })
    ).toThrow(UnsafeInputError);
    expect(() =>
      client.buildUrl(PATHS.vault, { accountId: ACCOUNT, vaultName: "%2e%2e%2fadmin" })
    ).toThrow(/traversal/);
    expect(() =>
      client.buildUrl(PATHS.archive, { accountId: ACCOUNT, vaultName: VAULT, archiveId: "a\\b" })
    ).toThrow(/traversal/);
    expect(() =>
      client.buildUrl(PATHS.vault, { accountId: ACCOUNT, vaultName: "a\r\nb" })
    ).toThrow(/control/);
    expect(() => client.buildUrl(PATHS.vault, { accountId: ACCOUNT, vaultName: "" })).toThrow(
      /Empty path parameter/
    );
  });
});

describe("prototype pollution", () => {
  test("rejects __proto__ and constructor keys in JSON payloads", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => assertSafeJson(polluted)).toThrow(/Prototype pollution/);
    expect(jsonSafetyProblem(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toContain(
      "Prototype pollution"
    );
    expect(() => assertSafeJson({ ok: 1 })).not.toThrow();
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects polluting query keys without touching Object.prototype", () => {
    const client = hardened();
    expect(() => assertSafeQueryKey("__proto__")).toThrow(UnsafeInputError);
    expect(() =>
      client.buildUrl(PATHS.vaults, { accountId: ACCOUNT }, jsonHeaders('{"__proto__":"1"}'))
    ).toThrow(/Prototype pollution/);
    expect(() =>
      client.buildUrl(PATHS.vaults, { accountId: ACCOUNT }, { "bad key": "1" })
    ).toThrow(/Invalid query parameter name/);
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("rejects polluting keys in MCP tool input", async () => {
    const input = JSON.parse('{"accountId":"-","vaultName":"v","Tags":{"__proto__":"x"}}');
    await expect(callToolHardened("AddTagsToVault", input)).rejects.toThrow(/Prototype pollution/);
  });
});

describe("CRLF and header injection", () => {
  test("rejects header values carrying CRLF and malformed names", () => {
    expect(() => assertSafeHeader("X-Evil", "a\r\nSet-Cookie: pwned")).toThrow(/control/);
    expect(() => assertSafeHeader("Bad Name", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("__proto__", "v")).toThrow(/Prototype pollution/);
    expect(() => assertSafeHeader("X-Ok", "fine")).not.toThrow();
  });

  test("guarded fetch neutralises injected headers before the transport runs", async () => {
    const guarded = guardedFetch(noopFetch(), []);
    await expect(
      guarded(`${BASE}/x`, { headers: jsonHeaders('{"X-Evil":"a\\r\\nX-Injected: 1"}') })
    ).rejects.toThrow(UnsafeInputError);
    await expect(
      guarded(`${BASE}/x`, { headers: jsonHeaders('{"__proto__":"v"}') })
    ).rejects.toThrow(UnsafeInputError);
    await expect(guarded(`${BASE}/x`, { headers: { "X-Ok": "fine" } })).resolves.toBeDefined();
  });
});

describe("ReDoS, oversized and deeply nested payloads", () => {
  test("rejects unbounded nesting and node explosions", () => {
    const deep = JSON.parse(`${"[".repeat(60)}${"]".repeat(60)}`);
    expect(() => assertSafeJson(deep)).toThrow(/depth/);
    const wide = JSON.parse(JSON.stringify(Array.from({ length: 5000 }, () => 1)));
    expect(() => assertSafeJson(wide)).toThrow(/nodes/);
    expect(() => assertSafeJson({ a: [1, 2, { b: "c" }] })).not.toThrow();
  });

  test("MCP schemas reject hostile strings in linear time", () => {
    const tool = requireTool("CreateVault");
    const started = Date.now();
    const result = tool.inputSchema.safeParse({
      accountId: ACCOUNT,
      vaultName: `${"a.".repeat(50_000)}${"!".repeat(5_000)}`,
    });
    const elapsed = Date.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("deeply nested MCP input is refused before the Zod schema runs", async () => {
    const nested = JSON.parse(`${"[".repeat(60)}${"]".repeat(60)}`);
    await expect(
      callToolHardened("InitiateJob", { accountId: "-", vaultName: VAULT, jobParameters: nested })
    ).rejects.toThrow(/depth/);
    await expect(callToolHardened("NoSuchTool", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

describe("token leakage and refresh races", () => {
  test("transport errors never echo the credential", async () => {
    const leaking = (async (): Promise<Response> => {
      throw new Error(`connection reset while sending ${TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new HardenedGlacierClient({
      fetch: leaking,
      headers: { "X-Amz-Security-Token": TOKEN },
      maxRetries: 0,
    });
    let message = "";
    try {
      await client.createVault({ accountId: ACCOUNT, vaultName: VAULT });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message.includes(TOKEN)).toBe(false);
  });

  test("redaction helpers hide secrets in URLs and logs", () => {
    expect(redactUrl(`${BASE}/x?token=${TOKEN}&limit=1`)).toContain("token=***");
    expect(redactUrl(`${BASE}/x?token=${TOKEN}&limit=1`)).not.toContain(TOKEN);
    expect(redactSecrets(`log ${TOKEN} end`, [TOKEN])).toBe("log *** end");
  });

  test("concurrent refreshes collapse into a single token request", async () => {
    let calls = 0;
    const provider = new AuthTokenProvider(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-one";
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => provider.get()));
    expect(new Set(tokens).size).toBe(1);
    expect(calls).toBe(1);
    expect(provider.refreshCount).toBe(1);
    provider.invalidate();
    await provider.get();
    expect(calls).toBe(2);
  });

  test("failed refresh reports no token material and empty tokens are refused", async () => {
    const failing = new AuthTokenProvider(async () => {
      throw new Error(`refresh rejected for ${TOKEN}`);
    });
    let message = "";
    try {
      await failing.get();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Token refresh failed");
    expect(message.includes(TOKEN)).toBe(false);
    const empty = new AuthTokenProvider(async () => "");
    await expect(empty.get()).rejects.toThrow(/empty token/);
  });
});
