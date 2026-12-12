import { describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  SDK_ROUTES,
  SecurityError,
  createClient,
  inspectInput,
  redactSecrets,
  safeClone,
  schemaFor,
  type FetchLike,
} from "../src/index";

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
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Parse hostile JSON text without an `any` escape hatch. */
function hostile(text: string): unknown {
  return JSON.parse(text);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value as unknown as Record<string, unknown>;
}

describe("redteam: SSRF / origin override", () => {
  test("absolute URL path cannot retarget the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.victorops.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("/api-public/v1/team")).not.toThrow();
  });

  test("credentials embedded in the base URL are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.victorops.com" })).toThrow(SecurityError);
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" })).toThrow();
  });

  test("path parameter carrying an internal URL is refused before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.getTeam("http://169.254.169.254/latest/meta-data")).rejects.toThrow(SecurityError);
    await expect(client.getTeam("//evil.test/steal")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const attacks = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2f%2e%2e%2fadmin", "a/../../b"];
    for (const attack of attacks) {
      await expect(client.getTeam(attack)).rejects.toThrow(SecurityError);
    }
    expect(calls).toHaveLength(0);
  });

  test("legitimate path parameters still reach the pinned origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getTeam("ops/primary");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.victorops.com");
    expect(url.pathname).toBe("/api-public/v1/team/ops%2Fprimary");
  });

  test("raw traversal in a request path is rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/api-public/v1/../../etc/passwd")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("CRLF and NUL in path parameters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getTeam("ops\r\nX-Injected: 1")).rejects.toThrow(SecurityError);
    await expect(client.getTeam("ops\u0000")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is refused and Object.prototype stays clean", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = asRecord(hostile('{"__proto__":{"polluted":true}}'));
    await expect(client.createIncident(body)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
    expect(asRecord({}).polluted).toBeUndefined();
  });

  test("constructor.prototype in query keys is refused", () => {
    const client = new OrchidClient();
    const query = asRecord(hostile('{"constructor":{"prototype":{"polluted":1}}}'));
    expect(() => client.buildUrl("/api-reporting/v2/incidents", query as Record<string, string>)).toThrow(
      SecurityError
    );
  });

  test("safeClone drops dangerous keys instead of copying them", () => {
    const source = hostile('{"keep":1,"__proto__":{"polluted":true},"nested":{"constructor":{"x":1}}}');
    const clone = asRecord(safeClone(source));
    expect(clone).toEqual({ keep: 1, nested: {} });
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype);
    expect(asRecord({}).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("auth and custom headers reject CRLF", () => {
    expect(() => new OrchidClient({ apiKey: "k\r\nX-Evil: 1" }).authHeaders()).toThrow(SecurityError);
    expect(() => new OrchidClient({ headers: { "X-Bad": "a\nb" } }).authHeaders()).toThrow(SecurityError);
    expect(() => new OrchidClient().authHeaders({ "X-Custom": "v\u0000" })).toThrow(SecurityError);
  });

  test("invalid header names and auth overrides are refused", () => {
    expect(() => new OrchidClient({ headers: { "Bad Name": "v" } }).authHeaders()).toThrow(SecurityError);
    const ok = new OrchidClient();
    expect(() => ok.authHeaders({ Authorization: "Bearer stolen" })).toThrow(SecurityError);
    expect(() => ok.authHeaders({ "X-VO-Api-Key": "stolen" })).toThrow(SecurityError);
  });

  test("injected header never reaches the transport", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("GET", "/api-public/v1/team", { headers: { "X-Test": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized and deep payloads", () => {
  test("deeply nested input is refused without exhausting the stack", () => {
    const depth = 200_000;
    const deep: unknown = JSON.parse("[".repeat(depth) + "]".repeat(depth));
    expect(inspectInput(deep)).not.toBeNull();
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_incident");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse({ body: { deep } });
    expect(result?.success).toBe(false);
  });

  test("oversized strings, arrays and node counts are refused", () => {
    expect(inspectInput({ s: "a".repeat(9_000) })).not.toBeNull();
    expect(inspectInput({ a: new Array(2_000).fill(1) })).not.toBeNull();
    const wide: Record<string, number> = {};
    for (let i = 0; i < 6_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(inspectInput(wide)).not.toBeNull();
    expect(inspectInput({ ok: "small" })).toBeNull();
  });

  test("prototype keys in MCP input are refused by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_incident");
    const parsed = tool?.inputSchema.safeParse(hostile('{"body":{"__proto__":{"x":1}}}'));
    expect(parsed?.success).toBe(false);
  });

  test("every MCP schema accepts its own minimal valid input and rejects extras", () => {
    for (const route of SDK_ROUTES) {
      const schema = schemaFor(route);
      const minimal: Record<string, unknown> = {};
      for (const name of route.pathParams) {
        minimal[name] = name === "step" || name === "rule" ? 1 : "value";
      }
      if (route.hasBody) {
        minimal.body = { ok: true };
      }
      expect(schema.safeParse(minimal).success).toBe(true);
      expect(schema.safeParse({ ...minimal, extra: 1 }).success).toBe(false);
    }
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("API key never appears in a server error message", async () => {
    const secret = "super-secret-api-key";
    const { fetch } = mockFetch(() => json({ message: `bad key ${secret}` }, 401));
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.listTeams().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("HTTP 401");
  });

  test("network errors carrying the key are scrubbed", async () => {
    const secret = "network-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed with ${secret}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.listUsers().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  test("redactSecrets removes every supplied secret", () => {
    expect(redactSecrets("a key-1234 b id-5678", ["key-1234", "id-5678"])).toBe("a [redacted] b [redacted]");
    expect(redactSecrets("X-VO-Api-Key: abcdef", [])).toBe("X-VO-Api-Key: [redacted]");
  });

  test("concurrent OAuth refresh calls share one in-flight token request", async () => {
    let minted = 0;
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        minted += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${minted}`;
      },
    });
    await Promise.all(Array.from({ length: 25 }, () => client.listTeams()));
    expect(minted).toBe(1);
    expect(calls).toHaveLength(25);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json([]));
    const client = createClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(client.listTeams()).rejects.toBeInstanceOf(Error);
    await expect(client.listTeams()).resolves.toEqual([]);
    expect(attempts).toBe(2);
  });
});

describe("redteam: manifest integrity", () => {
  test("every route is exposed exactly once in both manifests", () => {
    expect(SDK_ENDPOINTS).toHaveLength(72);
    expect(MCP_TOOLS).toHaveLength(72);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(72);
  });
});
