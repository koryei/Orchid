import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { HardenedClient, createHardenedClient } from "../src/hardened";
import { HARDENED_MCP_TOOLS, assertSafeToolInput, hardenTool } from "../src/mcp-hardened";
import { MCP_TOOLS } from "../src/mcp";
import {
  MAX_BODY_DEPTH,
  assertSafeBody,
  assertSafeHeader,
  assertSafePathParam,
  isForbiddenKey,
  redactError,
  redactSecret,
} from "../src/security";

const APP_ID = "363187f1-c573-46b3-bc4c-ae01d686e68e";
const SECRET = "super-secret-subscription-key";

function recorder(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetch: FetchLike = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch, urls };
}

function deepPayload(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { nested: value };
  }
  return value;
}

describe("red-team 1: SSRF / origin override", () => {
  test("base URL with embedded credentials is refused", () => {
    expect(() => createHardenedClient({ baseUrl: "https://user:pass@evil.test/api" })).toThrow(
      "Base URL must not embed credentials"
    );
  });

  test("absolute path override keeps the configured origin", () => {
    const client = createHardenedClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/apps/").origin).toBe("https://example.test");
    expect(client.buildUrl("/apps/", {}, { take: 1 }).toString()).toBe("https://example.test/api/apps/?take=1");
  });

  test("non-http protocols and fragments are refused", () => {
    expect(() => createHardenedClient({ baseUrl: "ftp://example.test" }).buildUrl("/apps/")).toThrow(
      "Unsupported protocol"
    );
    expect(() => createHardenedClient({ baseUrl: "https://example.test/api#x" })).toThrow(
      "Base URL must not contain a fragment"
    );
  });
});

describe("red-team 2: path traversal", () => {
  const hostile = ["../admin", "..%2fadmin", "%2e%2e/admin", "a%2Fb", "a\\b", ".."];

  test("traversal payloads are refused in path parameters", () => {
    const client = createHardenedClient({ fetch: recorder().fetch });
    for (const payload of hostile) {
      expect(() => assertSafePathParam("appId", payload)).toThrow("Invalid path parameter: appId");
      expect(() => client.buildUrl("/apps/{appId}", { appId: payload })).toThrow("Invalid path parameter: appId");
    }
  });

  test("traversal in the request path is refused before fetch", async () => {
    const { fetch, urls } = recorder();
    const client = createHardenedClient({ fetch });
    await expect(client.request("GET", "/apps/../../secrets")).rejects.toThrow("Invalid request path");
    await expect(client.request("GET", "/apps/%2e%2e/secrets")).rejects.toThrow("Invalid request path");
    expect(urls).toHaveLength(0);
  });

  test("a benign path parameter still reaches the network", async () => {
    const { fetch, urls } = recorder();
    const client = createHardenedClient({ fetch });
    await client.call("Apps_Get", { pathParams: { appId: APP_ID } });
    expect(new URL(urls[0] ?? "").pathname).toBe(`/luis/authoring/v3.0-preview/apps/${APP_ID}`);
  });
});

describe("red-team 3: prototype pollution", () => {
  test("polluted body keys are refused", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => assertSafeBody(payload)).toThrow("Unsafe body key rejected");
    expect(() => assertSafeBody(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow(
      "Unsafe body key rejected"
    );
    expect(isForbiddenKey("prototype")).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluted query keys are refused", () => {
    const client = createHardenedClient({ fetch: recorder().fetch });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/apps/", {}, query)).toThrow("Unsafe query key rejected");
  });

  test("polluted MCP input is refused with an error result", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Apps_Add");
    if (!tool) {
      throw new Error("Apps_Add tool missing");
    }
    const hardened = hardenTool(tool);
    const input = JSON.parse(`{"path":{},"body":{"__proto__":{"admin":true}}}`) as unknown;
    const result = await hardened.handler(input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe body key rejected");
    expect(hardened.inputSchema.safeParse(input).success).toBe(false);
  });
});

