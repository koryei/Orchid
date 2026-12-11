import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProtonClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { redact, singleFlight } from "../src/hardening";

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

const TARGET = "/#X-Amz-Target=AwsProton20200720.GetEnvironment";

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
}

describe("red team: SSRF and origin override", () => {
  test("refuses absolute URLs and protocol-relative paths in the request path", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(
      "Protocol-relative path rejected"
    );
    expect(() => client.buildUrl("\\\\evil.test/steal")).toThrow();
  });

  test("refuses non-http base URLs and keeps the configured origin", () => {
    expect(() => new ProtonClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const client = createClient({ baseUrl: "https://proton.us-east-1.amazonaws.com" });
    expect(client.buildUrl(TARGET).origin).toBe("https://proton.us-east-1.amazonaws.com");
  });
});

describe("red team: path traversal", () => {
  test("rejects ../, %2e%2e and encoded slash sequences", () => {
    const client = createClient();
    for (const attack of [
      "/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/%252e%252e/%252e%252e/etc/passwd",
      "/a/..%2f..%2fsecret",
      "/a\\..\\secret",
      `/${"a".repeat(4096)}`,
    ]) {
      expect(() => client.buildUrl(attack)).toThrow();
    }
  });

  test("path parameters are encoded and separator characters refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new ProtonClient({ fetch }));
    const result = await server.callTool("get_environment", { body: { name: "../../admin" } });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/");
    expect(url.href).not.toContain("..");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype payload keys", async () => {
    const client = createClient();
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    await expect(
      client.invoke("POST", TARGET, { body: polluted as never })
    ).rejects.toThrow("Prototype pollution key rejected");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"admin":true}}}}') as Record<
      string,
      unknown
    >;
    await expect(
      client.invoke("POST", TARGET, { body: nested as never })
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("query keys and MCP bodies are guarded against pollution", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ProtonClient({ fetch });
    expect(() =>
      client.buildUrl(TARGET, JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow("Prototype pollution key rejected");
    const result = await tool("get_environment").handler({
      body: JSON.parse('{"constructor":{"prototype":{"polluted":1}}}') as Record<string, unknown>,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in header values and header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new ProtonClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } })
        .getEnvironment()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ProtonClient({ fetch, headers: { "X-Bad\r\nInjected": "1" } }).getEnvironment()
    ).rejects.toThrow("Invalid header name");
    expect(() =>
      createClient().buildUrl("/#X-Amz-Target=AwsProton20200720.GetEnvironment\r\nX: 1")
    ).toThrow();
  });
});

describe("red team: ReDoS and payload denial-of-service", () => {
  test("Zod MCP schemas refuse deep nesting and oversized payloads quickly", () => {
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 64; i += 1) deep = { nested: deep };
    const started = Date.now();
    const nested = tool("get_environment").inputSchema.safeParse({ body: deep });
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 2048; i += 1) wide[`k${i}`] = i;
    const wideResult = tool("get_environment").inputSchema.safeParse({ body: wide });
    const huge = tool("get_environment").inputSchema.safeParse({ body: { name: "x".repeat(20000) } });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(nested.success).toBe(false);
    expect(wideResult.success).toBe(false);
    expect(huge.success).toBe(false);
  });

  test("pagination tokens are length capped and control characters refused", () => {
    const schema = tool("list_environments").inputSchema;
    expect(schema.safeParse({ body: {}, nextToken: "a".repeat(5000) }).success).toBe(false);
    expect(schema.safeParse({ body: {}, nextToken: "ok\r\nInjected: 1" }).success).toBe(false);
    expect(schema.safeParse({ body: {}, nextToken: "abc", maxResults: 5 }).success).toBe(true);
    expect(schema.safeParse({ body: {}, maxResults: 1_000_000 }).success).toBe(false);
  });
});

describe("red team: secret leakage and refresh races", () => {
  test("credentials never appear in error messages", async () => {
    const secret = "Bearer supersecrettoken123456";
    const { fetch } = mockFetch(() => json({ message: `denied for ${secret}` }, 403));
    const client = new ProtonClient({ fetch });
    const error = await client.getEnvironment().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const text = error instanceof Error ? error.message : String(error);
    expect(text).not.toContain("supersecrettoken123456");
    expect(redact(`Authorization: ${secret}`)).not.toContain("supersecrettoken123456");
    expect(redact("AKIAIOSFODNN7EXAMPLE")).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  test("concurrent tool calls share a single OAuth refresh", async () => {
    const { fetch } = mockFetch(() => json({ environment: { name: "env" } }));
    let refreshes = 0;
    const server = createMcpServer(new ProtonClient({ fetch }), {
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => server.callTool("get_environment", { body: {} }))
    );
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    const flight = singleFlight(async () => {
      refreshes += 1;
      return refreshes;
    });
    const values = await Promise.all([flight(), flight(), flight()]);
    expect(new Set(values).size).toBe(1);
  });
});
