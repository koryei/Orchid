import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafePathSegment,
  expandPath,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, toToolName } from "../src/mcp";

interface CapturedRequest {
  url: string;
  headers: Headers;
  body: string | null;
}

function captureFetch(
  responder: (request: CapturedRequest, callIndex: number) => Response
): { fetch: FetchLike; requests: CapturedRequest[] } {
  const requests: CapturedRequest[] = [];
  const fetch: FetchLike = async (input, init) => {
    const request: CapturedRequest = {
      url: input instanceof Request ? input.url : String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    requests.push(request);
    return responder(request, requests.length - 1);
  };
  return { fetch, requests };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function captureError(run: () => Promise<unknown> | unknown): Promise<Error> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the operation to throw");
}

describe("redteam: SSRF and origin override", () => {
  test("blocks protocol-relative paths that would escape the API origin", () => {
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("SSRF");
  });

  test("blocks absolute URL path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    const error = await captureError(() =>
      client.call("GET", "/networks/{networkId}", { path: { networkId: "https://evil.example.com" } })
    );
    expect(error.message).toContain("absolute URL");
    const protocolRelative = await captureError(() =>
      client.call("GET", "/networks/{networkId}", { path: { networkId: "//evil.example.com" } })
    );
    expect(protocolRelative.message).toContain("absolute URL");
  });

  test("rejects non-HTTP base URLs at construction time", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://internal:70" })).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot, encoded dots and encoded slashes in path parameters", () => {
    for (const hostile of ["..", "../admin", "%2e%2e%2fadmin", "a/b", "a\\b", "..%5c..%5cetc"]) {
      expect(() => expandPath("/networks/{networkId}", { networkId: hostile })).toThrow();
    }
  });

  test("rejects encoded traversal inside a pre-expanded path", () => {
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    expect(() => client.buildUrl("/networks/%2e%2e/secret")).toThrow("traversal");
    expect(() => client.buildUrl("/networks/../secret")).toThrow("traversal");
  });

  test("rejects control characters and accepts ordinary identifiers", () => {
    expect(() => assertSafePathSegment("N_1\u0000")).toThrow("control characters");
    expect(assertSafePathSegment("N_1234")).toBe("N_1234");
    expect(expandPath("/networks/{networkId}", { networkId: "N 1" })).toBe("/networks/N%201");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from request bodies", async () => {
    const { fetch, requests } = captureFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"name":"safe","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}');
    await client.call("PUT", "/networks/{networkId}", { path: { networkId: "N_1" }, body });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const sent = requests[0];
    expect(sent?.body).toBe(JSON.stringify({ name: "safe" }));
  });

  test("strips hostile keys from JSON responses without polluting Object.prototype", async () => {
    const pollutedPayload = '{"ok":true,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}';
    const fetch: FetchLike = async () => new Response(pollutedPayload, { status: 200 });
    const client = new OrchidClient({ fetch });
    const result = await client.call<Record<string, unknown>>("GET", "/organizations");
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(sanitizeJson({ constructor: { prototype: { x: 1 } }, keep: 2 })).toEqual({ keep: 2 });
  });

  test("ignores hostile query keys", () => {
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    const query = JSON.parse('{"__proto__":"x","constructor":"y","t0":"0"}');
    expect(client.buildUrl("/organizations", query).search).toBe("?t0=0");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in header values, names and API keys", async () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("CRLF");
    expect(() => sanitizeHeaderName("X-Bad\r\nInjected")).toThrow("Invalid header name");
    const { fetch } = captureFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, apiKey: "key\r\nX-Injected: 1", maxRetries: 0 });
    const error = await captureError(() => client.call("GET", "/organizations"));
    expect(error.message).toContain("CRLF");
  });

  test("rejects CRLF smuggled through query values", () => {
    const client = new OrchidClient({ fetch: async () => jsonResponse({}) });
    expect(() => client.buildUrl("/organizations", { t0: "0\r\nX-Injected: 1" })).toThrow("CRLF");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested response JSON instead of recursing unboundedly", async () => {
    const deep = `${"[".repeat(60)}0${"]".repeat(60)}`;
    const fetch: FetchLike = async () => new Response(`{"data":${deep}}`, { status: 200 });
    const client = new OrchidClient({ fetch });
    const error = await captureError(() => client.call("GET", "/organizations"));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toContain("Malformed JSON");
  });

  test("rejects response bodies larger than the configured ceiling", async () => {
    const fetch: FetchLike = async () => new Response(JSON.stringify({ blob: "a".repeat(4096) }), { status: 200 });
    const client = new OrchidClient({ fetch, maxResponseBytes: 64 });
    const error = await captureError(() => client.call("GET", "/organizations"));
    expect(error.message).toContain("too large");
  });

  test("MCP schemas reject oversized strings, arrays and deep bodies", () => {
    const networkTool = MCP_TOOLS.find((tool) => tool.operationId === "getNetwork");
    expect(networkTool).toBeDefined();
    expect(networkTool?.inputSchema.safeParse({ networkId: "a".repeat(5000) }).success).toBe(false);
    expect(networkTool?.inputSchema.safeParse({ networkId: "N_1" }).success).toBe(true);

    const eventsTool = MCP_TOOLS.find((tool) => tool.operationId === "getNetworkEvents");
    expect(eventsTool).toBeDefined();
    expect(
      eventsTool?.inputSchema.safeParse({ includedEventTypes: Array.from({ length: 200 }, () => "x") }).success
    ).toBe(false);

    const updateTool = MCP_TOOLS.find((tool) => tool.operationId === "updateNetwork");
    expect(updateTool).toBeDefined();
    let deepBody: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deepBody = { nested: deepBody };
    }
    expect(updateTool?.inputSchema.safeParse({ networkId: "N_1", body: deepBody }).success).toBe(false);
    expect(updateTool?.inputSchema.safeParse({ networkId: "N_1", body: { name: "Main" } }).success).toBe(true);
    const hostileBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(updateTool?.inputSchema.safeParse({ networkId: "N_1", body: hostileBody }).success).toBe(false);
  });

  test("validates adversarial strings in linear time", () => {
    const started = performance.now();
    for (let i = 0; i < 200; i += 1) {
      sanitizeHeaderValue(`${"a@.".repeat(500)}${i}`);
      expect(() => assertSafePathSegment(`${"..".repeat(200)}x`)).not.toThrow();
      expandPath("/networks/{networkId}", { networkId: "a".repeat(2000) });
    }
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: credential leakage and concurrent refresh races", () => {
  test("redacts the API key from transport errors", async () => {
    const apiKey = "sk-live-supersecret-key";
    const fetch: FetchLike = async () => {
      throw new Error(`socket failure while sending ${apiKey}`);
    };
    const client = new OrchidClient({ fetch, apiKey, maxRetries: 0 });
    const error = await captureError(() => client.call("GET", "/organizations"));
    expect(error.message).not.toContain(apiKey);
    expect(error.message).toContain("[REDACTED]");
  });

  test("redacts the API key from MCP tool error results", async () => {
    const apiKey = "sk-live-supersecret-key";
    const fetch: FetchLike = async () => {
      throw new Error(`upstream rejected ${apiKey}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch, apiKey, maxRetries: 0 }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(apiKey);
    expect(result.content[0]?.text).toContain("[REDACTED]");
  });

  test("concurrent calls retry independently without sharing state", async () => {
    const seen = new Map<string, number>();
    const { fetch, requests } = captureFetch((request) => {
      const count = (seen.get(request.url) ?? 0) + 1;
      seen.set(request.url, count);
      if (count === 1) {
        return new Response(JSON.stringify({ message: "rate limited" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return jsonResponse({ url: request.url });
    });
    const client = new OrchidClient({ fetch, apiKey: "concurrent-key", maxRetries: 2, baseDelayMs: 1 });
    const results = await Promise.all([
      client.call<{ url: string }>("GET", "/networks/{networkId}", { path: { networkId: "N_1" } }),
      client.call<{ url: string }>("GET", "/networks/{networkId}", { path: { networkId: "N_2" } }),
      client.call<{ url: string }>("GET", "/organizations"),
    ]);
    expect(results.map((entry) => entry.url)).toEqual([
      "https://api.meraki.com/api/v0/networks/N_1",
      "https://api.meraki.com/api/v0/networks/N_2",
      "https://api.meraki.com/api/v0/organizations",
    ]);
    expect(requests).toHaveLength(6);
    for (const request of requests) {
      expect(request.headers.get("X-Cisco-Meraki-API-Key")).toBe("concurrent-key");
    }
  });
});
