import { describe, expect, test } from "bun:test";
import {
  MAX_BODY_DEPTH,
  OrchidClient,
  encodePathValue,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { createMcpServer, MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function expectThrow(fn: () => unknown, pattern: RegExp): Error {
  let caught: unknown = null;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught instanceof Error).toBe(true);
  const err = caught instanceof Error ? caught : new Error("missing");
  expect(err.message).toMatch(pattern);
  return err;
}

describe("SSRF and origin override", () => {
  test("metadata, loopback and private hosts are refused as base URLs", () => {
    const metadata = new OrchidClient({ baseUrl: "https://169.254.169.254/latest/meta-data" });
    expectThrow(() => metadata.buildUrl("/v1/{name}", { name: "x" }), /Blocked host/);
    const loopback = new OrchidClient({ baseUrl: "http://127.0.0.1:8080" });
    expectThrow(() => loopback.buildUrl("/v1/{name}", { name: "x" }), /Blocked host/);
    const privateNet = new OrchidClient({ baseUrl: "https://10.0.0.7" });
    expectThrow(() => privateNet.buildUrl("/v1/{name}", { name: "x" }), /Blocked host/);
    const localhost = new OrchidClient({ baseUrl: "http://localhost:9000" });
    expectThrow(() => localhost.buildUrl("/v1/{name}", { name: "x" }), /Blocked host/);
  });

  test("credentials embedded in a base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:secret@example.test" });
    expectThrow(() => client.buildUrl("/v1/{name}", { name: "x" }), /must not embed credentials/);
  });

  test("a path parameter cannot retarget the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://clouddeploy.googleapis.com" });
    const url = client.buildUrl("/v1/{name}", { name: "//evil.test/steal" });
    expect(url.origin).toBe("https://clouddeploy.googleapis.com");
    expect(url.hostname).toBe("clouddeploy.googleapis.com");
  });
});

describe("path traversal", () => {
  test("dot and encoded dot segments are rejected", () => {
    expectThrow(() => encodePathValue("projects/../../etc/passwd"), /Path traversal/);
    expectThrow(() => encodePathValue("projects/%2e%2e/admin"), /Path traversal/);
    expectThrow(() => encodePathValue("projects/%2E%2E%2Fadmin"), /Path traversal/);
    expectThrow(() => encodePathValue(".."), /Path traversal/);
  });

  test("encoded slashes and backslashes inside a segment are rejected", () => {
    expectThrow(() => encodePathValue("projects/p%2Flocations"), /Path traversal/);
    expectThrow(() => encodePathValue("projects\\..\\admin"), /Path traversal/);
  });

  test("legitimate hierarchical names still encode and keep their origin", () => {
    const client = new OrchidClient({ baseUrl: "https://clouddeploy.googleapis.com" });
    const url = client.buildUrl("/v1/{parent}/targets", { parent: "projects/p/locations/l" });
    expect(url.pathname).toBe("/v1/projects/p/locations/l/targets");
    expect(encodePathValue("projects/p/locations/l")).toBe("projects/p/locations/l");
  });
});

describe("prototype pollution", () => {
  test("unsafe keys are refused in a request body", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expectThrow(() => serializeBody(polluted), /Unsafe object key/);
    const nested = JSON.parse('{"body":{"a":{"constructor":{"prototype":{"x":1}}}}}') as Record<string, unknown>;
    expectThrow(() => serializeBody(nested), /Unsafe object key/);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("unsafe keys are refused in query parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://clouddeploy.googleapis.com" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expectThrow(() => client.buildUrl("/v1/{name}", { name: "x" }, query), /Unsafe query parameter/);
  });

  test("the MCP server refuses a polluted payload without touching Object.prototype", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const payload = JSON.parse('{"parent":"projects/p","__proto__":{"hijacked":true}}') as Record<string, unknown>;
    const result = await server.callTool("list_targets", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toMatch(/Invalid input/);
    expect(({} as Record<string, unknown>)["hijacked"]).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("CRLF sequences are rejected in header values", () => {
    expectThrow(() => sanitizeHeaderValue("value\r\nX-Injected: 1"), /CRLF/);
    expectThrow(() => sanitizeHeaderValue("value\nSet-Cookie: session=1"), /CRLF/);
  });

  test("malformed and hop-by-hop header names are rejected", () => {
    expectThrow(() => sanitizeHeaderName("X-Bad Header"), /Invalid header name/);
    expectThrow(() => sanitizeHeaderName("X-Evil\r\nHost"), /Invalid header name/);
    expectThrow(() => sanitizeHeaderName("Host"), /Forbidden header name/);
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("a CRLF-laden access token never reaches the wire", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Admin: true", maxRetries: 0 });
    const error = await client.getTarget("projects/p/locations/l/targets/t").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS and payload denial of service", () => {
  test("deeply nested bodies are refused before serialization", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_BODY_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    expectThrow(() => serializeBody(deep), /nesting too deep/);
  });

  test("oversized bodies are refused", () => {
    const big = { description: "x".repeat(1_100_000) };
    expectThrow(() => serializeBody(big), /too large/);
  });

  test("deeply nested MCP input is rejected quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_target");
    if (!tool) throw new Error("create_target tool missing");
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ parent: "projects/p", body: deep });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(parsed.success).toBe(false);
  });

  test("oversized MCP strings and page sizes are rejected", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_targets");
    if (!tool) throw new Error("list_targets tool missing");
    expect(tool.inputSchema.safeParse({ parent: "x".repeat(9000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/p", pageSize: 100000 }).success).toBe(false);
  });
});

describe("token leakage and OAuth refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const token = "ya29.super-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`token rejected: Bearer ${token}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("get_target", { name: "projects/p/locations/l/targets/t" });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes(token)).toBe(false);
    expect(text).toContain("[redacted]");
  });

  test("redactSecrets strips bearer tokens and access_token query values", () => {
    const redacted = redactSecrets("failed Bearer abc.def access_token=zzz", ["abc.def"]);
    expect(redacted.includes("abc.def")).toBe(false);
    expect(redacted.includes("zzz")).toBe(false);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch } = recordingFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getTarget("projects/p/targets/a"),
      client.getTarget("projects/p/targets/b"),
      client.getTarget("projects/p/targets/c"),
    ]);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    const { fetch } = recordingFetch();
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "token-ok";
      },
    });
    const first = await client.getTarget("projects/p/targets/a").catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    await expect(client.getTarget("projects/p/targets/a")).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("a 401 response invalidates the cached token and forces a refresh", async () => {
    let refreshes = 0;
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ error: { message: "expired" } }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getTarget("projects/p/targets/a").catch(() => undefined);
    await client.getTarget("projects/p/targets/a");
    expect(refreshes).toBe(2);
  });
});