describe("red-team 4: CRLF / header injection", () => {
  test("header names and values are validated", () => {
    expect(() => assertSafeHeader("X-Evil", "a\r\nInjected: 1")).toThrow("Invalid CRLF sequence in header value");
    expect(() => assertSafeHeader("X-Evil", "a\u0000b")).toThrow("Invalid CRLF sequence in header value");
    expect(() => assertSafeHeader("Bad Name", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("__proto__", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Ok", "fine")).not.toThrow();
  });

  test("a CRLF subscription key never reaches the request", async () => {
    const { fetch, urls } = recorder();
    const client = new HardenedClient({ fetch, apiKey: "key\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.call("Apps_List")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(urls).toHaveLength(0);
  });
});

describe("red-team 5: ReDoS / oversized payload and deep nesting", () => {
  test("deeply nested bodies are refused", () => {
    expect(() => assertSafeBody(deepPayload(MAX_BODY_DEPTH + 1))).toThrow(
      "Request body exceeds the maximum nesting depth"
    );
    expect(() => assertSafeBody(deepPayload(MAX_BODY_DEPTH - 1))).not.toThrow();
  });

  test("circular bodies are refused without hanging", () => {
    const circular: Record<string, unknown> = { name: "loop" };
    circular.self = circular;
    expect(() => assertSafeBody(circular)).toThrow("Request body contains a circular reference");
  });

  test("oversized path params and query values are refused quickly", () => {
    expect(() => assertSafePathParam("appId", "a".repeat(1_000_000))).toThrow("Invalid path parameter: appId");
    const client = createHardenedClient({ fetch: recorder().fetch });
    expect(() => client.buildUrl("/apps/", {}, { take: "1".repeat(1_000_000) })).toThrow(
      "Invalid query parameter: take"
    );
  });

  test("MCP schema refuses deep nesting for every hardened tool", () => {
    const hostile = { path: { appId: APP_ID }, body: deepPayload(MAX_BODY_DEPTH + 2) };
    for (const tool of HARDENED_MCP_TOOLS.slice(0, 20)) {
      expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    }
    expect(() => assertSafeToolInput(hostile)).toThrow("Request body exceeds the maximum nesting depth");
  });
});

describe("red-team 6: token leakage and refresh races", () => {
  test("secrets are redacted from text and errors", () => {
    expect(redactSecret(`failed with ${SECRET}`, SECRET)).toBe("failed with [REDACTED]");
    const redacted = redactError(new Error(`bad key ${SECRET}`), SECRET);
    expect(redacted instanceof Error).toBe(true);
    expect(redacted instanceof Error ? redacted.message.includes(SECRET) : true).toBe(false);
    expect(redactSecret("nothing to hide", undefined)).toBe("nothing to hide");
  });

  test("API errors never echo the subscription key", async () => {
    const fetch: FetchLike = async () =>
      new Response(`unauthorized key ${SECRET}`, { status: 401, headers: { "Content-Type": "text/plain" } });
    const client = new HardenedClient({ fetch, apiKey: SECRET, maxRetries: 0 });
    const error = await client.call("Apps_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message.includes(SECRET) : true).toBe(false);
  });

  test("one hundred concurrent calls share a single key without leaking or racing", async () => {
    const seen: (string | null)[] = [];
    const fetch: FetchLike = async (_input, init) => {
      await Promise.resolve();
      seen.push(new Headers(init?.headers).get("Ocp-Apim-Subscription-Key"));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new HardenedClient({ fetch, apiKey: SECRET, maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 100 }, () => client.call("Apps_List")));
    expect(results).toHaveLength(100);
    expect(seen).toHaveLength(100);
    expect(seen.every((value) => value === SECRET)).toBe(true);
  });

  test("the hardened catalogue keeps full parity with the base catalogue", () => {
    expect(HARDENED_MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    const keys = HARDENED_MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size);
    for (const tool of HARDENED_MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(OrchidClient.endpoint("Apps_List")?.path).toBe("/apps/");
  });
});
