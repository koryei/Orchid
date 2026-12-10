import { describe, expect, test } from "bun:test";
import {
  BalancePlatformClient,
  DEFAULT_BASE_URL,
  TokenRefresher,
  assertSafeHeader,
  assertSafePathParam,
  buildQuery,
  fillPath,
  findHostileInput,
  redactUrl,
  sanitizeJsonValue,
  type AccountHolderInfo,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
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

const BASE = DEFAULT_BASE_URL;

describe("redteam: SSRF and origin override", () => {
  test("absolute path parameters cannot repoint the request at a foreign host", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });

    await client.getAccountHolder("//evil.example.com/steal");

    expect(calls).toHaveLength(1);
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.host).toBe("balanceplatform-api-test.adyen.com");
    expect(url.pathname.startsWith("/bcl/v2/accountHolders/")).toBe(true);
  });

  test("baseUrl rejects non-http protocols and embedded credentials", () => {
    expect(() => new BalancePlatformClient({ baseUrl: "file:///etc/passwd" })).toThrow();
    expect(() => new BalancePlatformClient({ baseUrl: "javascript:alert(1)" })).toThrow();
    expect(() => new BalancePlatformClient({ baseUrl: "https://user:pass@adyen.com" })).toThrow();
    expect(() => new BalancePlatformClient({ baseUrl: "not a url" })).toThrow();
  });

  test("buildUrl refuses to leave the configured base path", () => {
    const client = new BalancePlatformClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/../../admin")).toThrow(/outside of the configured base path/);
    expect(client.buildUrl("/accountHolders")).toBe(`${BASE}/accountHolders`);
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot, encoded slash and backslash are rejected", () => {
    for (const hostile of [
      "../accountHolders",
      "..%2f..%2fadmin",
      "%2e%2e%2fadmin",
      "AH1\\..\\admin",
      "AH1%00",
    ]) {
      expect(() => assertSafePathParam("id", hostile)).toThrow(/Unsafe path parameter|Invalid path parameter/);
      expect(() => fillPath("/accountHolders/{id}", { id: hostile })).toThrow();
    }
  });

  test("CRLF in a path parameter is rejected", () => {
    expect(() => assertSafePathParam("id", "AH1\r\nHost: evil.example.com")).toThrow(
      /Invalid path parameter/
    );
  });

  test("harmless identifiers are still accepted and encoded", () => {
    expect(fillPath("/accountHolders/{id}", { id: "AH/1" })).toBe("/accountHolders/AH%2F1");
    expect(fillPath("/accountHolders/{id}", { id: "AH_1-a.b" })).toBe("/accountHolders/AH_1-a.b");
  });

  test("MCP tools reject traversal in path parameters before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BalancePlatformClient({ fetch });

    await expect(callTool("getAccountHolder", { id: "../../balanceAccounts" }, client)).rejects.toThrow();
    await expect(
      callTool("deleteSweep", { balanceAccountId: "BA1", sweepId: "%2e%2e%2fadmin" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJsonValue drops __proto__/constructor/prototype without polluting Object.prototype", () => {
    const hostile = JSON.parse(
      '{"metadata":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":"ok"}}'
    ) as JsonObject;

    const clean = sanitizeJsonValue(hostile) as JsonObject;
    const metadata = clean.metadata as JsonObject;
    expect(Object.keys(metadata)).toEqual(["safe"]);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("request bodies sent over the wire never contain polluting keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });
    const body = JSON.parse(
      '{"legalEntityId":"LE1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as AccountHolderInfo;

    await client.createAccountHolder(body);

    const sent = JSON.parse((calls[0] as RecordedCall).body ?? "{}") as JsonObject;
    expect(sent.legalEntityId).toBe("LE1");
    expect(Object.keys(sent).sort()).toEqual(["legalEntityId"]);
  });

  test("query serialization skips polluting keys", () => {
    const query = JSON.parse('{"limit":5,"__proto__":"x","constructor":"y"}') as JsonObject;
    expect(buildQuery(query)).toBe("?limit=5");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with control characters are rejected", () => {
    expect(() => assertSafeHeader("X-Api-Key", "abc\r\nX-Injected: 1")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("X-Bad\r\nName", "abc")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("X-Ok", "plain-value")).not.toThrow();
  });

  test("constructor headers are validated and per-request headers cannot smuggle CRLF", async () => {
    expect(
      () => new BalancePlatformClient({ headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })
    ).toThrow();

    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch });

    await expect(
      client.getAccountHolder("AH1", { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow(/Invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("legitimate custom headers still reach the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AH1", legalEntityId: "LE1" }));
    const client = new BalancePlatformClient({ fetch, headers: { "X-Api-Key": "key-1" } });

    await client.getAccountHolder("AH1", { headers: { "X-Request-Id": "req-1" } });

    const call = calls[0] as RecordedCall;
    expect(call.headers.get("X-Api-Key")).toBe("key-1");
    expect(call.headers.get("X-Request-Id")).toBe("req-1");
  });
});

describe("redteam: ReDoS and payload denial-of-service in MCP schemas", () => {
  test("deeply nested payloads are rejected without exhausting the stack", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      nested = { next: nested };
    }
    expect(findHostileInput(nested)).toBe("Input exceeds the maximum nesting depth");

    const tool = findTool("validateBankAccountIdentification");
    expect(tool?.inputSchema.safeParse({ accountIdentification: nested }).success).toBe(false);
  });

  test("oversized and node-heavy payloads are rejected", () => {
    const hugeString = "a".repeat(300 * 1024);
    expect(findHostileInput({ description: hugeString })).toBe(
      "Input exceeds the maximum payload size"
    );

    const wide = Array.from({ length: 6_000 }, (_unused, index) => index);
    expect(findHostileInput({ priorities: wide })).toBe("Input exceeds the maximum node count");
  });

  test("prototype-polluting keys are rejected by every hardened MCP schema", () => {
    const hostile = JSON.parse('{"id":"AH1","__proto__":{"polluted":true}}') as JsonObject;
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
  });

  test("a realistic adversarial-vector shaped payload is rejected quickly", () => {
    const started = performance.now();
    const hostile = { id: "AH1", metadata: { ["__proto__"]: { nested: { deep: "x" } } } };
    const result = findTool("getAccountHolder")?.inputSchema.safeParse(hostile);
    const elapsed = performance.now() - started;

    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
  });
});

