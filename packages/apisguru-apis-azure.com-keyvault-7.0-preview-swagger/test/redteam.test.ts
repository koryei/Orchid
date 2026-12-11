import { describe, expect, test } from "bun:test";
import { KeyVaultClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://vault.test";

describe("red-team: SSRF / origin override", () => {
  test("blocks absolute-URL and protocol-relative path parameters", () => {
    const client = new KeyVaultClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/secrets/{secret-name}", { "secret-name": "https://evil.test/x" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.buildUrl("/secrets/{secret-name}", { "secret-name": "//evil.test/x" })).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.buildUrl("/secrets/{secret-name}", { "secret-name": "a:b@evil.test" })).toThrow(
      "Path traversal blocked"
    );
  });

  test("rejects non-http(s) base URLs, credentials and origin override attempts", () => {
    expect(() => new KeyVaultClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/keys")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new KeyVaultClient({ baseUrl: "https://user:pass@vault.test" }).buildUrl("/keys")).toThrow(
      "Credentials in base URL"
    );
    const client = new KeyVaultClient({ baseUrl: BASE });
    const url = client.buildUrl("/keys/{key-name}", { "key-name": "safe-name" });
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/keys/safe-name");
  });
});

describe("red-team: path traversal", () => {
  test("blocks ../, backslash, encoded dot and encoded slash payloads", () => {
    const client = new KeyVaultClient({ baseUrl: BASE });
    const payloads = [
      "../../admin",
      "..%2f..%2fadmin",
      "%2e%2e%2fadmin",
      "..\\..\\admin",
      "a/../../b",
      "%2e%2e",
      ".",
      "..",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/keys/{key-name}", { "key-name": payload })).toThrow("Path traversal blocked");
    }
  });

  test("blocks malformed percent-encoding and control characters", () => {
    const client = new KeyVaultClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/keys/{key-name}", { "key-name": "%zz" })).toThrow("Invalid percent-encoding");
    expect(() => client.buildUrl("/keys/{key-name}", { "key-name": "a\u0000b" })).toThrow("Path traversal blocked");
  });

  test("still encodes benign names with spaces and unicode", () => {
    const client = new KeyVaultClient({ baseUrl: BASE });
    expect(client.buildUrl("/keys/{key-name}", { "key-name": "my key" }).pathname).toBe("/keys/my%20key");
    expect(client.buildUrl("/secrets/{secret-name}", { "secret-name": "clé" }).pathname).toBe("/secrets/cl%C3%A9");
  });
});

