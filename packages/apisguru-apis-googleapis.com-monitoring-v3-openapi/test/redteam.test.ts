import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recordingFetch(response: () => Response = () => json({})): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let level = 0; level < depth; level += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

const SLO = "/v3/projects%2Fp1/services%2Fs1/serviceLevelObjectives%2Fo1";
const IPS = "/v3/uptimeCheckIps";

describe("SSRF and origin override", () => {
  test("absolute URL injected through a path parameter cannot escape the API origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.call("GET", `/v3/${encodeURIComponent("https://evil.example/steal")}`);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://monitoring.googleapis.com");
    expect(url.pathname.startsWith("/v3/")).toBe(true);
    expect(url.host).toBe("monitoring.googleapis.com");
  });

  test("userinfo and protocol overrides cannot smuggle a foreign host into a request", () => {
    const client = new OrchidClient();
    const built = client.buildUrl(IPS);
    expect(built.origin).toBe("https://monitoring.googleapis.com");
    expect(built.username).toBe("");
    expect(built.password).toBe("");
    const absolute = client.buildUrl("https://evil.example/v3/uptimeCheckIps");
    expect(absolute.origin).toBe("https://monitoring.googleapis.com");
    expect(absolute.host).toBe("monitoring.googleapis.com");
    expect(absolute.pathname.includes("evil.example")).toBe(true);
    const file = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => file.buildUrl(IPS)).toThrow("Unsupported protocol");
  });

  test("query/fragment smuggling inside the path is rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/uptimeCheckIps?alt=http://evil.example")).toThrow("query string or fragment");
    expect(() => client.buildUrl("/v3/uptimeCheckIps#@evil.example")).toThrow("query string or fragment");
  });
});

describe("path traversal", () => {
  test("raw, encoded and double-encoded traversal segments are rejected", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "/v3/../../admin",
      "/v3/%2e%2e/%2e%2e/admin",
      "/v3/%252e%252e/admin",
      "/v3/..%2fadmin",
      "/v3/%2e/admin",
      "/v3/..\\admin",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
  });

  test("traversal inside a path parameter is rejected before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.call("DELETE", `/v3/${encodeURIComponent("../../admin")}`)).rejects.toThrow("Path traversal");
    await expect(client.call("GET", `/v3/${encodeURIComponent("%2e%2e/%2e%2e/admin")}`)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("null bytes in the path are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/uptime\u0000CheckIps")).toThrow("Null byte");
    expect(() => client.buildUrl("/v3/")).not.toThrow();
  });
});

describe("prototype pollution", () => {
  test("__proto__/constructor keys are stripped from request bodies", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: "s1" }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"displayName":"svc","__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}');
    await client.call("POST", "/v3/projects%2Fp1/services", {}, hostile as Record<string, unknown>);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent).toEqual({ displayName: "svc" });
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
  });

  test("nested prototype keys are stripped recursively", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"a":{"__proto__":{"pwned":1},"keep":2}}');
    await client.call("POST", "/v3/projects%2Fp1/timeSeries", {}, hostile as Record<string, unknown>);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent).toEqual({ a: { keep: 2 } });
    expect(JSON.stringify(sent).includes("__proto__")).toBe(false);
  });

  test("MCP schema rejects prototype-polluting payload keys", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse('{"parent":"projects/p1","body":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("snoozes_create", hostile);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("unknown tool names cannot reach Object.prototype members", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
      const result = await server.callTool(name, {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Unknown tool");
    }
  });
});

