import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { boundedInput, forbiddenKeysIn, hardenTool } from "../src/mcp-guard";
import {
  SecurityError,
  jsonWithinLimits,
  redactSecrets,
  sanitizeJson,
  sanitizePathParam,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify({ status: "UP" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhdHRhY2tlciJ9.c2lnbmF0dXJlLXZhbHVl";

function parsed<T>(json: string): T {
  return JSON.parse(json) as T;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute URL in a path cannot escape the configured origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://attacker.test/v0.5/heartbeat")).toThrow(SecurityError);
    expect(() => client.buildUrl("//attacker.test/v0.5/heartbeat")).toThrow("Protocol-relative");
    expect(() => client.buildUrl("/v0.5/../../etc/passwd")).toThrow("Path traversal");
  });

  test("base URL credentials and dot segments are refused", async () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@dev.ndhm.gov.in/gateway" }).buildUrl("/v0.5/certs"))
      .toThrow("Credentials are not allowed");
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ baseUrl: "https://dev.ndhm.gov.in/gateway/../admin", fetch });
    await expect(client.getHeartbeat()).rejects.toThrow(/base path|SSRF/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("encoded traversal in path parameters is refused", () => {
    for (const hostile of ["..", "../admin", "%2e%2e%2fadmin", "a%2Fb", "a\\b", ".", "svc\u0000id"]) {
      expect(() => sanitizePathParam("service-id", hostile)).toThrow(SecurityError);
    }
    expect(sanitizePathParam("service-id", "hip-service-1")).toBe("hip-service-1");
  });

  test("getServiceProfile refuses traversal before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.getServiceProfile("../../sessions")).rejects.toThrow("Path traversal");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are stripped from request bodies", () => {
    const hostile = parsed<Record<string, unknown>>(
      '{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":{"x":1}}}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["a", "nested"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(forbiddenKeysIn(hostile)).toEqual(["__proto__"]);
  });

  test("MCP schemas refuse polluting input", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_session");
    if (!tool) {
      throw new Error("create_session tool missing");
    }
    const hostile = parsed<unknown>(
      '{"clientId":"cm","clientSecret":"s","grantType":"client_credentials","__proto__":{"admin":true}}'
    );
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in routing headers is refused and nothing is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-CM-ID": "sbx" } });
    await expect(client.getHeartbeat({ authorization: `Bearer ${TOKEN}\r\nX-Injected: 1` })).rejects.toThrow(
      SecurityError
    );
    await expect(client.getHeartbeat({ headers: { "X-Evil\n": "1" } })).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payload denial-of-service", () => {
  test("deeply nested and oversized payloads are refused quickly", () => {
    let deep = "1";
    for (let i = 0; i < 200; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const nested = parsed<unknown>(deep);
    const started = Date.now();
    expect(jsonWithinLimits(nested)).toBe(false);
    expect(() => sanitizeJson(nested)).toThrow("size or nesting limits");
    expect(Date.now() - started).toBeLessThan(250);
    expect(jsonWithinLimits({ blob: "x".repeat(200_000) })).toBe(false);
  });

  test("bounded MCP schema refuses oversized input", () => {
    const schema = boundedInput(z.object({ payload: z.unknown() }).strict());
    expect(schema.safeParse({ payload: "x".repeat(200_000) }).success).toBe(false);
    expect(schema.safeParse({ payload: "ok" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("error messages never contain the access token", () => {
    const redacted = redactSecrets(`failed for Bearer ${TOKEN} and accessToken=${TOKEN}`);
    expect(redacted).not.toContain(TOKEN);
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent refreshes share one request and never leak the token across callers", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ accessToken: "fresh", tokenType: "bearer" }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const results = await Promise.all([
      client.refreshSession("refresh-1", "cm", "secret"),
      client.refreshSession("refresh-1", "cm", "secret"),
      client.refreshSession("refresh-1", "cm", "secret"),
    ]);
    expect(calls).toBe(1);
    expect(results.map((entry) => entry.accessToken)).toEqual(["fresh", "fresh", "fresh"]);
  });

  test("hardened tool errors are redacted", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_session");
    if (!tool) {
      throw new Error("create_session tool missing");
    }
    const failing = hardenTool({
      ...tool,
      handler: async () => {
        throw new Error(`upstream rejected Bearer ${TOKEN}`);
      },
    });
    const result = await failing.handler({ clientId: "cm", clientSecret: "s", grantType: "client_credentials" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(TOKEN);
  });

  test("hardened tool catalogue keeps 100% endpoint parity", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch })).map((entry) => hardenTool(entry));
    expect(tools).toHaveLength(48);
    expect(new Set(tools.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(48);
    for (const tool of tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});