describe("red-team: prototype pollution", () => {
  test("polluted JSON response cannot set Object.prototype", async () => {
    const payload = '{"value":"ok","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"also":"yes"}}}';
    const { fetch } = mockFetch(() => new Response(payload, { status: 200 }));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    const result = await client.getKeys();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).also).toBeUndefined();
    expect((result as { value?: string }).value).toBe("ok");
  });

  test("query object inherited keys are never serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE });
    const query: Record<string, string> = Object.create({ inherited: "evil" });
    query.maxresults = "3";
    await client.getKeys(query);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("inherited")).toBeNull();
    expect(url.searchParams.get("maxresults")).toBe("3");
  });

  test("header map with __proto__ key is ignored", async () => {
    const headers: Record<string, string> = JSON.parse('{"__proto__":"x","X-Ok":"1"}');
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE, headers });
    await client.getKeys();
    expect(calls[0]?.headers.get("X-Ok")).toBe("1");
    expect(calls[0]?.headers.get("__proto__")).toBeNull();
  });

  test("MCP body schema rejects prototype-polluting keys", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "set_secret");
    if (!tool) {
      throw new Error("set_secret tool missing");
    }
    const polluted = JSON.parse('{"body":{"__proto__":{"polluted":"yes"}}}');
    const result = await tool.handler(polluted);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF / header injection", () => {
  test("rejects CRLF in custom headers and in the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const headerClient = new KeyVaultClient({ fetch, baseUrl: BASE, headers: { "X-Evil": "v\r\nX-Injected: 1" } });
    await expect(headerClient.getKeys()).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new KeyVaultClient({ fetch, baseUrl: BASE, token: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.getKeys()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF in header names and NUL bytes", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE, headers: { "X-Bad\nName": "1" } });
    await expect(client.getKeys()).rejects.toThrow("Invalid CRLF sequence");
    const nul = new KeyVaultClient({ fetch, baseUrl: BASE, token: "abc\u0000def" });
    await expect(nul.getKeys()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red-team: ReDoS / oversized payloads", () => {
  test("deeply nested JSON response is rejected without stack overflow", async () => {
    const depth = 5000;
    const payload = `${"[".repeat(depth)}0${"]".repeat(depth)}`;
    const { fetch } = mockFetch(() => new Response(payload, { status: 200 }));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    await expect(client.getKeys()).rejects.toThrow("Malformed JSON response");
  });

  test("oversized path parameter rejects in linear time", () => {
    const client = new KeyVaultClient({ baseUrl: BASE });
    const hostile = "a/".repeat(20_000);
    const started = Date.now();
    expect(() => client.buildUrl("/keys/{key-name}", { "key-name": hostile })).toThrow("Path traversal blocked");
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("MCP path parameter schema caps length and rejects traversal without backtracking", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_secret");
    if (!tool) {
      throw new Error("get_secret tool missing");
    }
    expect(tool.inputSchema.safeParse({ "secret-name": "ok", "secret-version": "v1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ "secret-name": "a".repeat(500), "secret-version": "v1" }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ "secret-name": "..%2f..", "secret-version": "v1" }).success).toBe(false);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ "secret-name": "a".repeat(100_000), "secret-version": "v1" }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("MCP body schema rejects deep nesting and oversized strings", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "set_secret");
    if (!tool) {
      throw new Error("set_secret tool missing");
    }
    let deep: Record<string, unknown> = { leaf: "x" };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(tool.inputSchema.safeParse({ "secret-name": "s", body: deep }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ "secret-name": "s", body: { value: "v" } }).success).toBe(true);
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("bearer token never appears in error messages", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${token}` } }, 403));
    const client = new KeyVaultClient({ fetch, baseUrl: BASE, token, maxRetries: 0 });
    const error = await client.getKeys().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({
      fetch,
      baseUrl: BASE,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `tok-${refreshes}`;
      },
    });
    await Promise.all([client.getKeys(), client.getKeys(), client.getSecrets(), client.getKeys()]);
    expect(refreshes).toBe(1);
  });

  test("401 invalidates the cached token so the next call refreshes once", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "expired" } }, 401) : json({ value: [] })
    );
    const client = new KeyVaultClient({
      fetch,
      baseUrl: BASE,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `tok-${refreshes}`;
      },
    });
    await expect(client.getKeys()).rejects.toThrow("HTTP 401");
    await client.getKeys();
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-2");
  });

  test("MCP server surfaces auth failures as redacted tool errors", async () => {
    const token = "another-secret-token";
    const { fetch } = mockFetch(() => json({ error: { message: `invalid ${token}` } }, 401));
    const server = createMcpServer(new KeyVaultClient({ fetch, baseUrl: BASE, token, maxRetries: 0 }));
    const result = await server.callTool("get_key", { "key-name": "k", "key-version": "v" });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.startsWith("401:")).toBe(true);
    expect(text).not.toContain(token);
  });

  test("MCP tools execute against the hardened client and reject hostile path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "sid", value: "v" }));
    const tools = createMcpTools(new KeyVaultClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "get_secret");
    if (!tool) {
      throw new Error("get_secret tool missing");
    }
    const blocked = await tool.handler({ "secret-name": "../../etc/passwd", "secret-version": "v1" });
    expect(blocked.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await tool.handler({ "secret-name": "s1", "secret-version": "v1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/secrets/s1/v1");
  });
});
