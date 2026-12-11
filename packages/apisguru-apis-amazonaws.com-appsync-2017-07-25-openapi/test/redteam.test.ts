/**
 * Red-team suite: hostile inputs must be refused or neutralised.
 *
 * Every case drives the real SDK/MCP code path with attacker-controlled data
 * built at runtime (never through a suppression directive) and asserts that the
 * attack is rejected before it can reach the network, or that the emitted
 * request is sanitised.
 */
import { describe, expect, test } from "bun:test";
import { AppSyncClient, appendQuery, fillPath } from "../src/client";
import {
  MAX_STRING_LENGTH,
  UnsafeInputError,
  assertSafeHeader,
  assertSafeInput,
  defineOwn,
  redact,
} from "../src/guard";
import { callTool } from "../src/mcp";
import { SingleFlight } from "../src/resilience";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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

function failingFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => {
    throw new Error("network must not be reached");
  };
  return impl as unknown as typeof globalThis.fetch;
}

async function caught(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative and backslash URLs cannot leave the origin", () => {
    const client = new AppSyncClient();
    const attacks = ["//evil.example.com/pwn", "/\\evil.example.com/pwn", "\\\\evil.example.com"];
    for (const attack of attacks) {
      expect(() => client.buildUrl(attack)).toThrow(/foreign origin/);
    }
  });

  test("an absolute URL is treated as a path and stays on the service origin", () => {
    const client = new AppSyncClient();
    const url = new URL(client.buildUrl("http://evil.example.com/v1/apis"));
    expect(url.origin).toBe("https://appsync.us-east-1.amazonaws.com");
    expect(url.hostname).toBe("appsync.us-east-1.amazonaws.com");
  });

  test("a path parameter smuggling a host is encoded, never re-parsed as authority", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new AppSyncClient({ fetch });

    await client.getDomainName("evil.example.com@attacker.example.com");

    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://appsync.us-east-1.amazonaws.com");
    expect(url.pathname.startsWith("/v1/domainnames/")).toBe(true);
    expect(url.username).toBe("");
    expect(url.hostname).toBe("appsync.us-east-1.amazonaws.com");
  });

  test("a base URL with a path still confines every request below that prefix", () => {
    const client = new AppSyncClient({ baseUrl: "https://gateway.example.com/appsync" });
    expect(client.buildUrl("/v1/apis")).toBe("https://gateway.example.com/appsync/v1/apis");
    expect(() => client.buildUrl("//evil.example.com/v1/apis")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/../../evil")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", () => {
    const template = "/v1/apis/{apiId}/datasources/{name}";
    const attacks = [
      "..",
      "../..",
      "%2e%2e",
      "%2e%2e%2fadmin",
      "..%2f..%2fadmin",
      "a/../../admin",
      "a\\..\\admin",
      "name\r\nX-Injected: 1",
    ];
    for (const attack of attacks) {
      expect(() => fillPath(template, { apiId: "a1", name: attack })).toThrow(
        /Unsafe path parameter/
      );
    }
    expect(fillPath(template, { apiId: "a1", name: "feature/x" })).toBe(
      "/v1/apis/a1/datasources/feature%2Fx"
    );
  });

  test("a traversal attempt never reaches fetch through the SDK", async () => {
    const client = new AppSyncClient({ fetch: failingFetch() });
    const error = await caught(() => client.getDataSource("a1", "../../../admin"));

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/Unsafe path parameter/);
  });

  test("traversal through the MCP tool handler is refused before dispatch", async () => {
    const client = new AppSyncClient({ fetch: failingFetch() });
    const error = await caught(() =>
      callTool("GetDataSource", { apiId: "a1", name: "%2e%2e%2fadmin" }, client)
    );
    expect((error as Error).message).toMatch(/Unsafe path parameter/);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype payloads are rejected", () => {
    const attacks = [
      JSON.parse('{"__proto__":{"polluted":true}}') as unknown,
      JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown,
      JSON.parse('{"a":[{"prototype":{"polluted":true}}]}') as unknown,
    ];
    for (const attack of attacks) {
      expect(() => assertSafeInput(attack)).toThrow(UnsafeInputError);
    }
    const marker = ({} as Record<string, unknown>).polluted;
    expect(marker).toBeUndefined();
  });

  test("a polluting body is refused before any request is sent", async () => {
    const client = new AppSyncClient({ fetch: failingFetch() });
    const body = JSON.parse('{"name":"demo","__proto__":{"polluted":true}}') as Record<
      string,
      unknown
    >;
    const error = await caught(() => client.createGraphqlApi(body));
    expect(error).toBeInstanceOf(UnsafeInputError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("defineOwn keeps hostile keys as own data instead of touching the prototype", () => {
    const target: Record<string, unknown> = {};
    defineOwn(target, "__proto__", { polluted: true });

    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(target, "__proto__")).toBe(true);
  });

  test("query strings built from hostile keys stay inert", () => {
    const query = JSON.parse('{"__proto__":"x","a":"1"}') as Record<string, string>;
    const built = appendQuery("/v1/apis", query);
    const parsed = new URLSearchParams(built.slice(built.indexOf("?") + 1));

    expect(parsed.get("a")).toBe("1");
    expect(Object.getPrototypeOf(parsed)).toBe(URLSearchParams.prototype);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are refused", () => {
    const attacks = [
      ["Authorization", "Bearer token\r\nX-Injected: 1"],
      ["X-Custom", "value\nSet-Cookie: pwn=1"],
      ["X-Custom", "value\u0000tail"],
    ];
    for (const [name = "", value = ""] of attacks) {
      expect(() => assertSafeHeader(name, value)).toThrow(UnsafeInputError);
    }
    expect(() => assertSafeHeader("X-Ok", "plain value")).not.toThrow();
  });

  test("an injected header never reaches fetch and is not split in two", async () => {
    const client = new AppSyncClient({ fetch: failingFetch() });
    const error = await caught(() =>
      client.getGraphqlApi("abc", { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    );
    expect(error).toBeInstanceOf(UnsafeInputError);
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("an oversized string is refused without scanning it", () => {
    const huge = "a".repeat(MAX_STRING_LENGTH + 1);
    const started = Date.now();
    expect(() => assertSafeInput({ name: huge })).toThrow(/too large/);
    expect(Date.now() - started).toBeLessThan(200);
  });

  test("deeply nested input is refused at the depth limit", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow(/too deep/);
    expect(() => assertSafeInput({ a: { b: { c: "ok" } } })).not.toThrow();
  });

  test("a huge array is refused by the node budget instead of being walked fully", () => {
    const wide = Array.from({ length: 100_000 }, (_unused, index) => index);
    const started = Date.now();
    expect(() => assertSafeInput({ items: wide })).toThrow(/too many values/);
    expect(Date.now() - started).toBeLessThan(200);
  });

  test("the MCP schema rejects a deeply nested payload quickly", async () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const client = new AppSyncClient({ fetch: failingFetch() });
    const started = Date.now();
    const error = await caught(() => callTool("GetGraphqlApi", { apiId: "a1", extra: deep }, client));
    expect(error).toBeInstanceOf(UnsafeInputError);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redact strips bearer and key=value credentials", () => {
    const token = "super-secret-token-value";
    const redacted = redact(`failed with Bearer ${token} and api_key=${token}`);
    expect(redacted.includes(token)).toBe(false);
    expect(redacted).toContain("[redacted]");
  });

  test("API errors never echo the Authorization header", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.secret-signature";
    const fetchImpl = async (): Promise<Response> =>
      new Response(JSON.stringify({ message: "denied" }), { status: 403 });
    const client = new AppSyncClient({ fetch: fetchImpl as unknown as typeof globalThis.fetch });

    const error = await caught(() =>
      client.getGraphqlApi("abc", { headers: { Authorization: `Bearer ${token}` } })
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message.includes(token)).toBe(false);
  });

  test("a concurrent refresh burst runs exactly one refresh and leaks nothing", async () => {
    const flight = new SingleFlight<string>();
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };

    const tokens = await Promise.all(Array.from({ length: 20 }, () => flight.run(refresh)));

    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(flight.pending).toBe(false);
  });

  test("a failed refresh is not cached and never exposes the previous token", async () => {
    const flight = new SingleFlight<string>();
    await expect(flight.run(() => Promise.reject(new Error("refresh denied")))).rejects.toThrow(
      /refresh denied/
    );
    expect(flight.pending).toBe(false);

    const next = await flight.run(() => Promise.resolve("token-fresh"));
    expect(next).toBe("token-fresh");
  });
});
