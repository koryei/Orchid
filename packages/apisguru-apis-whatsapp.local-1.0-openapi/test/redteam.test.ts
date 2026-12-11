import { describe, expect, test } from "bun:test";
import { WhatsAppApiError, WhatsAppClient, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { MAX_DEPTH, MAX_STRING, assertSafePayload, redactSecrets, sanitizeJsonBody, sanitizeUrlForLog } from "../src/sanitize";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(
  responder: (call: RecordedCall, index: number) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: Record<string, unknown> = {}): WhatsAppClient {
  return new WhatsAppClient({
    baseUrl: "http://whatsapp.local",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
    ...extra,
  });
}

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i++) {
    value = { a: value };
  }
  return value;
}

describe("red team: SSRF and origin override", () => {
  test("rejects a base URL that smuggles credentials or a foreign host", () => {
    expect(() => buildUrl("http://whatsapp.local@evil.example", "/health")).toThrow("must not embed credentials");
    expect(() => buildUrl("http://user:pw@whatsapp.local", "/health")).toThrow("must not embed credentials");
    expect(() => buildUrl("gopher://whatsapp.local", "/health")).toThrow("Unsupported protocol");
    expect(() => buildUrl("http://whatsapp.local\r\nHost: evil.example", "/health")).toThrow();
    expect(() => buildUrl("http://whatsapp.local", "//evil.example/health")).toThrow("protocol-relative");
  });

  test("keeps the configured origin for every resolved request", () => {
    const url = new URL(buildUrl("http://whatsapp.local", "/users/{UserUsername}", { UserUsername: "admin" }));
    expect(url.origin).toBe("http://whatsapp.local");
    expect(url.host).toBe("whatsapp.local");
  });
});

describe("red team: path traversal in path parameters", () => {
  test("refuses dot segments, encoded slashes and re-encoded dots", () => {
    const hostile = ["../admin", "..%2fadmin", "%2e%2e/admin", "a/b", "a\\b", "%2e%2e", "..", ".%2e"];
    for (const value of hostile) {
      expect(() => buildUrl("http://whatsapp.local", "/users/{UserUsername}", { UserUsername: value })).toThrow();
    }
  });

  test("never reaches the transport with a traversing path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.getUser("../../settings/application")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("strips __proto__ and constructor keys from a JSON body", () => {
    const hostile = JSON.parse('{"to":"1555","__proto__":{"polluted":"yes"},"nested":{"constructor":{"prototype":{"x":1}}}}');
    const sanitized = sanitizeJsonBody(hostile) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(JSON.stringify(sanitized)).not.toContain("__proto__");
    expect(JSON.stringify(sanitized)).not.toContain("prototype");
    expect(sanitized.to).toBe("1555");
  });

  test("the transport serialises a polluted body without the polluting keys", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { messages: [] }));
    const client = makeClient(fetch);
    const body = JSON.parse('{"to":"1555","__proto__":{"isAdmin":true}}');
    await client.sendMessage(body);
    expect(String(calls[0]?.body)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects polluting keys in query parameters and MCP arguments", async () => {
    expect(() => buildUrl("http://whatsapp.local", "/metrics", undefined, JSON.parse('{"__proto__":"x"}'))).toThrow(
      "unsafe query parameter"
    );
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const args = JSON.parse('{"UserUsername":"admin","__proto__":{"isAdmin":true}}');
    await expect(callMcpTool("get_user", args, client)).rejects.toThrow("unsafe object key");
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses header values containing CR or LF", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.getSupportInfo()).rejects.toThrow("control characters");
    expect(calls).toHaveLength(0);
  });

  test("refuses header names containing separators or CRLF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "X-Evil\r\nX-Other": "1" } });
    await expect(client.getSupportInfo()).rejects.toThrow("Invalid header name");
    const spaced = makeClient(fetch, { headers: { "X Evil": "1" } });
    await expect(spaced.getSupportInfo()).rejects.toThrow("Invalid header name");
  });

  test("a token carrying CRLF is refused before it reaches a header", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { token: undefined, getToken: () => "abc\r\nX-Injected: 1" });
    await expect(client.getSupportInfo()).rejects.toThrow("control characters");
  });
});

describe("red team: ReDoS and oversized payload denial of service", () => {
  test("refuses deeply nested payloads before a schema walks them", async () => {
    expect(() => assertSafePayload(nested(MAX_DEPTH + 5))).toThrow("nested too deeply");
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("send_message", nested(MAX_DEPTH + 5), client)).rejects.toThrow("nested too deeply");
  });

  test("refuses oversized strings and huge payloads", () => {
    expect(() => assertSafePayload({ text: "a".repeat(MAX_STRING + 1) })).toThrow("too long");
    const many = Array.from({ length: 20_000 }, (_value, index) => index);
    expect(() => assertSafePayload(many)).toThrow("too large");
    expect(() => sanitizeJsonBody({ text: "a".repeat(MAX_STRING + 1) })).toThrow("string longer than");
  });
});

describe("red team: auth token leakage and OAuth refresh races", () => {
  test("never echoes the bearer token in an error message or body", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockTransport(() =>
      jsonResponse(401, { errors: [{ title: `invalid token ${token}`, token }] })
    );
    const client = makeClient(fetch, { token });
    const err = await client.getSupportInfo().catch((caught: unknown) => caught);
    expect(err instanceof WhatsAppApiError).toBe(true);
    const apiError = err as WhatsAppApiError;
    expect(apiError.message).not.toContain(token);
    expect(JSON.stringify(apiError.body)).not.toContain(token);
    expect(apiError.status).toBe(401);
  });

  test("redacts credentials and sensitive query values from logged URLs", () => {
    expect(sanitizeUrlForLog("http://user:pw@whatsapp.local/health?token=abc123&format=json")).not.toContain("abc123");
    expect(sanitizeUrlForLog("http://user:pw@whatsapp.local/health?token=abc123&format=json")).not.toContain("pw");
    expect(redactSecrets("Bearer abc123 failed", ["abc123"])).toBe("Bearer [redacted] failed");
  });

  test("single-flights a concurrent refresh and never caches a rejected one", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    let shouldFail = true;
    const client = new WhatsAppClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        if (shouldFail) {
          shouldFail = false;
          throw new Error("refresh failed");
        }
        return "token-2";
      },
    });
    const results = await Promise.all([
      client.getSupportInfo().catch(() => "rejected"),
      client.getSupportInfo().catch(() => "rejected"),
      client.getSupportInfo().catch(() => "rejected"),
    ]);
    expect(results).toEqual(["rejected", "rejected", "rejected"]);
    expect(refreshes).toBe(1);
    await client.getSupportInfo();
    expect(refreshes).toBe(2);
  });
});

describe("red team: MCP tool name validation", () => {
  test("rejects malformed and unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("../../etc/passwd", {}, client)).rejects.toThrow("Invalid MCP tool name");
    await expect(callMcpTool("get_user; rm -rf /", {}, client)).rejects.toThrow("Invalid MCP tool name");
    await expect(callMcpTool("unknown_tool", {}, client)).rejects.toThrow("Unknown MCP tool");
    expect(MCP_TOOLS_BY_NAME.has("get_user")).toBe(true);
  });
});