describe("CRLF and header injection", () => {
  test("CRLF in custom headers is rejected before any request is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.call("GET", IPS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF and control characters in the access token are rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const withCrlf = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(withCrlf.call("GET", IPS)).rejects.toThrow("Invalid CRLF sequence");
    const withNul = new OrchidClient({ fetch, accessToken: "token\u0000suffix" });
    await expect(withNul.call("GET", IPS)).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a resource name is percent-encoded rather than forwarded raw", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("notification_channels_send_verification_code", {
      name: "projects/p1/notificationChannels/c1\r\nX-Injected: 1",
    });
    const forwarded = new URL(calls[0]?.url ?? "");
    expect(forwarded.pathname).toContain("%0D%0A");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("ReDoS and denial of service in Zod schemas", () => {
  test("deeply nested payloads are rejected without exhausting the stack", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("snoozes_create", { parent: "projects/p1", body: nested(4_000) });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("oversized filter and page token strings are rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bigFilter = await server.callTool("services_list", { parent: "projects/p1", filter: "a".repeat(20_000) });
    expect(bigFilter.isError).toBe(true);
    const bigToken = await server.callTool("services_list", { parent: "projects/p1", pageToken: "t".repeat(20_000) });
    expect(bigToken.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("oversized pageSize and over-long resource names are rejected", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("uptime_check_ips_list", { pageSize: 10 ** 9 })).isError).toBe(true);
    expect((await server.callTool("services_list", { parent: "p".repeat(1_100) })).isError).toBe(true);
  });

  test("validation of hostile input stays fast (no catastrophic backtracking)", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const payload = `${"../".repeat(5_000)}${"a".repeat(10_000)}!`;
    for (let round = 0; round < 20; round += 1) {
      await server.callTool("services_list", { parent: payload });
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("token leakage and OAuth refresh races", () => {
  test("access tokens are redacted from error messages", async () => {
    const secret = "ya29.super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connection refused while sending ${secret}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await client.call("GET", IPS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).not.toContain(secret);
    expect(String(error)).toContain("[REDACTED]");
  });

  test("API keys are redacted from surfaced HTTP errors", async () => {
    const apiKey = "AIzaSy-super-secret-api-key";
    const { fetch } = recordingFetch(() => json({ error: { code: 403, message: `bad key ${apiKey}` } }, 403));
    const client = new OrchidClient({ fetch, apiKey, maxRetries: 0 });
    const error = await client.call("GET", IPS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(apiKey);
  });

  test("concurrent 401s collapse onto a single refresh during a race", async () => {
    let tokens = 0;
    let expired = false;
    const fetchImpl: FetchLike = async () => {
      if (!expired) {
        expired = true;
        return json({ error: { code: 401 } }, 401);
      }
      return json({ services: [] });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessTokenProvider: async () => {
        tokens += 1;
        await Promise.resolve();
        return `token-${tokens}`;
      },
      maxRetries: 2,
    });
    await Promise.all([
      client.call("GET", "/v3/projects%2Fp1/services"),
      client.call("GET", "/v3/projects%2Fp2/services"),
      client.call("GET", "/v3/projects%2Fp3/services"),
    ]);
    expect(tokens).toBe(2);
    expect(client.pendingRefreshes).toBe(0);
  });

  test("a refresh that rejects is not cached and shared callers all fail closed", async () => {
    let calls = 0;
    const { fetch } = recordingFetch();
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        calls += 1;
        throw new Error("refresh denied");
      },
    });
    const results = await Promise.allSettled([
      client.call("GET", IPS),
      client.call("GET", IPS),
      client.call("GET", IPS),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(calls).toBe(1);
    expect(client.pendingRefreshes).toBe(0);
  });

  test("MCP error results never echo the bearer token", async () => {
    const secret = "secret-bearer-token-value";
    const fetchImpl: FetchLike = async () => json({ error: { code: 500, message: `boom ${secret}` } }, 500);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 }));
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });

  test("MCP error text is bounded and strips control characters", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`failure\u0000\u001b[31m${"x".repeat(10_000)}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("services_list", { parent: "projects/p1" });
    const text = result.content[0]?.text ?? "";
    expect(text.length).toBeLessThanOrEqual(2_000);
    expect(/[\u0000-\u001f]/.test(text)).toBe(false);
  });
});
