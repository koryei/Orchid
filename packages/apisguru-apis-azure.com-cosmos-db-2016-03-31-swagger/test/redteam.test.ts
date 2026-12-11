/**
 * Hostile red-team regression suite (injection vectors).
 *
 * Every test injects an attack a naive SDK/MCP pair would accept and asserts
 * that the vector is refused or neutralised: SSRF origin override, path
 * traversal (raw, percent-encoded, double-encoded), prototype pollution,
 * CRLF/header injection, ReDoS or deep-nesting denial of service, and
 * credential leakage during an OAuth refresh race.
 *
 * Hostile values are built with `JSON.parse` or a `value as unknown as T`
 * cast so no TypeScript suppression directive is ever needed.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Json } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { SecurityError, cleanPayload } from "../src/security";
import { createTokenProvider, oauthFetch } from "../src/auth";

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };

interface Recorded {
  url: URL;
  headers: Headers;
  body: string | undefined;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function codeOf(thunk: () => unknown): string {
  try {
    thunk();
  } catch (error) {
    if (error instanceof SecurityError) {
      return error.code;
    }
    return error instanceof Error ? `plain:${error.message}` : "unknown";
  }
  return "accepted";
}

function deepPayload(depth: number): Json {
  let node: Json = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("a path parameter cannot rewrite the request origin", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", fetch });
    await client.getTable({ ...scope, tableName: "https://evil.test/steal" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.host).toBe("management.azure.com");
    expect(calls[0]?.url.pathname).not.toContain("//evil.test");
  });

  test("userinfo in a path parameter is neutralised", async () => {
    const { fetch, calls } = recorder();
    await new OrchidClient({ fetch }).getTable({ ...scope, tableName: "user:pass@evil.test" });
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.username).toBe("");
    expect(calls[0]?.url.password).toBe("");
  });

  test("a protocol-relative template cannot change the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/providers");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("non-HTTP schemes are refused before any fetch", () => {
    expect(codeOf(() => new OrchidClient({ baseUrl: "file:///etc" }).buildUrl("/passwd"))).toBe(
      "UNSUPPORTED_PROTOCOL"
    );
    expect(codeOf(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ops"))).toBe(
      "UNSUPPORTED_PROTOCOL"
    );
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["../../../../evil", "..%2f..%2fevil", "%2e%2e%2f%2e%2e%2fevil", "..%252f..%252fevil"];

  test("raw and encoded traversal cannot escape the ARM path prefix", async () => {
    for (const vector of vectors) {
      const { fetch, calls } = recorder();
      await new OrchidClient({ fetch }).getTable({ ...scope, tableName: vector });
      const path = calls[0]?.url.pathname ?? "";
      expect(path.startsWith("/subscriptions/subid/resourceGroups/rg1/")).toBe(true);
      expect(path).not.toContain("..");
      expect(path.toLowerCase()).not.toContain("%2e");
      expect(path.toLowerCase()).not.toContain("%2f");
    }
  });

  test("a parameter made only of traversal segments is refused", () => {
    const client = new OrchidClient();
    expect(codeOf(() => client.buildUrl("/x/{name}", { name: "../.." }))).toBe("PATH_TRAVERSAL");
    expect(codeOf(() => client.buildUrl("/x/{name}", { name: "%2e%2e%2f%2e%2e" }))).toBe("PATH_TRAVERSAL");
  });

  test("the MCP tool schema keeps a traversal payload inside the origin", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("database_accounts_get_table", { ...scope, tableName: "../../evil" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname.startsWith("/subscriptions/subid/")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ body key is dropped and pollutes nothing", async () => {
    const { fetch, calls } = recorder();
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"location":"West US"}') as Json;
    await new OrchidClient({ fetch }).createUpdateTable({ ...scope, tableName: "t1" }, hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["location"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });

  test("constructor.prototype payloads are dropped by the sanitiser", () => {
    const hostile = JSON.parse('{"constructor":{"prototype":{"polluted":true}},"safe":1}') as Record<
      string,
      unknown
    >;
    const cleaned = cleanPayload(hostile) as Record<string, unknown>;
    expect(cleaned.safe).toBe(1);
    expect(cleaned.constructor).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP tool rejects a polluted input object without calling fetch", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"subscriptionId":"subid","resourceGroupName":"rg1","accountName":"ddb1"}'
    ) as Record<string, unknown>;
    const result = await server.callTool("database_accounts_get", hostile);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a __proto__ query parameter name is refused", () => {
    const client = new OrchidClient();
    const hostile = JSON.parse('{"__proto__":"x"}') as Record<string, unknown>;
    expect(codeOf(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations", hostile))).toBe(
      "PROTOTYPE_POLLUTION"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a CRLF access token is refused at construction", () => {
    expect(codeOf(() => new OrchidClient({ accessToken: "abc\r\nX-Injected: 1" }))).toBe("HEADER_INJECTION");
  });

  test("a CRLF custom header never reaches the wire", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("an injected header name is rejected", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch, headers: { "X Bad\r\nName": "v" } });
    await expect(client.listOperations()).rejects.toBeInstanceOf(SecurityError);
  });

  test("a CRLF query value is refused", () => {
    const client = new OrchidClient();
    expect(
      codeOf(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations", { extra: "a\r\nB: c" }))
    ).toBe("CRLF_INJECTION");
  });

  test("a CRLF path parameter is percent-encoded, not injected", async () => {
    const { fetch, calls } = recorder();
    await new OrchidClient({ fetch }).getTable({ ...scope, tableName: "t1\r\nX-Injected: 1" });
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.url.pathname).toContain("%0D%0A");
  });

  test("a CRLF token from the provider never reaches the wire", async () => {
    const provider = createTokenProvider({ initialToken: "abc\r\nX-Injected: 1", refresh: async () => "abc" });
    let calls = 0;
    const authed = oauthFetch(provider, async () => {
      calls += 1;
      return new Response(null, { status: 204 });
    });
    await expect(authed("https://arm.test/ops")).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toBe(0);
  });
});

describe("redteam: credential leakage and refresh race", () => {
  const secret = "abcdefghij0123456789abcdefghij0123456789";

  test("a refresh failure never echoes the credential", async () => {
    const provider = createTokenProvider({
      refresh: async () => {
        throw new Error(`identity rejected ${secret}`);
      },
    });
    const error: unknown = await provider.getToken().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(SecurityError);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  test("an upstream error message never leaks the bearer token", async () => {
    const leaking: FetchLike = async () =>
      new Response(JSON.stringify({ error: `invalid token ${secret}` }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const client = new OrchidClient({ fetch: leaking, accessToken: secret, maxRetries: 0 });
    const error: unknown = await client.listOperations().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
  });

  test("a rejected refresh is shared by every concurrent caller", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        throw new Error("identity unavailable");
      },
    });
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => provider.getToken()));
    expect(attempts).toBe(1);
    expect(results.every((result) => result.status === "rejected")).toBe(true);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("catastrophic-backtracking filters are refused", () => {
    const client = new OrchidClient();
    for (const filter of ["(a+)+$", "(x*)*y", "(a*b+)+c"]) {
      expect(codeOf(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations", {}, filter))).toBe(
        "UNSAFE_FILTER"
      );
    }
  });

  test("an oversized filter is refused without hanging", () => {
    const client = new OrchidClient();
    const startedAt = Date.now();
    const filter = `name eq '${"a".repeat(4096)}'`;
    expect(codeOf(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations", {}, filter))).toBe(
      "UNSAFE_FILTER"
    );
    expect(Date.now() - startedAt).toBeLessThan(500);
  });

  test("a legitimate filter is still forwarded", async () => {
    const { fetch, calls } = recorder();
    await new OrchidClient({ fetch }).listAccountMetrics(scope, { filter: "(name.value eq 'Total Requests')" });
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("(name.value eq 'Total Requests')");
  });

  test("an oversized path parameter is refused", () => {
    const client = new OrchidClient();
    expect(codeOf(() => client.buildUrl("/x/{name}", { name: "a".repeat(5000) }))).toBe("OVERSIZED");
  });

  test("a deeply nested body is refused instead of overflowing the stack", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(
      client.createUpdateTable({ ...scope, tableName: "t1" }, deepPayload(64))
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("a deeply nested MCP body is refused by the tool handler", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("database_accounts_create_update_table", {
      ...scope,
      tableName: "t1",
      body: deepPayload(64),
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("an oversized body node count is refused", async () => {
    const { fetch } = recorder();
    const wide = { items: Array.from({ length: 4000 }, (_, i) => i) } as Json;
    await expect(
      new OrchidClient({ fetch }).createUpdateTable({ ...scope, tableName: "t1" }, wide)
    ).rejects.toBeInstanceOf(SecurityError);
  });
});
