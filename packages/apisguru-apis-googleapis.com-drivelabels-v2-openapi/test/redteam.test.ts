import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  isBoundedInput,
  sanitizeHeaderName,
  sanitizeJson,
  sanitizePathValue,
} from "../src/security";

const TOKEN = "ya29.super-secret-bearer-token";

function okFetch(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ labels: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

function capture(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  return {
    urls,
    fetch: async (input) => {
      urls.push(String(input));
      return new Response("{}", { status: 200 });
    },
  };
}

describe("red team: SSRF and origin override", () => {
  test("refuses an absolute URL smuggled through a path parameter", () => {
    const client = new OrchidClient({ fetch: okFetch() });
    expect(() => client.buildUrl("/v2/{name}", { name: "https://evil.test/steal" })).toThrow(
      "Illegal character in path parameter"
    );
    expect(() => client.buildUrl("/v2/{name}", { name: "//evil.test/steal" })).toThrow(
      "Path traversal rejected"
    );
    expect(() =>
      client.buildUrl("/v2/{parent}/locks", { parent: "labels/abc@evil.test" })
    ).toThrow("Illegal character in path parameter");
  });

  test("refuses base URLs carrying embedded credentials", () => {
    const client = new OrchidClient({
      baseUrl: "https://user:pass@drivelabels.googleapis.com/",
      fetch: okFetch(),
    });
    expect(() => client.buildUrl("/v2/labels")).toThrow("Base URL must not contain credentials");
  });

  test("never calls fetch for a rejected URL", async () => {
    const { fetch, urls } = capture();
    const client = new OrchidClient({ fetch });
    await expect(client.getUserCapabilities({ name: "https://evil.test/x" })).rejects.toThrow(
      "Illegal character in path parameter"
    );
    expect(urls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, encoded dot segments and encoded slashes", () => {
    expect(() => sanitizePathValue("../admin")).toThrow("Path traversal rejected");
    expect(() => sanitizePathValue("%2e%2e/admin")).toThrow("Path traversal rejected");
    expect(() => sanitizePathValue("labels/..%2fadmin")).toThrow("Path traversal rejected");
    expect(() => sanitizePathValue("labels/%252e%252e/admin")).toThrow("Path traversal rejected");
    expect(() => sanitizePathValue("labels//admin")).toThrow("Path traversal rejected");
    expect(() => sanitizePathValue("labels/%zz")).toThrow("Invalid percent-encoding");
  });

  test("keeps well-formed resource names intact", () => {
    expect(sanitizePathValue("labels/abc/permissions/def")).toBe("labels/abc/permissions/def");
  });

  test("the SDK refuses a traversal attempt before any network call", async () => {
    const { fetch, urls } = capture();
    const client = new OrchidClient({ fetch });
    await expect(client.listLabelLocks({ parent: "labels/../../admin" })).rejects.toThrow(
      "Path traversal rejected"
    );
    expect(urls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", () => {
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}');
    expect(() => sanitizeJson(polluted)).toThrow("Prototype pollution key rejected: __proto__");
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    expect(() => sanitizeJson(nested)).toThrow("Prototype pollution key rejected: constructor");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("createLabel refuses a polluted payload without polluting Object.prototype", async () => {
    const { fetch, urls } = capture();
    const client = new OrchidClient({ fetch });
    const payload = JSON.parse('{"labelType":"SHARED","__proto__":{"polluted":true}}');
    await expect(client.createLabel(payload, { languageCode: "en" })).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(urls).toHaveLength(0);
  });

  test("MCP input with a prototype key is rejected before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: okFetch() }));
    const hostile = JSON.parse('{"pageToken":"x","__proto__":{"polluted":true}}');
    const result = await server.callTool("list_labels", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input rejected: oversized or unsafe structure");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF and spaces in header names", () => {
    expect(() => sanitizeHeaderName("X-Bad\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Bad")).toThrow("Invalid header name");
  });

  test("the client refuses to send a CRLF-laced authorization header", async () => {
    const { fetch, urls } = capture();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listLabels()).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("rejects deeply nested JSON bodies", () => {
    let nested: unknown = 1;
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      nested = { child: nested };
    }
    expect(() => sanitizeJson(nested)).toThrow("Payload nesting too deep");
  });

  test("MCP schemas cap string length instead of backtracking on huge input", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: okFetch() }));
    const tool = tools.find((entry) => entry.name === "get_user_capabilities");
    if (!tool) {
      throw new Error("get_user_capabilities tool missing");
    }
    expect(tool.inputSchema.safeParse({ name: "a".repeat(200_000) }).success).toBe(false);
    const fast = Date.now();
    tool.inputSchema.safeParse({ name: `${"a/".repeat(50_000)}..` });
    expect(Date.now() - fast).toBeLessThan(1_000);
  });

  test("bounded input guard stops deep nesting and oversized strings", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    expect(isBoundedInput(nested)).toBe(false);
    expect(isBoundedInput({ pageToken: "x".repeat(10_000) })).toBe(false);
    expect(isBoundedInput({ pageSize: 5, view: "LABEL_VIEW_BASIC" })).toBe(true);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("error messages never echo the bearer token", async () => {
    const leaky: FetchLike = async () => {
      throw new Error(`connection failed while using ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: leaky, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.listLabels().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("ApiError messages never echo the bearer token", async () => {
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ message: "denied" }), { status: 403 });
    const client = new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.listLabels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.status).toBe(403);
    }
  });

  test("concurrent callers share one in-flight token refresh", async () => {
    let calls = 0;
    let resolve: (value: string) => void = () => undefined;
    const provider = (): Promise<string> => {
      calls += 1;
      return new Promise<string>((done) => {
        resolve = done;
      });
    };
    const client = createClient({ fetch: okFetch() });
    const first = client.refreshToken(provider);
    const second = client.refreshToken(provider);
    const third = client.refreshToken(provider);
    resolve("fresh-token");
    const tokens = await Promise.all([first, second, third]);
    expect(calls).toBe(1);
    expect(tokens).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
    const fourth = client.refreshToken(provider);
    const fifth = client.refreshToken(provider);
    resolve("second-token");
    expect(await Promise.all([fourth, fifth])).toEqual(["second-token", "second-token"]);
    expect(calls).toBe(2);
  });
});
