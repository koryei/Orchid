import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  assertSafeDepth,
  assertSafePathSegment,
  assertSafeQueryKey,
  assertSameOrigin,
  redactSecrets,
  sanitizeJson,
} from "../src/security";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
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

/** Build a deeply nested object without recursion. */
function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const child: Record<string, unknown> = {};
    cursor.child = child;
    cursor = child;
  }
  return root;
}

describe("red-team: SSRF and origin override", () => {
  test("path parameters cannot escape the configured base path", () => {
    const client = new OrchidClient({ baseUrl: "https://pac.example/api/v1" });
    expect(() => client.buildUrl("/../../admin")).toThrow("path traversal blocked");
    expect(() => client.buildUrl("/device/../..//evil.test")).toThrow("path traversal blocked");
  });

  test("base URLs carrying embedded credentials are rejected", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@pac.example/api/v1" });
    expect(() => client.buildUrl("/device")).toThrow("URL credentials are not allowed");
  });

  test("protocol-relative paths and foreign origins stay on the base origin", () => {
    const client = new OrchidClient({ baseUrl: "https://pac.example/api/v1" });
    const url = client.buildUrl("//evil.test/device");
    expect(url.origin).toBe("https://pac.example");
    expect(url.host).toBe("pac.example");
    const base = new URL("https://pac.example/api/v1");
    expect(() => assertSameOrigin(new URL("https://evil.test/api/v1/device"), base)).toThrow("SSRF blocked");
    expect(() => assertSameOrigin(new URL("http://pac.example/api/v1/device"), base)).toThrow("SSRF blocked");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("dot segments, encoded separators and control characters are rejected", () => {
    expect(() => assertSafePathSegment("tableName", "..")).toThrow("Path traversal");
    expect(() => assertSafePathSegment("tableName", "a/../../b")).toThrow("Path traversal");
    expect(() => assertSafePathSegment("tableName", "..%2f..%2fetc")).toThrow("Encoded path traversal");
    expect(() => assertSafePathSegment("tableName", "%2e%2e")).toThrow("Encoded path traversal");
    expect(() => assertSafePathSegment("tableName", "a\\..\\b")).toThrow("Path traversal");
    expect(() => assertSafePathSegment("tableName", "bad\r\nname")).toThrow("control character");
    expect(() => assertSafePathSegment("tableName", "x".repeat(500))).toThrow("too long");
    expect(() => assertSafePathSegment("tableName", "")).toThrow("Empty path parameter");
  });

  test("the SDK refuses traversal payloads before issuing a request", () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    expect(() => client.readStringTable("../../etc/passwd")).toThrow("Path traversal");
    expect(() => client.readFloatTableElement("%2e%2e%2fsecret", 0)).toThrow("Encoded path traversal");
    expect(() => client.writeStringVar("a\r\nb", { value: "x" })).toThrow("control character");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("hostile JSON keys never reach the object prototype", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean).toEqual({ ok: 1 });
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
  });

  test("responses are sanitised and query keys are validated", async () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"value":3}');
    const { fetch } = mockFetch(() => json(hostile));
    const client = new OrchidClient({ fetch });
    const result = (await client.readFloatVar("f1")) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(result).sort()).toEqual(["value"]);
    expect(() => assertSafeQueryKey("__proto__")).toThrow("Unsafe query parameter");
    expect(() => assertSafeQueryKey("constructor")).toThrow("Unsafe query parameter");
    expect(() => client.buildUrl("/device", { prototype: "x" })).toThrow("Unsafe query parameter");
  });

  test("MCP tools reject polluted inputs through strict schemas", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: 1 })).fetch }));
    const polluted = JSON.parse('{"floatName":"f1","value":1,"__proto__":{"polluted":true}}');
    const result = await server.callTool("write_float_var", polluted);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header names and values with control characters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(injected.readDeviceDetails()).rejects.toThrow("control character");
    const badName = new OrchidClient({ fetch, maxRetries: 0, headers: { "Bad Header": "x" } });
    await expect(badName.readDeviceDetails()).rejects.toThrow("Invalid header name");
    const badKey = new OrchidClient({ fetch, maxRetries: 0, keyId: "kid\r\nX-Evil: 1", keyValue: "s" });
    await expect(badKey.readDeviceDetails()).rejects.toThrow("control character");
    expect(calls).toHaveLength(0);
  });

  test("a legitimate header set is forwarded unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace-Id": "abc-123" } });
    await client.readDeviceDetails();
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc-123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("red-team: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested inputs are rejected in linear time", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: 1 })).fetch }));
    const started = Date.now();
    const result = await server.callTool("write_float_var", { floatName: "f1", value: 1, extra: nested(400) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(() => assertSafeDepth(nested(50))).toThrow("nesting depth");
  });

  test("oversized arrays and strings are rejected by the Zod schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "write_float_table");
    if (!tool) {
      throw new Error("write_float_table tool missing");
    }
    const oversized = new Array<number>(5000).fill(1);
    expect(tool.inputSchema.safeParse({ tableName: "t", values: oversized }).success).toBe(false);
    const stringTool = MCP_TOOLS.find((entry) => entry.name === "write_string_var");
    if (!stringTool) {
      throw new Error("write_string_var tool missing");
    }
    expect(stringTool.inputSchema.safeParse({ stringName: "s", value: "x".repeat(5000) }).success).toBe(false);
    expect(stringTool.inputSchema.safeParse({ stringName: "s".repeat(500), value: "ok" }).success).toBe(false);
  });

  test("oversized upstream responses are refused", async () => {
    const huge = `{"value":"${"x".repeat(4 * 1024 * 1024 + 16)}"}`;
    const { fetch } = mockFetch(() => new Response(huge, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.readStringVar("s1")).rejects.toThrow("maximum allowed size");
  });
});

