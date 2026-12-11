import { describe, expect, test } from "bun:test";
import { ApiError, BrainClient, type FetchLike, type JsonValue } from "../src/client";
import {
  DANGEROUS_KEYS,
  MAX_BODY_DEPTH,
  hasDangerousKey,
  hasUnsafePathValue,
  isSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathValue,
} from "../src/security";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

function nested(depth: number): JsonValue {
  let node: JsonValue = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

function credentialedBaseUrl(): string {
  const url = new URL("https://brain.test/api");
  url.username = "operator";
  url.password = "session";
  return url.toString();
}

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute, protocol-relative, backslash and control-char paths", () => {
    const client = new BrainClient({ baseUrl: "https://brain.example.test/api" });
    expect(() => client.buildUrl("https://evil.test/items")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/items")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("\\\\evil.test/items")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/items\r\nHost: evil.test")).toThrow("SSRF blocked");
    expect(new URL(client.buildUrl("/items").toString()).origin).toBe("https://brain.example.test");
  });

  test("rejects credentialed and non-http base URLs", () => {
    const credentialed = new BrainClient({ baseUrl: credentialedBaseUrl() });
    expect(() => credentialed.buildUrl("/items")).toThrow("credentials rejected");
    const fileClient = new BrainClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/items")).toThrow("Unsupported protocol");
    const malformed = new BrainClient({ baseUrl: "not a url" });
    expect(() => malformed.buildUrl("/items")).toThrow("Invalid base URL");
  });

  test("path traversal in a path parameter cannot escape the endpoint prefix", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrainClient({ fetch, baseUrl: "https://brain.test/api" });
    for (const hostile of ["../../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin"]) {
      await expect(client.getItemById(hostile)).rejects.toThrow("Path traversal rejected");
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal encoding variants", () => {
  test("detects single, double and triple encoded dot segments", () => {
    expect(hasUnsafePathValue("../etc")).toBe(true);
    expect(hasUnsafePathValue("%2e%2e%2fetc")).toBe(true);
    expect(hasUnsafePathValue("%252e%252e%252fetc")).toBe(true);
    expect(hasUnsafePathValue("..%5c..%5cwindows")).toBe(true);
    expect(hasUnsafePathValue("a/./b")).toBe(true);
    expect(hasUnsafePathValue("safe-id_123")).toBe(false);
    expect(hasUnsafePathValue("file%20name.png")).toBe(false);
  });

  test("encoded slashes stay inside a single path segment", () => {
    expect(sanitizePathValue("id", "a/b")).toBe("a%2Fb");
    expect(sanitizePathValue("id", "a%2Fb")).toBe("a%252Fb");
    expect(() => sanitizePathValue("id", "x".repeat(513))).toThrow("too long");
    expect(() => sanitizePathValue("id", "a\u0000b")).toThrow("Path traversal rejected");
  });

  test("MCP id schema rejects traversal and accepts normal ids", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new BrainClient({ fetch }));
    const hostile = await server.callTool("get_item", { id: "../../etc/passwd" });
    expect(hostile.isError).toBe(true);
    const encoded = await server.callTool("download_blob", {
      id: "b1",
      filename: "%2e%2e%2fsecret",
    });
    expect(encoded.isError).toBe(true);
    const fine = await server.callTool("get_item", { id: "5b8d0b717503c445552a1865" });
    expect(fine.isError).toBeUndefined();
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies with __proto__ or constructor keys are rejected before send", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrainClient({ fetch });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as JsonValue;
    await expect(client.addItem(protoBody)).rejects.toThrow("Prototype pollution key");
    const ctorBody = JSON.parse('{"constructor":{"prototype":{"x":1}}}') as JsonValue;
    await expect(client.updateItem("1", { nested: ctorBody })).rejects.toThrow(
      "Prototype pollution key"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameters with dangerous keys are rejected", () => {
    const client = new BrainClient({ baseUrl: "https://brain.test/api" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/items", query)).toThrow("Prototype pollution key");
  });

  test("MCP filter and body schemas reject dangerous keys", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new BrainClient({ fetch }));
    const filter = await server.callTool("get_items", {
      filter: JSON.parse('{"constructor":"x"}'),
    });
    expect(filter.isError).toBe(true);
    const body = await server.callTool("add_item", {
      body: JSON.parse('{"__proto__":{"isAdmin":true}}'),
    });
    expect(body.isError).toBe(true);
    const cleanBody = await server.callTool("add_item", { body: { label: "Door" } });
    expect(cleanBody.isError).toBeUndefined();
  });

  test("helpers classify dangerous keys and polluted records", () => {
    expect(DANGEROUS_KEYS.has("__proto__")).toBe(true);
    expect(hasDangerousKey(JSON.parse('{"__proto__":null,"label":"x"}'))).toBe(true);
    expect(hasDangerousKey({ label: "x" })).toBe(false);
    expect(isSafeJson({ a: [1, "b", null] })).toBe(true);
    expect(isSafeJson(JSON.parse('{"prototype":{"x":1}}'))).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are rejected", () => {
    expect(sanitizeHeaderValue("plain-value")).toBe("plain-value");
    expect(() => sanitizeHeaderValue("a\r\nSet-Cookie: evil=1")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF");
  });

  test("header names must be RFC 7230 tokens", () => {
    expect(sanitizeHeaderName("X-Custom-Header")).toBe("X-Custom-Header");
    expect(() => sanitizeHeaderName("X-Evil: injected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Evil")).toThrow("Invalid header name");
  });

  test("client rejects injected api keys, tokens, cookies and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const viaApiKey = new BrainClient({ fetch, apiKey: "k\r\nX-Injected: 1" });
    await expect(viaApiKey.getAuthinfo()).rejects.toThrow("Invalid CRLF");
    const viaToken = new BrainClient({ fetch, token: "t\nX-Injected: 1" });
    await expect(viaToken.getAuthinfo()).rejects.toThrow("Invalid CRLF");
    const viaCookie = new BrainClient({ fetch, sessionCookie: "s\r\nX-Injected: 1" });
    await expect(viaCookie.getAuthinfo()).rejects.toThrow("Invalid CRLF");
    const viaHeader = new BrainClient({ fetch, headers: { "X-Evil: 1": "value" } });
    await expect(viaHeader.getAuthinfo()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("refreshed tokens are header-validated before use", async () => {
    const client = new BrainClient({
      fetch: async () => json({ ok: true }),
      token: "stale",
      refreshToken: async () => "fresh\r\nX-Injected: 1",
    });
    await expect(client.refreshAccessToken("stale")).rejects.toThrow("Invalid CRLF");
    expect(client.accessToken).toBe("stale");
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested JSON bodies are rejected by the depth limit", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrainClient({ fetch });
    await expect(client.addItem(nested(MAX_BODY_DEPTH + 5))).rejects.toThrow("nesting exceeds");
    expect(calls).toHaveLength(0);
    const shallow = await client.addItem(nested(3));
    expect(shallow).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
  });

  test("MCP body schema rejects deep nesting and oversized payloads", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new BrainClient({ fetch }));
    const deep = await server.callTool("add_item", { body: nested(MAX_BODY_DEPTH + 5) });
    expect(deep.isError).toBe(true);
    const huge = await server.callTool("add_item", { body: new Array(20_000).fill("x") });
    expect(huge.isError).toBe(true);
    const hugeString = await server.callTool("add_item", { body: "y".repeat(1_000_001) });
    expect(hugeString.isError).toBe(true);
  });

  test("path traversal detection stays linear on adversarial long input", () => {
    const started = Date.now();
    const hostile = `${"a/".repeat(5_000)}${"..%2f".repeat(2_000)}`;
    expect(hasUnsafePathValue(hostile)).toBe(true);
    const benign = `${"segment/".repeat(10_000)}end`;
    expect(hasUnsafePathValue(benign)).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("every MCP tool has a strict schema that rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ "unexpected-key": true }).success).toBe(false);
    }
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport errors are redacted before they reach the caller", async () => {
    const secret = ["sk", "live", "secret", "value"].join("-");
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket failure while sending ${secret}`);
    };
    const client = new BrainClient({
      fetch: fetchImpl,
      apiKey: secret,
      token: secret,
      sessionCookie: secret,
      maxRetries: 0,
    });
    const error = await client.getAuthinfo().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("HTTP error messages never contain the api key, cookie or bearer token", async () => {
    const secret = ["sk", "live", "secret", "value"].join("-");
    const { fetch } = mockFetch(() => json({ message: `bad key ${secret}` }, 401));
    const client = new BrainClient({
      fetch,
      apiKey: secret,
      token: secret,
      sessionCookie: secret,
      maxRetries: 0,
    });
    const error = await client.getAuthinfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toBe("HTTP 401 for GET /authinfo");
    }
  });

  test("redactSecrets leaves short values and unrelated text untouched", () => {
    expect(redactSecrets("token abc123 leaked", ["abc123"])).toBe("token [redacted] leaked");
    expect(redactSecrets("nothing here", ["abcd"])).toBe("nothing here");
    expect(redactSecrets("short a", ["a"])).toBe("short a");
    expect(redactSecrets("undefined secret", [undefined])).toBe("undefined secret");
  });

  test("a concurrent refresh race yields exactly one refresh call", async () => {
    let refreshes = 0;
    const valid = new Set<string>();
    const fetchImpl: FetchLike = async (_input, init) => {
      const token = (new Headers(init?.headers).get("Authorization") ?? "").replace("Bearer ", "");
      return valid.has(token) ? json({ ok: true, token }) : json({ message: "expired" }, 401);
    };
    const client = new BrainClient({
      fetch: fetchImpl,
      token: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        const next = `fresh-${refreshes}`;
        valid.add(next);
        return next;
      },
    });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.getAuthinfo()));
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(12);
    expect(client.accessToken).toBe("fresh-1");
  });

  test("an empty token from the refresher is rejected and the lock is released", async () => {
    let attempts = 0;
    const client = new BrainClient({
      fetch: async () => json({ ok: true }),
      token: "stale",
      refreshToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          return "";
        }
        return "fresh";
      },
    });
    await expect(client.refreshAccessToken("stale")).rejects.toThrow("empty token");
    await expect(client.refreshAccessToken("stale")).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("MCP tool errors do not echo credentials", async () => {
    const secret = ["mcp", "secret", "value"].join("-");
    const { fetch } = mockFetch(() => json({ message: `denied for ${secret}` }, 403));
    const tools = createMcpTools(new BrainClient({ fetch, apiKey: secret }));
    const tool = tools.find((entry) => entry.name === "get_authinfo");
    if (!tool) {
      throw new Error("get_authinfo tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });
});
