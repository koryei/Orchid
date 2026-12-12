import { describe, expect, test } from "bun:test";
import {
  ConfigApiError,
  ConfigClient,
  createClient,
  operationPath,
  type JsonObject,
  type OperationId,
} from "../src/client";
import { assertSafePath, resolveSameOrigin } from "../src/http";
import { assertHeader, assertSafePayload, redactSecrets } from "../src/guard";
import { callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

/** Builds an arbitrarily deep object without recursing in the test itself. */
function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

const BASE = "https://config.us-east-1.amazonaws.com";

describe("red team: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash host overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/@evil.example.com/steal")).not.toThrow();
    expect(new URL(client.buildUrl("/@evil.example.com/steal")).origin).toBe(BASE);
    expect(new URL(client.buildUrl("/#X-Amz-Target=StarlingDoveService.GetStoredQuery")).origin).toBe(
      BASE
    );
  });

  test("refuses a base URL whose path is smuggled into the request", () => {
    const client = new ConfigClient({ baseUrl: "https://config.us-east-1.amazonaws.com/" });
    expect(client.buildUrl(operationPath("DescribeConfigRules"))).toBe(
      `${BASE}/#X-Amz-Target=StarlingDoveService.DescribeConfigRules`
    );
    expect(() => resolveSameOrigin(BASE, "//config.evil.example/x")).toThrow(/foreign origin/);
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments and their encoded forms", () => {
    for (const hostile of [
      "/../../admin",
      "/a/../b",
      "/%2e%2e/%2e%2e/admin",
      "/%2E./admin",
      "/a%2f..%2fb",
      "/a%5c..%5cb",
      "/%00",
    ]) {
      expect(() => resolveSameOrigin(BASE, hostile)).toThrow();
    }
  });

  test("a traversal path is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/secret")).toThrow(/traversal/);
    expect(calls).toHaveLength(0);
    expect(assertSafePath).toBeDefined();
  });
});

describe("red team: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    const polluted: JsonObject = JSON.parse(
      '{"ConfigRule":{"__proto__":{"polluted":true}}}'
    ) as JsonObject;
    const nested: JsonObject = JSON.parse(
      '{"ConfigRule":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as JsonObject;

    await expect(client.putConfigRule(polluted)).rejects.toThrow(/unsafe key/);
    await expect(client.putConfigRule(nested)).rejects.toThrow(/unsafe key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas refuse polluted payloads without polluting Object.prototype", () => {
    const tool = findTool("PutConfigurationAggregator");
    expect(tool).toBeDefined();
    const raw: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    const result = tool?.inputSchema.safeParse(raw);
    expect(result?.success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CR/LF, NUL and non-token header names at construction and per call", async () => {
    expect(() => new ConfigClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow(/unsafe value/);
    expect(() => new ConfigClient({ headers: { "X-Test\nX-Evil": "1" } })).toThrow(/invalid header name/);
    expect(() => assertHeader("X-Test", "a\0b")).toThrow(/unsafe value/);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    await expect(
      client.getStoredQuery({ QueryName: "q" }, { headers: { Authorization: "Bearer x\r\nX-Evil: 1" } })
    ).rejects.toThrow(/unsafe value/);
    expect(calls).toHaveLength(0);
  });

  test("query parameters are percent-encoded instead of becoming header bytes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });

    await client.describeConfigRules({ NextToken: "a\r\nX-Injected: 1" });

    const call = calls[0];
    expect(call).toBeDefined();
    expect(call?.url).not.toMatch(/[\r\n]/);
    expect(call?.url).toContain("%0D%0A");
    expect(call?.headers.get("X-Injected")).toBeNull();
  });

  test("MCP schemas refuse CR/LF anywhere in the payload", () => {
    const tool = findTool("PutConfigRule");
    expect(tool?.inputSchema.safeParse({ ConfigRule: { ConfigRuleName: "a\r\nb" } }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ Tags: [{ Key: "k", Value: "ok\n" }] }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ConfigRule: { ConfigRuleName: "clean" } }).success).toBe(
      true
    );
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("refuses over-deep nesting and huge payloads in bounded time", () => {
    expect(() => assertSafePayload(nest(10))).not.toThrow();
    expect(() => assertSafePayload(nest(64))).toThrow(/nested too deeply/);

    const wide: unknown[] = [];
    for (let i = 0; i < 20_001; i += 1) {
      wide.push(i);
    }
    expect(() => assertSafePayload(wide)).toThrow(/too large/);

    const huge = "x".repeat(1_000_001);
    expect(() => assertSafePayload({ value: huge })).toThrow(/oversized string/);
  });

  test("a cyclic document terminates instead of hanging", () => {
    const node: Record<string, unknown> = { name: "cycle" };
    node["self"] = node;
    expect(() => assertSafePayload(node)).toThrow(/too large|nested too deeply/);
  });

  test("MCP schemas refuse deep nesting and pathological strings quickly", () => {
    const tool = findTool("PutConfigRule");
    const start = Date.now();
    expect(tool?.inputSchema.safeParse(nest(200)).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Pattern: "((((((((((a))))))))))".repeat(500) }).success).toBe(
      true
    );
    expect(Date.now() - start).toBeLessThan(2000);
  });
});