describe("red-team: auth leakage and concurrent refresh races", () => {
  test("secrets are redacted from transport error messages", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("connect failed for Basic a2lkOnNlY3JldA== with kid/secret");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, keyId: "kid", keyValue: "secret" });
    const error = await client.readDeviceDetails().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("secret");
    expect(message).not.toContain("a2lkOnNlY3JldA==");
    expect(message).toContain("[redacted]");
  });

  test("Basic credentials are redacted even when the secret is unknown", () => {
    expect(redactSecrets("failed Basic dXNlcjpwYXNz")).toBe("failed Basic [redacted]");
    expect(redactSecrets("token abcdef", ["abcdef"])).toBe("token [redacted]");
  });

  test("concurrent requests never share auth state across clients", async () => {
    const seen: { auth: string | null; call: number }[] = [];
    let call = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      call += 1;
      const current = call;
      const auth = new Headers(init?.headers).get("Authorization");
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, current % 3));
      seen.push({ auth, call: current });
      return json({ value: current });
    };
    const alice = createClient({ fetch: fetchImpl, keyId: "alice", keyValue: "a1" });
    const bob = createClient({ fetch: fetchImpl, keyId: "bob", keyValue: "b1" });
    await Promise.all([
      alice.readDeviceDetails(),
      bob.readDeviceDetails(),
      alice.readStrategyDetails(),
      bob.readStrategyDetails(),
    ]);
    const expected = new Map<number, string>([
      [1, `Basic ${btoa("alice:a1")}`],
      [2, `Basic ${btoa("bob:b1")}`],
      [3, `Basic ${btoa("alice:a1")}`],
      [4, `Basic ${btoa("bob:b1")}`],
    ]);
    expect(seen).toHaveLength(4);
    for (const entry of seen) {
      expect(entry.auth).toBe(expected.get(entry.call) ?? "");
    }
  });

  test("ApiError keeps the upstream status while hiding credentials", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: -104, message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0, keyId: "kid", keyValue: "secretvalue" });
    const error = await client.readDeviceDetails().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain("secretvalue");
    }
  });

  test("MCP tool errors never echo credentials", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("upstream rejected Basic a2lkOnNlY3JldA==");
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "read_device_details");
    if (!tool) {
      throw new Error("read_device_details tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("a2lkOnNlY3JldA==");
    expect(result.content[0]?.text).toContain("[redacted]");
  });
});
