import { describe, expect, test } from "bun:test";
import { ConfigCatApiError, ConfigCatClient, buildUrl, redact, sanitizeJson } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): ConfigCatClient {
  return new ConfigCatClient({
    baseUrl: "https://api.configcat.com",
    username: "api-user",
    password: "super-secret-password",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL that would redirect requests to an attacker host via path parameter", () => {
    expect(() =>
      buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "@evil.example.com/path" })
    ).toThrow();
    expect(() =>
      buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "https://evil.example.com" })
    ).toThrow();
  });

  test("rejects non-http(s) protocols and credential-bearing base URLs", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/me")).toThrow(/Unsupported protocol/);
    expect(() => buildUrl("https://user:pw@api.configcat.com", "/v1/me")).toThrow(/credentials/);
    expect(() => buildUrl("https://api.configcat.com", "//evil.example.com/v1/me")).toThrow(/absolute/);
  });

  test("keeps the resolved origin identical to the configured origin", () => {
    const url = new URL(buildUrl("https://api.configcat.com/base", "/v1/me", undefined, { next: "//evil.example.com" }));
    expect(url.origin).toBe("https://api.configcat.com");
    expect(url.host).toBe("api.configcat.com");
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["../admin", "..%2fadmin", "%2e%2e/secret", "a/../../b", "..\\windows", "a%00b"];

  test("rejects raw, encoded and backslash traversal vectors in path parameters", () => {
    for (const vector of vectors) {
      expect(() => buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: vector })).toThrow();
    }
  });

  test("rejects CRLF inside path parameters", () => {
    expect(() =>
      buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "cfg-1\r\nHost: evil" })
    ).toThrow(/control characters/);
  });

  test("rejects oversized path parameters", () => {
    expect(() => buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "a".repeat(4096) })).toThrow(
      /maximum allowed length/
    );
  });

  test("encodes benign but unusual path parameters without escaping the segment", () => {
    const url = buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "cfg 1&x=2" });
    expect(url).toBe("https://api.configcat.com/v1/configs/cfg%201%26x%3D2");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__ and constructor.prototype keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":1}');
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });

  test("client body serialisation neutralises prototype pollution payloads", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const hostile = JSON.parse('{"__proto__":{"admin":true},"name":"Renamed"}');
    await client.updateConfig("cfg-1", hostile as Record<string, unknown>);
    const sent = JSON.parse(String(calls[0]?.body)) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(sent["name"]).toBe("Renamed");
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("MCP schema refuses __proto__ keys in the body", () => {
    const tool = MCP_TOOLS_BY_NAME.get("create_config");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ productId: "p-1", body: JSON.parse('{"__proto__":{"x":1}}') });
    expect(parsed?.success).toBe(false);
  });

  test("query keys that would pollute a prototype are dropped", () => {
    const url = buildUrl(
      "https://api.configcat.com",
      "/v1/me",
      undefined,
      JSON.parse('{"__proto__":"x","constructor":"y","ok":"z"}') as Record<string, string>
    );
    expect(url).toBe("https://api.configcat.com/v1/me?ok=z");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(
      client.request("GET", "/v1/me", { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
  });

  test("rejects invalid header names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.request("GET", "/v1/me", { headers: { "X-Evil\r\nHost": "value" } })).rejects.toThrow(
      /Invalid header name/
    );
  });

  test("rejects CRLF in the SDK key header", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.getSettingValueBySdkKey("flag", "key\r\nX-Injected: 1")).rejects.toThrow(/control characters/);
  });
});

describe("redteam: payload DoS and ReDoS", () => {
  test("MCP schema rejects deeply nested JSON bodies", () => {
    const tool = MCP_TOOLS_BY_NAME.get("create_config");
    let nested: unknown = "leaf";
    for (let i = 0; i < 50; i++) nested = { a: nested };
    const parsed = tool?.inputSchema.safeParse({ productId: "p-1", body: nested });
    expect(parsed?.success).toBe(false);
  });

  test("MCP schema rejects oversized strings and arrays quickly", () => {
    const tool = MCP_TOOLS_BY_NAME.get("update_setting");
    const huge = "a".repeat(200_000);
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ settingId: 1, body: [{ op: "add", value: huge }] })?.success).toBe(false);
    expect(tool?.inputSchema.safeParse({ settingId: 1, body: new Array(1000).fill("x") })?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("sanitizeJson refuses payloads nested beyond the depth limit", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i++) nested = [nested];
    expect(() => sanitizeJson(nested)).toThrow(/maximum allowed depth/);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never contain the credential or its encoded form", async () => {
    const { fetch } = mockTransport(() => jsonResponse(500, { message: "boom" }));
    const client = makeClient(fetch);
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ConfigCatApiError).toBe(true);
    const message = (error as ConfigCatApiError).message;
    expect(message).not.toContain("super-secret-password");
    expect(message).not.toContain(btoa("api-user:super-secret-password"));
  });

  test("transport errors are wrapped and redacted", async () => {
    const failing = (async () => {
      throw new Error("socket closed for Basic " + btoa("api-user:super-secret-password"));
    }) as unknown as typeof globalThis.fetch;
    const client = makeClient(failing);
    const error = await client.getMe().catch((err: unknown) => err);
    const message = (error as ConfigCatApiError).message;
    expect(message).not.toContain("super-secret-password");
    expect(message).not.toContain(btoa("api-user:super-secret-password"));
  });

  test("redact strips Basic and Bearer tokens", () => {
    const out = redact("failed with Basic abc123 and Bearer xyz.123", ["abc123"]);
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("xyz.123");
  });

  test("concurrent requests share a single credential refresh", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new ConfigCatClient({
      fetch,
      maxRetries: 0,
      getCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { username: `user-${refreshes}`, password: "pw" };
      },
    });
    await Promise.all([client.getMe(), client.getMe(), client.getMe(), client.getMe()]);
    expect(refreshes).toBe(1);
  });
});