describe("red team: token leakage and concurrent refresh", () => {
  test("error messages and logs never carry a credential", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied for Bearer super-secret-token" }, 403)
    );
    const client = new ConfigClient({ fetch });

    let caught: unknown;
    try {
      await client.getStoredQuery({ QueryName: "q" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ConfigApiError);
    const message = (caught as ConfigApiError).message;
    expect(message).not.toContain("super-secret-token");
    expect(redactSecrets("X-Amz-Security-Token=abc123")).not.toContain("abc123");
    expect(redactSecrets("AKIAIOSFODNN7EXAMPLE")).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  test("concurrent calls with different credentials never share headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    const tokens = ["token-a", "token-b", "token-c"];

    await Promise.all(
      tokens.map((token) =>
        client.getStoredQuery({ QueryName: "q" }, { headers: { "X-Amz-Security-Token": token } })
      )
    );

    expect(calls).toHaveLength(tokens.length);
    const seen = calls.map((call) => call.headers.get("X-Amz-Security-Token"));
    expect(new Set(seen)).toEqual(new Set(tokens));

    await client.getStoredQuery({ QueryName: "q" });
    const last = calls[calls.length - 1];
    expect(last?.headers.get("X-Amz-Security-Token")).toBeNull();
  });

  test("a hostile operation selector is refused by the header guard", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    const hostile = "GetStoredQuery\r\nX-Evil: 1" as unknown as OperationId;

    await expect(client.invoke(hostile, {})).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool validates before any network access", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });
    await expect(callTool("GetStoredQuery", { QueryName: "a\r\nb" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("red team: configuration isolation", () => {
  test("mutating the caller's header bag after construction cannot inject a header later", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const headers: Record<string, string> = { "X-Amz-Security-Token": "good" };
    const client = new ConfigClient({ fetch, headers });

    headers["X-Evil"] = "injected\r\nX-Other: 1";
    delete headers["X-Amz-Security-Token"];
    await client.getStoredQuery({ QueryName: "q" });

    const call = calls[0];
    expect(call?.headers.get("X-Evil")).toBeNull();
    expect(call?.headers.get("X-Amz-Security-Token")).toBe("good");
  });

  test("a base URL with a path prefix cannot redirect requests away from its origin", () => {
    const client = new ConfigClient({ baseUrl: "https://config.us-east-1.amazonaws.com/evil/prefix" });
    const url = new URL(client.buildUrl(operationPath("GetStoredQuery")));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/");
    expect(() => client.buildUrl("/../evil")).toThrow(/traversal/);
  });

  test("pollution keys inside arrays are refused too", () => {
    const payload: unknown = JSON.parse('[{"__proto__":{"polluted":true}}]');
    expect(() => assertSafePayload(payload)).toThrow(/unsafe key/);
    expect(() => assertSafePayload(JSON.parse('{"a":{"b":{"constructor":{"prototype":1}}}}'))).toThrow(
      /unsafe key/
    );
    expect(() => assertSafePayload(JSON.parse('{"constructorName":"fine"}'))).not.toThrow();
  });
});
