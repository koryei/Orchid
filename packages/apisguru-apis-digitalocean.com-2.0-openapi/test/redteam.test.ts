import { describe, expect, test } from "bun:test";
import {
  MAX_INPUT_LENGTH,
  MAX_PARAM_LENGTH,
  MCP_TOOLS,
  OrchidClient,
  REDACTED,
  assertBounded,
  assertSameOrigin,
  createMcpServer,
  headerName,
  headerValue,
  safeBody,
  safeRecord,
} from "../src/index";

const JSON_OBJECT =
  '{"account":{"uuid":"abc","status":"active"},"droplets":[{"id":1,"name":"web-1"}]}';

function okFetch(): (input: string | URL, init?: RequestInit) => Promise<Response> {
  return async () => new Response(JSON_OBJECT, { status: 200, headers: { "Content-Type": "application/json" } });
}

function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let level = 0; level < depth; level += 1) value = { nested: value };
  return value;
}

describe("red team: SSRF and origin override", () => {
  test("origin override to an attacker host is refused", () => {
    expect(() => assertSameOrigin(new URL("https://evil.test/v2/account"), "https://api.digitalocean.com")).toThrow(
      "SSRF blocked"
    );
    expect(() => assertSameOrigin(new URL("http://127.0.0.1/v2/account"), "https://api.digitalocean.com")).toThrow(
      "SSRF blocked"
    );
    expect(() => assertSameOrigin(new URL("file:///etc/passwd"), "https://api.digitalocean.com")).toThrow(
      "Unsupported protocol"
    );
  });

  test("credential-bearing base URLs cannot smuggle a different host", () => {
    const hijacked = new OrchidClient({ baseUrl: "https://api.digitalocean.com@evil.test" });
    expect(() => hijacked.buildUrl("/v2/account")).toThrow("SSRF blocked");
    const mapped = new OrchidClient({ baseUrl: "https://api.digitalocean.com" });
    expect(mapped.buildUrl("/v2/account").origin).toBe("https://api.digitalocean.com");
  });
});

describe("red team: path traversal", () => {
  const client = new OrchidClient({ fetch: okFetch() });

  test("dot-dot and encoded traversal in path parameters are refused", async () => {
    await expect(client.tags_get({ path: { tag_id: "../../admin" } })).rejects.toThrow("Path traversal blocked");
    await expect(client.tags_get({ path: { tag_id: "%2e%2e%2fadmin" } })).rejects.toThrow("Path traversal blocked");
    await expect(client.tags_get({ path: { tag_id: "..%252f..%252fadmin" } })).rejects.toThrow(
      "Path traversal blocked"
    );
    await expect(client.tags_get({ path: { tag_id: "safe%2Fescape" } })).rejects.toThrow("Path traversal blocked");
  });

  test("benign path values still resolve to the documented route", async () => {
    const seen: string[] = [];
    const recorder = new OrchidClient({
      fetch: async (input) => {
        seen.push(input instanceof URL ? input.pathname : new URL(String(input)).pathname);
        return new Response("{}");
      },
    });
    await recorder.tags_get({ path: { tag_id: "prod-1" } });
    expect(seen).toEqual(["/v2/tags/prod-1"]);
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor keys are rejected without touching Object.prototype", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => safeRecord(protoPayload, "body")).toThrow("Prototype pollution blocked");
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    expect(() => safeRecord(constructorPayload, "body")).toThrow("Prototype pollution blocked");
    expect(() => safeBody(JSON.parse('{"a":{"__proto__":{"polluted":true}}}'))).toThrow("Prototype pollution blocked");
    const probe: Record<string, unknown> = {};
    expect(probe["polluted"]).toBeUndefined();
  });

  test("query maps with polluting keys never reach the URL", () => {
    const client = new OrchidClient({ fetch: okFetch() });
    expect(() => client.buildUrl("/v2/tags", JSON.parse('{"__proto__":{"x":1}}'))).toThrow("Prototype pollution blocked");
  });
});

describe("red team: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are refused", () => {
    expect(() => headerValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF");
    expect(() => headerValue("a\nb")).toThrow("Invalid CRLF");
    expect(() => headerValue("a\0b")).toThrow("Invalid CRLF");
    expect(headerValue("application/json")).toBe("application/json");
  });

  test("header names must be RFC 7230 tokens", () => {
    expect(() => headerName("X-Bad\r\nInjected")).toThrow("Invalid header name");
    expect(() => headerName("X Bad")).toThrow("Invalid header name");
    expect(headerName("X-Request-Id")).toBe("X-Request-Id");
  });

  test("injected headers are refused before the request is sent", async () => {
    let sent = 0;
    const client = new OrchidClient({
      fetch: async () => {
        sent += 1;
        return new Response("{}");
      },
    });
    await expect(client.tags_list({ headers: { "X-Bad\r\nInjected": "1" } })).rejects.toThrow("Invalid header name");
    await expect(client.tags_list({ headers: { "X-Bad": "1\r\nX-Injected: 1" } })).rejects.toThrow("Invalid CRLF");
    expect(sent).toBe(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deep nesting and oversized strings are rejected up front", () => {
    expect(() => assertBounded(nest(40))).toThrow("Input nesting too deep");
    expect(() => assertBounded("x".repeat(MAX_INPUT_LENGTH + 1))).toThrow("Input string too long");
    expect(() => safeBody({ blob: "y".repeat(MAX_INPUT_LENGTH + 10) })).toThrow("Input string too long");
    expect(() => assertBounded(nest(3))).not.toThrow();
  });

  test("MCP parameter schemas cap scalar length", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "tags_get");
    if (!tool) throw new Error("tags_get missing");
    expect(tool.inputSchema.safeParse({ tag_id: "a".repeat(MAX_PARAM_LENGTH + 1) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ tag_id: "a".repeat(MAX_PARAM_LENGTH) }).success).toBe(true);
  });

  test("MCP handlers refuse hostile nested input instead of crashing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: okFetch() }));
    const result = await server.callTool("tags_get", nest(64));
    expect(result.isError).toBe(true);
  });
});

describe("red team: token leakage and refresh races", () => {
  const SECRET = "do_redteam_secret_value";

  test("error messages never contain the bearer token", async () => {
    const failing = new OrchidClient({
      token: SECRET,
      maxRetries: 0,
      fetch: async () => new Response("{}", { status: 500 }),
    });
    const httpError = await failing.tags_list().catch((error: unknown) => error);
    expect(httpError instanceof Error).toBe(true);
    if (httpError instanceof Error) expect(httpError.message.includes(SECRET)).toBe(false);

    const leaky = new OrchidClient({
      token: SECRET,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`upstream rejected Bearer ${SECRET}`);
      },
    });
    const networkError = await leaky.tags_list().catch((error: unknown) => error);
    expect(networkError instanceof Error).toBe(true);
    if (networkError instanceof Error) {
      expect(networkError.message.includes(SECRET)).toBe(false);
      expect(networkError.message.includes(REDACTED)).toBe(true);
    }
  });

  test("concurrent calls share a single OAuth refresh", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return "fresh-token";
      },
      fetch: async () => new Response("{}"),
    });
    await Promise.all([client.tags_list(), client.vpcs_list(), client.regions_list()]);
    expect(refreshes).toBe(1);
  });
});
