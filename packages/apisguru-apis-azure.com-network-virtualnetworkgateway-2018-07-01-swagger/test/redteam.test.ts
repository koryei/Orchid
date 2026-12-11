import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  HardenedClient,
  createTokenSource,
  guardTools,
  hardenFetch,
  hardenHeaders,
} from "../src/hardened";
import { MAX_PATH_PARAM, checkBoundedInput, sanitizeJson } from "../src/security";

const BASE = "https://management.azure.com";
const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg1" };
const GATEWAY_PARAMS = { ...SCOPE, virtualNetworkGatewayName: "vpngw" };

function recordingFetch(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("a protocol-relative path stays on the configured origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("//attacker.example/steal");
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("management.azure.com");
  });

  test("credentials embedded in a URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Credentials in URL");
  });

  test("hardenFetch refuses a fetch that targets a foreign origin", async () => {
    const { fetch, urls } = recordingFetch();
    const guarded = hardenFetch(fetch, BASE);
    await expect(guarded("https://attacker.example/v1", { method: "GET" })).rejects.toThrow("SSRF");
    expect(urls).toHaveLength(0);
  });

  test("hardenFetch refuses non-http protocols", async () => {
    const { fetch } = recordingFetch();
    const guarded = hardenFetch(fetch, BASE);
    await expect(guarded("ftp://management.azure.com/x", { method: "GET" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  const attacks = ["../secrets", "%2e%2e/secrets", "..%2f..%2fsecrets", "a%252e%252e%252fb"];

  test("encoded dot-dot segments never reach the network", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new HardenedClient({ fetch, maxRetries: 0 });
    for (const attack of attacks) {
      const error = await client
        .virtualNetworkGatewaysGet({ ...SCOPE, virtualNetworkGatewayName: attack })
        .catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      if (error instanceof Error) {
        expect(error.message).toContain("Path traversal");
      }
    }
    expect(urls).toHaveLength(0);
  });

  test("a benign name still resolves to a single encoded segment", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new HardenedClient({ fetch });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("/virtualNetworkGateways/vpngw");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__ and constructor keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{}}}');
    const clean = asRecord(sanitizeJson(hostile));
    expect(Object.keys(clean)).toHaveLength(0);
    expect(asRecord({}).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBeNull();
  });

  test("checkBoundedInput rejects a poisoned MCP input", () => {
    const poisoned = JSON.parse('{"subscriptionId":"sub","__proto__":{"isAdmin":true}}');
    expect(checkBoundedInput(poisoned)).toBe("forbidden key: __proto__");
    expect(checkBoundedInput(GATEWAY_PARAMS)).toBeNull();
  });

  test("guarded MCP tools refuse poisoned input instead of parsing it", async () => {
    const guarded = guardTools(MCP_TOOLS);
    const entry = guarded.find((candidate) => candidate.name === "gateways_get");
    if (!entry) {
      throw new Error("gateways_get tool missing");
    }
    const poisoned = JSON.parse('{"subscriptionId":"sub","__proto__":{"x":1}}');
    const result = await entry.handler(poisoned);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("forbidden key");
    expect(asRecord({}).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("hardenHeaders rejects a CRLF value and a malformed name", () => {
    expect(() => hardenHeaders({ "X-Trace": "ok\r\nSet-Cookie: pwned=1" })).toThrow(
      "control character"
    );
    expect(() => hardenHeaders({ "Bad Header": "ok" })).toThrow("Invalid header name");
    expect(hardenHeaders({ "X-Trace": "ok" }).get("X-Trace")).toBe("ok");
  });

  test("a token carrying CRLF is refused before any request is sent", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("CRLF");
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested input is refused by the bounded-input guard", () => {
    let nested: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      nested = { child: nested };
    }
    expect(checkBoundedInput(nested)).toBe("input is nested too deeply");
    expect(() => sanitizeJson(nested)).toThrow("nesting too deep");
  });

  test("an oversized string is refused quickly", () => {
    const huge = "a".repeat(100_000);
    const started = Date.now();
    expect(checkBoundedInput({ subscriptionId: huge })).toBe("a string value is too long");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("an oversized path parameter is refused before it reaches the network", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new HardenedClient({ fetch, maxRetries: 0 });
    const started = Date.now();
    const error = await client
      .virtualNetworkGatewaysGet({
        ...SCOPE,
        virtualNetworkGatewayName: "a".repeat(MAX_PATH_PARAM + 1),
      })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Path parameter too long");
    }
    expect(urls).toHaveLength(0);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a long near-miss path stays linear for the traversal guard", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new HardenedClient({ fetch, maxRetries: 0 });
    const started = Date.now();
    const result = await client.virtualNetworkGatewaysGet({
      ...SCOPE,
      virtualNetworkGatewayName: `${"a/".repeat(100)}b`,
    });
    expect(asRecord(result)).toEqual({ ok: true });
    expect(urls).toHaveLength(1);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("an error message never echoes the bearer token", async () => {
    const secret = "super-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected ${secret}`);
    };
    const client = new HardenedClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client
      .virtualNetworkGatewaysGet(GATEWAY_PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("concurrent refreshes collapse into exactly one provider call", async () => {
    let calls = 0;
    const source = createTokenSource(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });
    const tokens = await Promise.all([source.get(), source.get(), source.get()]);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(calls).toBe(1);
    expect(source.refreshCount()).toBe(1);
  });

  test("a failed refresh does not leak the provider error message", async () => {
    const source = createTokenSource(async () => {
      throw new Error("refresh_token=leaked-secret");
    });
    const error = await source.get().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Token refresh failed");
      expect(error.message).not.toContain("leaked-secret");
    }
  });

  test("the MCP catalogue still refuses a poisoned call", async () => {
    const server = createMcpServer(new OrchidClient());
    const poisoned = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}');
    const guarded = guardTools(server.tools);
    const entry = guarded.find((candidate) => candidate.name === "gateways_list");
    if (!entry) {
      throw new Error("gateways_list tool missing");
    }
    const result = await entry.handler(poisoned);
    expect(result.isError).toBe(true);
    expect(asRecord({}).isAdmin).toBeUndefined();
  });
});