describe("redteam: auth token handling", () => {
  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all([
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
    ]);

    expect(refreshes).toBe(1);
    expect(tokens).toEqual(["token-1", "token-1", "token-1", "token-1"]);
  });

  test("a 401 invalidates the cached token so the next request refreshes it", async () => {
    let issued = 0;
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ errorCode: "unauthorized" }, 401);
      }
      return json({ id: "AH1", legalEntityId: "LE1" });
    });
    const client = new BalancePlatformClient({
      fetch,
      maxRetries: 0,
      tokenTtlMs: 60_000,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    await expect(client.getAccountHolder("AH1")).rejects.toThrow();
    await client.getAccountHolder("AH1");

    expect(issued).toBe(2);
    expect((calls[0] as RecordedCall).headers.get("Authorization")).toBe("Bearer token-1");
    expect((calls[1] as RecordedCall).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("tokens never leak into thrown error messages", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "invalid" }, 400));
    const client = new BalancePlatformClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => "super-secret-token",
    });

    let message = "";
    try {
      await client.getPublicKey({ purpose: "pinReveal" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message.length).toBeGreaterThan(0);
    expect(message.includes("super-secret-token")).toBe(false);
  });

  test("transport failures redact credential-looking query values", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("socket hang up");
    });
    const client = new BalancePlatformClient({ fetch, maxRetries: 0 });
    const query = {
      id: "card-order-1",
      apiKey: "secret-api-key-value",
    } as Parameters<BalancePlatformClient["listCardOrders"]>[0];

    let message = "";
    try {
      await client.listCardOrders(query);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message.includes("secret-api-key-value")).toBe(false);
    expect(message).toContain("apiKey=%5Bredacted%5D");
    expect(message).toContain("card-order-1");
    expect(redactUrl("https://x.test/p?apiKey=abc&limit=1")).toBe(
      "https://x.test/p?apiKey=%5Bredacted%5D&limit=1"
    );
  });
});
