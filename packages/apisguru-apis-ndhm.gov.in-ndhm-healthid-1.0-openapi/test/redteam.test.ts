import { describe, expect, test } from "bun:test";
import { HealthIdClient, type FetchLike } from "../src/client";
import { fillPath, safePathParam, safeUrl } from "../src/guard";
import { createMcpServer, schemaFor } from "../src/mcp";
import type { Route } from "../src/endpoints";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const okFetch: FetchLike = async () => json({ ok: true });

function syntheticRoute(path: string): Route {
  return { name: "getThing", method: "GET", path, operationId: "getThingUsingGET", args: "options" };
}

describe("SSRF and origin override", () => {
  test("userinfo syntax in a path cannot move the request to another origin", () => {
    const client = new HealthIdClient({ baseUrl: "https://api.example.test" });
    const sneaky = client.buildUrl("@evil.test/steal");
    expect(sneaky.hostname).toBe("api.example.test");
    expect(sneaky.username).toBe("");
    const cert = client.buildUrl("/v1/auth/cert@evil.test");
    expect(cert.origin).toBe("https://api.example.test");
    expect(cert.pathname).toBe("/v1/auth/cert@evil.test");
    const relative = safeUrl("https://api.example.test/api", "//evil.test/x");
    expect(relative.origin).toBe("https://api.example.test");
  });

  test("non-http protocols are refused", () => {
    expect(() => new HealthIdClient({ baseUrl: "file:///etc" }).buildUrl("/passwd")).toThrow("Unsupported protocol");
    expect(() => new HealthIdClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("credentials embedded in the base URL never reach the request", () => {
    const client = new HealthIdClient({ baseUrl: "https://user:pass@api.example.test" });
    const url = client.buildUrl("/v1/auth/cert");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    expect(url.origin).toBe("https://api.example.test");
  });
});

describe("path traversal", () => {
  test("dot segments, encoded slashes and separators are refused", () => {
    const attacks = ["../etc/passwd", "..%2f..%2fadmin", "%2e%2e%2fadmin", "..", ".", "a/b", "a%5Cb", "%00x"];
    for (const attack of attacks) {
      expect(() => safePathParam("thingId", attack)).toThrow();
    }
  });

  test("fillPath refuses to substitute an unsafe segment", () => {
    expect(() => fillPath("/v1/thing/{thingId}", { thingId: "../../admin" })).toThrow("unsafe segment");
    expect(fillPath("/v1/thing/{thingId}", { thingId: "a b" })).toBe("/v1/thing/a%20b");
    expect(() => fillPath("/v1/thing/{thingId}", {})).toThrow("Missing path parameter");
  });

  test("the derived Zod schema rejects traversal in path parameters", () => {
    const schema = schemaFor(syntheticRoute("/v1/thing/{thingId}"));
    expect(schema.safeParse({ thingId: "abc" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ thingId: "../admin" }).success).toBe(false);
    expect(schema.safeParse({ thingId: "%2e%2e%2fadmin" }).success).toBe(false);
  });
});

describe("prototype pollution", () => {
  test("a __proto__ key in a JSON body is refused before any request", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const client = new HealthIdClient({ fetch: fetchImpl });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    await expect(client.initiateAuth(payload as { authMethod: "PASSWORD" })).rejects.toThrow("forbidden key");
    expect(calls).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested constructor.prototype keys are refused", async () => {
    const client = new HealthIdClient({ fetch: okFetch });
    const payload = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":1}}}}') as unknown;
    await expect(client.initiateAuth(payload as { authMethod: "PASSWORD" })).rejects.toThrow("forbidden key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP body schema rejects polluting payloads", async () => {
    let calls = 0;
    const countingFetch: FetchLike = async () => {
      calls += 1;
      return json({});
    };
    const server = createMcpServer(new HealthIdClient({ fetch: countingFetch }));
    const result = await server.callTool("initiate_auth_post", {
      body: JSON.parse('{"__proto__":{"polluted":1}}') as Record<string, unknown>,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("forbidden key");
    expect(calls).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("auth tokens and custom headers cannot inject headers", async () => {
    const client = new HealthIdClient({ fetch: okFetch, headers: { "X-Custom": "a\r\nX-Evil: 1" } });
    await expect(client.getCert()).rejects.toThrow("Invalid CRLF sequence");

    const tokenClient = new HealthIdClient({ fetch: okFetch });
    await expect(tokenClient.getCert({ token: "abc\r\nX-Evil: 1" })).rejects.toThrow("Invalid CRLF sequence");
    await expect(tokenClient.getCert({ healthId: "a\nb" })).rejects.toThrow("Invalid CRLF sequence");
    await expect(tokenClient.getCert({ acceptLanguage: "en-US\r\nX-Evil: 1" })).rejects.toThrow("Invalid CRLF sequence");
    await expect(tokenClient.getCert({ token: "abc\u0000def" })).rejects.toThrow("Invalid control character");
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested bodies are refused quickly", async () => {
    const client = new HealthIdClient({ fetch: okFetch });
    let nested: unknown = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    const started = performance.now();
    await expect(client.initiateAuth(nested as { authMethod: "PASSWORD" })).rejects.toThrow("maximum depth");
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("oversized bodies and structures are refused", async () => {
    const client = new HealthIdClient({ fetch: okFetch });
    await expect(
      client.initiateAuth({ authMethod: "PASSWORD", blob: "x".repeat(300_000) } as unknown as { authMethod: "PASSWORD" })
    ).rejects.toThrow("exceeds");
    const manyKeys: Record<string, number> = {};
    for (let i = 0; i < 600; i += 1) {
      manyKeys[`k${i}`] = i;
    }
    await expect(client.initiateAuth(manyKeys as unknown as { authMethod: "PASSWORD" })).rejects.toThrow("exceeds");
  });

  test("oversized MCP inputs are rejected by the Zod schemas", () => {
    const schema = schemaFor(syntheticRoute("/v1/auth/cert"));
    expect(schema.safeParse({ token: "a".repeat(5_000) }).success).toBe(false);
    expect(schema.safeParse({ token: "a".repeat(10) }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(true);
  });
});

describe("token leakage", () => {
  test("a token inside a transport error is redacted", async () => {
    const token = "super-secret-token-value";
    const failingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected ${token}`);
    };
    const client = new HealthIdClient({ fetch: failingFetch, maxRetries: 0, getToken: async () => token });
    const error = await client.getCert().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP tool error results never echo the token", async () => {
    const token = "another-secret-token";
    const failingFetch: FetchLike = async () => {
      throw new Error(`socket closed while sending ${token}`);
    };
    const server = createMcpServer(new HealthIdClient({ fetch: failingFetch, maxRetries: 0 }));
    const result = await server.callTool("get_cert_get", { token });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });
});
