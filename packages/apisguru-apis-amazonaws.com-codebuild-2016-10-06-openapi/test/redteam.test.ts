import { describe, expect, test } from "bun:test";
import {
  CodeBuildApiError,
  CodeBuildClient,
  createClient,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/url";
import { callTool, findTool, MAX_TOOL_STRING } from "../src/mcp";
import { assertBoundedValue, createTokenRefresher, UnsafeInputError } from "@factory/core";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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
    headers: { "Content-Type": "application/json" },
  });
}

function deepValue(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and absolute paths are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/http://evil.example.com")).not.toThrow();
  });

  test("a region cannot smuggle a foreign host into the default base URL", () => {
    expect(() => new CodeBuildClient({ region: "evil.example.com" })).toThrow(/Unsafe region/);
    expect(() => new CodeBuildClient({ region: "us-east-1/../.." })).toThrow(/Unsafe region/);
    expect(() => new CodeBuildClient({ region: "us east 1" })).toThrow(/Unsafe region/);
  });

  test("base URLs with a non-HTTP scheme or embedded credentials are refused", () => {
    expect(() => new CodeBuildClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      /Unsupported base URL protocol/
    );
    expect(() => new CodeBuildClient({ baseUrl: "javascript:alert(1)" })).toThrow(
      /Unsupported base URL protocol/
    );
    expect(
      () => new CodeBuildClient({ baseUrl: "https://user:pass@codebuild.us-east-1.amazonaws.com" })
    ).toThrow(/must not embed credentials/);
  });
});

