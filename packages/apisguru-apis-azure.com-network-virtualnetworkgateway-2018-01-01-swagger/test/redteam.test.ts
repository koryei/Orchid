import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafePathParam,
  assertSafeQueryKey,
  sanitizeHeaderName,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, redactSecrets, sanitizeInput } from "../src/mcp";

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
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "subid";
const RG = "rg1";

describe("redteam: SSRF and origin override", () => {
  test("userinfo and cross-origin base URLs cannot redirect a request", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const injected = "https://management.azure.com@evil.test";
    const hostile = new OrchidClient({ baseUrl: injected });
    const url = hostile.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB });
    expect(url.origin).toBe("https://evil.test");
    expect(() => client.buildUrl("//evil.test/x")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("path parameters cannot smuggle a scheme or authority", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "https://evil.test/a" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/https%3A%2F%2Fevil.test%2Fa/x");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", () => {
    for (const bad of ["..", "../x", "a/../b", "%2e%2e/x", "%2E%2E%2Fx", "a%2fb", "a%252fb", "a\\b", "..%5cx"]) {
      expect(() => assertSafePathParam("subscriptionId", bad)).toThrow();
    }
    expect(() => assertSafePathParam("subscriptionId", "sub-1_ok")).not.toThrow();
  });

  test("control characters and oversized values are refused", () => {
    expect(() => assertSafePathParam("subscriptionId", "a\u0000b")).toThrow("control characters");
    expect(() => assertSafePathParam("subscriptionId", "a\r\nb")).toThrow("control characters");
    expect(() => assertSafePathParam("subscriptionId", "x".repeat(1025))).toThrow("value too long");
  });

  test("buildUrl refuses a traversing parameter before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworkGatewaysGet({
        subscriptionId: SUB,
        resourceGroupName: "%2e%2e%2fsecrets",
        virtualNetworkGatewayName: "gw",
      })
    ).rejects.toThrow("path traversal is not allowed");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are stripped before a schema sees them", () => {
    const hostile = JSON.parse('{"subscriptionId":"s","resourceGroupName":"r","__proto__":{"polluted":1}}') as unknown;
    const clean = sanitizeInput(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["subscriptionId", "resourceGroupName"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested prototype keys are stripped at every depth", () => {
    const hostile = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}},"b":[{"prototype":2}]}') as unknown;
    const clean = sanitizeInput(hostile) as { a: Record<string, unknown>; b: Record<string, unknown>[] };
    expect(clean.a).toEqual({});
    expect(clean.b).toEqual([{}]);
  });

  test("query keys and body keys are refused", () => {
    expect(() => assertSafeQueryKey("__proto__")).toThrow("Unsafe query parameter");
    expect(() => assertSafeQueryKey("constructor")).toThrow("Unsafe query parameter");
    expect(() => assertSafeQueryKey("peer")).not.toThrow();
    expect(() => serializeBody(JSON.parse('{"value":1,"__proto__":{"x":1}}'))).toThrow("Unsafe body key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const nul = new OrchidClient({ fetch, headers: { "X-Trace": "a\u0000b" } });
    await expect(nul.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "control characters"
    );
  });

  test("a token carrying CRLF can never split the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, authToken: "abc\r\nX-Evil: 1" });
    await expect(client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("header names must be RFC 7230 tokens", () => {
    expect(() => sanitizeHeaderName("X-Bad Name")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Bad:1")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Good")).not.toThrow();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested input is bounded instead of exhausting the stack", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = { n: deep };
    }
    expect(() => sanitizeInput(deep)).toThrow("nested too deeply");
  });

  test("deeply nested bodies are refused", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = { n: deep };
    }
    expect(() => serializeBody(deep)).toThrow("nested too deeply");
  });

  test("oversized path parameters are refused quickly", () => {
    const started = Date.now();
    expect(() => assertSafePathParam("subscriptionId", "a".repeat(100_000))).toThrow("value too long");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized strings are refused by the MCP schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("virtual_network_gateways_get tool missing");
    }
    const result = tool.inputSchema.safeParse({
      subscriptionId: "s".repeat(257),
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
    });
    expect(result.success).toBe(false);
  });
});

describe("redteam: auth leakage and refresh race", () => {
  test("redactSecrets removes bearer tokens and key pairs", () => {
    const text = redactSecrets("Authorization: Bearer abc123 sharedKey=topsecret token: xyz");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("topsecret");
    expect(text).not.toContain("xyz");
  });

  test("API errors never echo the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, authToken: "super-secret-token", maxRetries: 0 });
    const error = await client
      .virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("super-secret-token");
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("MCP tool errors never echo the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, authToken: "mcp-secret-token", maxRetries: 0 }));
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("mcp-secret-token");
  });

  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    let refreshes = 0;
    client.useTokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `tok-${refreshes}`;
    });
    await Promise.all(
      Array.from({ length: 8 }, () => client.virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG }))
    );
    expect(refreshes).toBe(1);
  });
});
