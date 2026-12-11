import { describe, expect, test } from "bun:test";
import { BatchClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  SecurityError,
  TokenVault,
  assertSafeBody,
  assertSafeKey,
  ownField,
  parseBaseUrl,
  redactSecret,
  safeHeaderValue,
  safePathParam,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("redteam: SSRF and origin override", () => {
  test("credentialed base URL cannot override the request origin", () => {
    expect(() => new BatchClient({ baseUrl: "https://batch.core.windows.net@evil.test" })).toThrow(
      SecurityError
    );
    expect(() => new BatchClient({ baseUrl: "https://batch.core.windows.net@evil.test" })).toThrow(
      "Credentials in base URL are not allowed"
    );
  });

  test("base URL with an injected query or fragment is refused", () => {
    expect(() => parseBaseUrl("https://batch.core.windows.net/?next=http://evil.test")).toThrow(
      "Query or fragment in base URL is not allowed"
    );
    expect(() => parseBaseUrl("https://batch.core.windows.net/#@evil.test")).toThrow(SecurityError);
  });

  test("non-http schemes are refused before any fetch happens", () => {
    expect(() => parseBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol: file:");
    expect(() => parseBaseUrl("javascript:alert(1)")).toThrow(SecurityError);
  });

  test("an absolute URL smuggled through a path parameter stays same-origin", () => {
    const client = new BatchClient();
    const url = client.buildUrl("/pools/{poolId}", { poolId: "https://evil.test/steal" });
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname).toBe("/pools/https%3A%2F%2Fevil.test%2Fsteal");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are refused", () => {
    expect(() => safePathParam("poolId", "../../etc/passwd")).toThrow("Path traversal");
    expect(() => safePathParam("poolId", "..%2f..%2fetc")).toThrow("Encoded traversal");
    expect(() => safePathParam("poolId", "%2e%2e%2fadmin")).toThrow("Encoded traversal");
    expect(() => safePathParam("poolId", "a\\..\\b")).toThrow("Backslash");
    expect(() => safePathParam("poolId", "a\u0000b")).toThrow("Control character");
  });

  test("buildUrl refuses a traversal attempt instead of resolving it", () => {
    const client = new BatchClient();
    expect(() => client.buildUrl("/jobs/{jobId}/tasks/{taskId}", { jobId: "..", taskId: "x" })).toThrow(
      SecurityError
    );
    expect(() =>
      client.buildUrl("/jobs/{jobId}/tasks/{taskId}/files/{fileName}", {
        jobId: "j",
        taskId: "t",
        fileName: "../../../../windows/win.ini",
      })
    ).toThrow("Path traversal");
  });

  test("legitimate nested file names are still encoded and accepted", () => {
    const client = new BatchClient();
    const url = client.buildUrl("/jobs/{jobId}/tasks/{taskId}/files/{fileName}", {
      jobId: "job1",
      taskId: "task1",
      fileName: "wd/output.txt",
    });
    expect(url.pathname).toBe("/jobs/job1/tasks/task1/files/wd%2Foutput.txt");
    expect(url.origin).toBe("https://batch.core.windows.net");
  });

  test("the MCP path schema rejects traversal before the handler runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    const result = await server.callTool("pool_get", { poolId: "..%2f..%2fadmin" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__, constructor and prototype keys are refused", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Forbidden property name");
    expect(() => assertSafeKey("constructor")).toThrow("Forbidden property name");
    expect(() => assertSafeKey("prototype")).toThrow("Forbidden property name");
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as unknown;
    expect(() => assertSafeBody(polluted)).toThrow(SecurityError);
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(() => assertSafeBody(nested)).toThrow(SecurityError);
  });

  test("Object.prototype is not polluted after a refused body", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.poolAdd(payload as never)).rejects.toThrow(SecurityError);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("ownField never reads through a polluted prototype", () => {
    const base = JSON.parse('{"__proto__":{"inherited":"leak"}}') as Record<string, unknown>;
    expect(ownField(base, "inherited")).toBeUndefined();
    expect(ownField(base, "toString")).toBeUndefined();
    expect(ownField({ message: "ok" }, "message")).toBe("ok");
  });

  test("query names that could pollute a prototype are refused", () => {
    const client = new BatchClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/pools", undefined, query)).toThrow("Forbidden property name");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF are refused", () => {
    expect(() => safeHeaderValue("etag\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeaderValue("etag\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
  });

  test("constructor headers are validated up front", () => {
    expect(() => new BatchClient({ headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new BatchClient({ headers: { "X-Trace": "x".repeat(5000) } })).toThrow(
      "Header value too long"
    );
  });

  test("per-request headers and query values are refused when they inject", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    await expect(client.jobGet("job1", { ifMatch: "e\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => client.buildUrl("/jobs", undefined, { "$filter": "a\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("the MCP header schema refuses CRLF before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    const result = await server.callTool("job_get", { jobId: "j", ifMatch: "x\r\nX-Evil: 1" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload bombs", () => {
  test("deep nesting is refused without blowing the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeBody(deep)).toThrow("nesting exceeds");
  });

  test("cyclic bodies are refused instead of looping forever", () => {
    const cyclic: Record<string, unknown> = { id: "x" };
    cyclic["self"] = cyclic;
    expect(() => assertSafeBody(cyclic)).toThrow("cycle");
  });

  test("oversized bodies are refused in linear time", () => {
    const bomb = { items: new Array(20_000).fill("x") };
    const started = Date.now();
    expect(() => assertSafeBody(bomb)).toThrow("too many values");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a long adversarial path parameter is refused quickly", () => {
    const started = Date.now();
    expect(() => safePathParam("fileName", "a/".repeat(5000))).toThrow("too long");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("the MCP tool input guard refuses a deeply nested object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 32; i += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("job_add", { body: deep });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: credential leakage and OAuth refresh race", () => {
  const SECRET = "super-secret-token";

  test("TokenVault never serializes its secret", () => {
    const vault = new TokenVault(SECRET);
    expect(vault.get()).toBe(SECRET);
    expect(String(vault)).toBe("[REDACTED]");
    expect(`${vault}`).toBe("[REDACTED]");
    expect(JSON.stringify({ vault })).toBe('{"vault":"[REDACTED]"}');
  });

  test("error messages returned by the service never echo the token", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "AuthFailed", message: `token ${SECRET} is expired` }, 401)
    );
    const client = new BatchClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.jobGet("job1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("network failures that embed the token are redacted", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`connect failed for ${SECRET}`));
    const client = new BatchClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.jobGet("job1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
    }
  });

  test("concurrent refreshes cannot interleave into a leaked or stale header", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      const headers = new Headers(init?.headers);
      seen.push(headers.get("Authorization") ?? "");
      await new Promise((resolve) => setTimeout(resolve, 1));
      return json({ path: new URL(input instanceof Request ? input.url : String(input)).pathname });
    };
    const client = new BatchClient({ fetch: fetchImpl, accessToken: "token-a" });
    await Promise.all([client.jobGet("a"), client.jobGet("b"), client.jobGet("c")]);
    expect(seen).toHaveLength(3);
    expect(new Set(seen)).toEqual(new Set(["Bearer token-a"]));
    const refreshed = new TokenVault("token-a").set("token-b");
    expect(refreshed.get()).toBe("token-b");
    expect(String(refreshed)).toBe("[REDACTED]");
  });

  test("redactSecret removes every occurrence and tolerates no secret", () => {
    expect(redactSecret(`a ${SECRET} b ${SECRET}`, SECRET)).toBe("a [REDACTED] b [REDACTED]");
    expect(redactSecret("plain", undefined)).toBe("plain");
    expect(redactSecret("plain", "")).toBe("plain");
  });
});

describe("redteam: parity survives hardening", () => {
  test("every endpoint still builds a same-origin URL with benign parameters", () => {
    const client = new BatchClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^{}]+)\}/g)) {
        params[match[1] as string] = "safe-value";
      }
      const url = client.buildUrl(endpoint.path, params);
      expect(url.origin).toBe("https://batch.core.windows.net");
      expect(url.searchParams.get("api-version")).toBe("2016-07-01.3.1");
    }
  });

  test("createClient refuses a hostile base URL", () => {
    expect(() => createClient({ baseUrl: "https://evil.test@batch.core.windows.net" })).toThrow(
      SecurityError
    );
  });
});