describe("redteam: path traversal", () => {
  test("literal, encoded and double-encoded dot segments are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("/a/../b")).toThrow(/traversal-bearing path/);
    expect(() => client.buildUrl("/a/%2e%2e/b")).toThrow(/traversal-bearing path/);
    expect(() => client.buildUrl("/a/%252e%252e/b")).toThrow(/traversal-bearing path/);
    expect(() => client.buildUrl("/a/%2E%2E%2Fb")).toThrow(/traversal-bearing path/);
  });

  test("operation ids cannot carry separators, traversal or control characters", () => {
    expect(() => targetPath("../../ListProjects")).toThrow(/Unsafe operation id/);
    expect(() => targetPath("List%2FProjects")).toThrow(/Unsafe operation id/);
    expect(() => targetPath("ListProjects\r\nX-Evil: 1")).toThrow(/Unsafe operation id/);
    expect(() => targetPath("")).toThrow(/Unsafe operation id/);
  });

  test("call() refuses a hostile operation id before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });
    await expect(client.call("%2e%2e%2fadmin")).rejects.toThrow(/Unsafe operation id/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("assertBoundedValue rejects __proto__, constructor and prototype keys", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => assertBoundedValue(payload)).toThrow(UnsafeInputError);
    expect(() => assertBoundedValue(JSON.parse('{"a":{"constructor":{"x":1}}}'))).toThrow(
      /Forbidden object key/
    );
    expect(() => assertBoundedValue(JSON.parse('{"prototype":{"x":1}}'))).toThrow(
      /Forbidden object key/
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP handlers refuse a polluted payload before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });
    const payload = JSON.parse('{"ids":["a"],"__proto__":{"polluted":true}}') as JsonObject;
    await expect(callTool("BatchGetBuilds", payload, client)).rejects.toThrow(
      /Forbidden object key/
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query building ignores inherited keys", () => {
    const params = JSON.parse('{"__proto__":{"injected":"1"}}') as Record<string, string>;
    expect(appendQuery("/listBuilds", params)).toBe("/listBuilds");
    expect(appendQuery("/listBuilds", { nextToken: "t1" })).toBe("/listBuilds?nextToken=t1");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("default headers carrying CR, LF or NUL are refused", () => {
    expect(() => new CodeBuildClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow(
      /Unsafe header value/
    );
    expect(() => new CodeBuildClient({ headers: { "X-Test": "a\nX-Evil: 1" } })).toThrow(
      /Unsafe header value/
    );
    expect(() => new CodeBuildClient({ headers: { "X-Test": "a\0b" } })).toThrow(
      /Unsafe header value/
    );
  });

  test("per-request headers and header names are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });
    await expect(
      client.listProjects({}, { headers: { Authorization: "Bearer t\r\nX-Evil: 1" } })
    ).rejects.toThrow(/Unsafe header value/);
    await expect(
      client.listProjects({}, { headers: { "Bad Header": "value" } })
    ).rejects.toThrow(/Unsafe header name/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested input is refused iteratively instead of blowing the stack", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });
    const deep = deepValue(5_000) as unknown as JsonObject;
    await expect(callTool("BatchGetBuilds", deep, client)).rejects.toThrow(/nesting depth/);
    expect(calls).toHaveLength(0);
  });

  test("oversized strings and runaway node counts are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeBuildClient({ fetch });
    const huge = { ids: ["x".repeat(MAX_TOOL_STRING + 1)] } as unknown as JsonObject;
    await expect(callTool("BatchGetBuilds", huge, client)).rejects.toThrow(/maximum length/);
    const many = { ids: new Array(6_000).fill("a") } as unknown as JsonObject;
    await expect(callTool("BatchGetBuilds", many, client)).rejects.toThrow(/node count/);
    expect(calls).toHaveLength(0);
  });

  test("a pathological project name is rejected without catastrophic backtracking", () => {
    const tool = findTool("DeleteProject");
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ name: `${"a-".repeat(100_000)}!` });
    const elapsed = Date.now() - started;
    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("an echoed bearer token never reaches the error message or body", async () => {
    const token = "supersecrettoken1234567890";
    const { fetch } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: `bad token ${token}` }, 400)
    );
    const client = new CodeBuildClient({ fetch });

    let caught: unknown;
    try {
      await client.listProjects({}, { headers: { Authorization: `Bearer ${token}` } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeBuildApiError);
    const apiError = caught as CodeBuildApiError;
    expect(apiError.message).not.toContain(token);
    expect(JSON.stringify(apiError.body)).not.toContain(token);
    expect(JSON.stringify(apiError.body)).toContain("[REDACTED]");
  });

  test("AWS access key ids and credential keys are redacted from error bodies", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "denied for AKIAIOSFODNN7EXAMPLE", sessionToken: "abc123secret" }, 403)
    );
    const client = new CodeBuildClient({ fetch });
    let caught: unknown;
    try {
      await client.batchGetBuilds({ ids: ["nope"] });
    } catch (err) {
      caught = err;
    }
    const body = JSON.stringify((caught as CodeBuildApiError).body);
    expect(body).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(body).not.toContain("abc123secret");
  });

  test("error bodies cannot reintroduce a polluted prototype key", async () => {
    const { fetch } = mockFetch(() =>
      json(JSON.parse('{"__proto__":{"admin":true},"message":"nope"}'), 400)
    );
    const client = new CodeBuildClient({ fetch });
    let caught: unknown;
    try {
      await client.listProjects();
    } catch (err) {
      caught = err;
    }
    const body = (caught as CodeBuildApiError).body as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(body, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("concurrent token refreshes are coalesced into a single attempt", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-one";
    });

    const results = await Promise.all([refresher.get(), refresher.get(), refresher.get()]);

    expect(calls).toBe(1);
    expect(refresher.refreshCount()).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(await refresher.get()).toBe("token-one");

    refresher.invalidate();
    await refresher.get();
    expect(calls).toBe(2);
  });

  test("a failed refresh never leaks the provider message or token", async () => {
    const refresher = createTokenRefresher(async () => {
      throw new Error("provider said: secret-refresh-token-xyz");
    });
    let message = "";
    try {
      await refresher.get();
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toBe("Token refresh failed");
    expect(message).not.toContain("secret-refresh-token-xyz");
  });
});
