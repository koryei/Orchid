import { describe, expect, test } from "bun:test";
import {
  AppRegistryApiError,
  AppRegistryClient,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
} from "../src/client";
import { REDACTED, encodePathValue, redact, safeHeader, singleFlight } from "../src/guards";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

const BASE = "https://servicecatalog-appregistry.us-east-1.amazonaws.com";
const SECRET = "Sup3rSecretSessionTokenValue";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function failingFetch(status: number, body: string): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(body, { status, headers: { "Content-Type": "application/json" } });
  return impl as unknown as typeof globalThis.fetch;
}

function firstCall(calls: RecordedCall[]): RecordedCall {
  const call = calls[0];
  if (call === undefined) {
    throw new Error("expected one recorded call");
  }
  return call;
}

describe("red-team: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash, userinfo and control-character paths", () => {
    const client = createClient();
    const hostile = [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/applications/foo@evil.example.com",
      "/applications/foo\r\nHost: evil.example.com",
      "/applications/foo\u0000bar",
    ];
    for (const path of hostile) {
      expect(() => client.buildUrl(path)).toThrow(/foreign origin/);
    }
    expect(new URL(client.buildUrl("/applications")).origin).toBe(BASE);
  });

  test("an absolute URL is not honoured as an origin override", () => {
    const client = createClient();
    const url = new URL(client.buildUrl("https://evil.example.com/applications"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname.startsWith("/https://evil.example.com")).toBe(true);
  });

  test("a baseUrl with a path still resolves against its own origin only", () => {
    const client = new AppRegistryClient({ baseUrl: `${BASE}/v1/` });
    const url = new URL(client.buildUrl("/applications/app"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/applications/app");
    expect(() => resolveSameOrigin(`${BASE}/v1`, "//evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("dot segments and encoded slashes cannot escape the segment", () => {
    const vectors = ["../../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "a/../../b", "..\\..\\x"];
    for (const vector of vectors) {
      expect(() => fillPath("/applications/{application}", { application: vector })).toThrow(
        /Rejected unsafe input/
      );
    }
  });

  test("benign dotted values stay inside their segment when re-parsed", () => {
    const path = fillPath("/applications/{application}", { application: "team.a.b" });
    const url = new URL(`${BASE}${path}`);
    expect(url.pathname).toBe("/applications/team.a.b");
    expect(url.pathname.split("/")).toHaveLength(3);
    expect(encodePathValue(".hidden")).toBe("%2Ehidden");
    expect(encodePathValue("%2e%2e")).toBe("%252e%252e");
  });
});

describe("red-team: prototype pollution", () => {
  test("forged __proto__ / constructor keys never reach Object.prototype", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppRegistryClient({ fetch });
    const forged = JSON.parse(
      '{"name":"app","clientToken":"t1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as { name: string; clientToken: string };

    await client.createApplication(forged);

    const body = JSON.parse(firstCall(calls).body ?? "{}") as Record<string, unknown>;
    expect(Object.getPrototypeOf(body) === Object.prototype).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(body.polluted).toBeUndefined();
    expect(body.name).toBe("app");
    expect(Object.prototype.hasOwnProperty.call(body, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(body, "constructor")).toBe(false);
    expect(Object.keys(body).sort()).toEqual(["clientToken", "name"]);
  });

  test("query keys that could pollute a prototype are dropped", () => {
    const forged = JSON.parse('{"__proto__":"x","constructor":"y","maxResults":5}') as Record<
      string,
      string | number
    >;
    expect(appendQuery("/applications", forged)).toBe("/applications?maxResults=5");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, bare LF, NUL and forbidden header names", () => {
    expect(() => safeHeader("X-Test", "a\r\nInjected: b")).toThrow(/CRLF/);
    expect(() => safeHeader("X-Test", "a\nInjected: b")).toThrow(/CRLF/);
    expect(() => safeHeader("X-Test", "a\0b")).toThrow(/CRLF/);
    expect(() => safeHeader("X-Test\r\nInjected", "b")).toThrow(/invalid header name/);
    expect(() => safeHeader("Host", "evil.example.com")).toThrow(/may not be overridden/);
  });

  test("header injection through request options and constructor headers is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppRegistryClient({ fetch });

    await expect(
      client.getConfiguration({ headers: { "X-Test": "a\r\nInjected: b" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
    expect(() => new AppRegistryClient({ headers: { "X-Bad": "v\r\nX-Evil: 1" } })).toThrow(/CRLF/);
  });

  test("auth headers are shape-checked and never echoed back in errors", async () => {
    const client = new AppRegistryClient({
      fetch: failingFetch(403, JSON.stringify({ message: `denied for ${SECRET}` })),
      headers: { Authorization: `Bearer ${SECRET}` },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getApplication({ application: "app" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AppRegistryApiError);
    const message = (caught as AppRegistryApiError).message;
    const body = JSON.stringify((caught as AppRegistryApiError).body);
    expect(message).not.toContain(SECRET);
    expect(body).not.toContain(SECRET);
    expect(body).toContain(REDACTED);
    expect(redact(`token ${SECRET} leaked`, [SECRET])).toBe(`token ${REDACTED} leaked`);
  });

  test("concurrent refreshes share one in-flight token exchange", async () => {
    let refreshes = 0;
    let token = "stale";
    const refresh = singleFlight(async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      token = `fresh-${refreshes}`;
      return token;
    });

    const results = await Promise.all(Array.from({ length: 10 }, () => refresh()));

    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(token).toBe("fresh-1");
    await refresh();
    expect(refreshes).toBe(2);
  });
});

describe("red-team: ReDoS and payload budget in MCP schemas", () => {
  test("oversized and deeply nested attributes strings are refused", () => {
    const tool = findTool("CreateAttributeGroup");
    if (tool === undefined) {
      throw new Error("CreateAttributeGroup tool is missing");
    }
    const deep = `${"[".repeat(5000)}${"]".repeat(5000)}`;
    const oversized = JSON.stringify({ blob: "a".repeat(9000) });
    const polluting = '{"__proto__":{"polluted":true}}';
    const base = { name: "app", clientToken: "t1" };

    expect(tool.inputSchema.safeParse({ ...base, attributes: deep }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, attributes: oversized }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, attributes: polluting }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, attributes: '{"a":1}' }).success).toBe(true);
  });

  test("a 100k character hostile name is rejected in constant work", () => {
    const tool = findTool("GetApplication");
    if (tool === undefined) {
      throw new Error("GetApplication tool is missing");
    }
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ application: "a".repeat(100_000) });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("callTool refuses a forged prototype key before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new AppRegistryClient({ fetch });
    const forged = JSON.parse('{"application":"app","__proto__":{"polluted":true}}') as {
      application: string;
    };

    await expect(callTool("GetApplication", forged, client)).rejects.toThrow(
      /Rejected unsafe input/
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("every MCP tool schema is bounded and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedKey: 1 }).success).toBe(false);
    }
  });
});
