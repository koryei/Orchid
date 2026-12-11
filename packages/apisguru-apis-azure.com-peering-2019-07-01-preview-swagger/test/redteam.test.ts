import { describe, expect, test } from "bun:test";
import {
  PeeringClient,
  assertSafeJson,
  encodeSegment,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeQueryValue,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

function mockFetch(): { fetch: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("buildUrl refuses absolute URLs, protocol changes and foreign origins", () => {
    const client = new PeeringClient();
    expect(() => client.buildUrl("https://evil.test/providers/Microsoft.Peering/operations")).toThrow(
      "absolute URLs are not allowed"
    );
    expect(() => client.buildUrl("//evil.test/providers/Microsoft.Peering/operations")).toThrow(
      "absolute URLs are not allowed"
    );
    expect(() => client.buildUrl("/\\evil.test/x")).toThrow("absolute URLs are not allowed");
    const fileClient = new PeeringClient({ baseUrl: "file:///etc" });
    expect(() => fileClient.buildUrl("/providers/Microsoft.Peering/operations")).toThrow("Unsupported protocol");
  });

  test("buildUrl keeps the configured origin for normal paths", () => {
    const client = new PeeringClient();
    const url = client.buildUrl("/providers/Microsoft.Peering/operations", { "api-version": "2019-07-01-preview" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01-preview");
  });
});

describe("redteam: path traversal", () => {
  test("encodeSegment rejects dot-dot, encoded dot-dot, encoded slashes and controls", () => {
    for (const attack of ["../../etc/passwd", "..%2f..%2fadmin", "%2e%2e%2fsecret", "a%2Fb", "x%5Cy", "a\u0000b"]) {
      expect(() => encodeSegment(attack, "peeringName")).toThrow("Unsafe path parameter");
    }
  });

  test("client refuses traversal in a path parameter before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PeeringClient({ fetch });
    await expect(
      client.peeringsGet({ subscriptionId: "sub", resourceGroupName: "rg", peeringName: "../../subscriptions/x" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema rejects traversal in path parameters", () => {
    const server = createMcpServer(new PeeringClient({ fetch: mockFetch().fetch }));
    const tool = server.tools.find((entry) => entry.name === "peerings_get");
    if (!tool) {
      throw new Error("peerings_get tool missing");
    }
    const result = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      peeringName: "../../admin",
    });
    expect(result.success).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("assertSafeJson rejects __proto__ and constructor.prototype payloads", () => {
    expect(() => assertSafeJson(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow("forbidden key");
    expect(() => assertSafeJson(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'))).toThrow(
      "forbidden key"
    );
    expect(() => assertSafeJson({ safe: { nested: [1, 2, 3] } })).not.toThrow();
  });

  test("client refuses polluted bodies and leaves Object.prototype intact", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PeeringClient({ fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as Record<string, unknown>;
    await expect(
      client.peeringsCreateOrUpdate({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        peeringName: "p",
        body: polluted as unknown as never,
      })
    ).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("sanitizeHeaderValue rejects CRLF, bare CR, LF and NUL", () => {
    expect(() => sanitizeHeaderValue("Bearer abc\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("abc\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("abc\u0000def")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("client refuses a CRLF access token and a CRLF custom header", async () => {
    const { fetch, calls } = mockFetch();
    const tokenClient = new PeeringClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const headerClient = new PeeringClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("sanitizeQueryValue rejects control characters", () => {
    expect(() => sanitizeQueryValue("Seattle\r\nHost: evil.test")).toThrow("control characters");
    expect(sanitizeQueryValue("Seattle")).toBe("Seattle");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("assertSafeJson rejects deep nesting and huge arrays quickly", () => {
    let deep: unknown = 1;
    for (let index = 0; index < 40; index += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("nesting too deep");
    expect(() => assertSafeJson(new Array(10_000).fill("x"))).toThrow("too many JSON nodes");
  });

  test("MCP tool schema refuses deep nesting and oversized strings", () => {
    const server = createMcpServer(new PeeringClient({ fetch: mockFetch().fetch }));
    const tool = server.tools.find((entry) => entry.name === "peerings_create_or_update");
    if (!tool) {
      throw new Error("peerings_create_or_update tool missing");
    }
    let deep: unknown = 1;
    for (let index = 0; index < 40; index += 1) {
      deep = { child: deep };
    }
    expect(
      tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", peeringName: "p", body: deep })
        .success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        peeringName: "p",
        body: { blob: "a".repeat(20_000) },
      }).success
    ).toBe(false);
  });
});

describe("redteam: auth token leakage", () => {
  test("redactSecrets scrubs bearer tokens and query credentials", () => {
    const scrubbed = redactSecrets("failed Bearer sk-live-12345 and access_token=abcdef&x=1");
    expect(scrubbed).not.toContain("sk-live-12345");
    expect(scrubbed).not.toContain("abcdef");
    expect(scrubbed).toContain("[REDACTED]");
  });

  test("transport errors carrying the token are redacted before reaching MCP results", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const server = createMcpServer(new PeeringClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("peerings_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      peeringName: "p",
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(token);
    expect(text).toContain("[REDACTED]");
  });
});

describe("redteam: concurrent OAuth refresh race", () => {
  test("concurrent calls with one token never leak another caller's token", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      await new Promise((resolve) => setTimeout(resolve, 1));
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const clientA = new PeeringClient({ fetch: fetchImpl, accessToken: "token-a" });
    const clientB = new PeeringClient({ fetch: fetchImpl, accessToken: "token-b" });
    await Promise.all([
      clientA.operationsList(),
      clientB.operationsList(),
      clientA.operationsList(),
      clientB.operationsList(),
    ]);
    expect(seen).toHaveLength(4);
    expect(seen.filter((entry) => entry === "Bearer token-a")).toHaveLength(2);
    expect(seen.filter((entry) => entry === "Bearer token-b")).toHaveLength(2);
  });
});
