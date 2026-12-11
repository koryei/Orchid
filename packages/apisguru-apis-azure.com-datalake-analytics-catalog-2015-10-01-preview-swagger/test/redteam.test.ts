import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CatalogClient,
  type CatalogSecretParameters,
  type FetchLike,
  type ListParams,
  type TokenProvider,
} from "../src/client";
import { prepareInput } from "../src/guard";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ACCOUNT = "adlacct";
const TOKEN = "super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects javascript/file protocols and credential-bearing base URLs", () => {
    expect(() => new CatalogClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new CatalogClient({ baseUrl: "javascript:alert(1)" })).toThrow("Unsupported protocol");
    expect(() => new CatalogClient({ baseUrl: "https://user:pw@evil.test" })).toThrow(
      "Base URL must not contain credentials"
    );
    expect(() => new CatalogClient({ baseUrl: "https://evil.test/?next=//other" })).toThrow(
      "Base URL must not contain a query or fragment"
    );
  });

  test("account name cannot smuggle a host, port or path into the origin", () => {
    for (const bad of ["evil.test", "a/b", "a@b", "a:b", "a b", ""]) {
      expect(() => new CatalogClient({ accountName: bad })).toThrow("Invalid account name");
    }
    const client = new CatalogClient({ accountName: ACCOUNT });
    expect(client.buildUrl("/catalog/usql/databases").origin).toBe(
      `https://${ACCOUNT}.azuredatalakeanalytics.net`
    );
  });

  test("protocol-relative paths and backslashes never escape the pinned origin", () => {
    const client = new CatalogClient({ accountName: ACCOUNT });
    expect(() => client.buildUrl("//evil.test/catalog")).toThrow("Invalid request path");
    expect(() => client.buildUrl("\\\\evil.test\\catalog")).toThrow("Invalid request path");
    expect(client.buildUrl("/catalog/usql/databases").host).toBe(`${ACCOUNT}.azuredatalakeanalytics.net`);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded separators and encoded dots are refused", () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    expect(() => client.getDatabase("..")).toThrow("Path traversal segment rejected");
    expect(() => client.getDatabase(".")).toThrow("Path traversal segment rejected");
    expect(() => client.getDatabase("a/../../secrets")).toThrow("Encoded path separator rejected");
    expect(() => client.getDatabase("%2e%2e")).toThrow("Encoded path separator rejected");
    expect(() => client.getDatabase("a%2fb")).toThrow("Encoded path separator rejected");
    expect(() => client.getDatabase("a\\b")).toThrow("Encoded path separator rejected");
    expect(() => client.getDatabase("a\nb")).toThrow("Invalid control character in path parameter");
    expect(() => client.getDatabase("")).toThrow("Missing path parameter: databaseName");
  });

  test("a legitimate name with spaces and dots is encoded, not interpreted", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    await client.getDatabase("my db.v1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/catalog/usql/databases/my%20db.v1");
  });
});

describe("redteam: prototype pollution", () => {
  test("list params carrying __proto__ or constructor are rejected", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    const polluted = JSON.parse('{"filter":"x","__proto__":{"polluted":true}}') as ListParams;
    expect(() => client.listDatabases(polluted)).toThrow("Unsafe object key rejected: __proto__");
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as ListParams;
    expect(() => client.listDatabases(ctor)).toThrow("Unsafe object key rejected: constructor");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("secret bodies with prototype payloads are rejected before any request", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    const body = JSON.parse('{"password":"pw","__proto__":{"admin":true}}') as CatalogSecretParameters;
    expect(() => client.createSecret("db1", "s1", body)).toThrow("Unsafe object key rejected: __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("MCP tool input is neutralised before the Zod schema runs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const result = await server.callTool(
      "catalog_get_database",
      JSON.parse('{"databaseName":"db1","__proto__":{"polluted":true}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(result.content[0]?.text.includes(TOKEN)).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("tokens and custom headers containing CRLF are refused", () => {
    expect(() => new CatalogClient({ accountName: ACCOUNT, token: "abc\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new CatalogClient({ accountName: ACCOUNT, headers: { "X-Test": "a\nb" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new CatalogClient({ accountName: ACCOUNT, headers: { "X-Test": "a\u0000b" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("header names are validated and authority headers are forbidden", () => {
    expect(() => new CatalogClient({ accountName: ACCOUNT, headers: { "Bad Name": "v" } })).toThrow(
      "Invalid header name"
    );
    expect(() => new CatalogClient({ accountName: ACCOUNT, headers: { "X-Evil\r\n": "v" } })).toThrow(
      "Invalid header name"
    );
    expect(() => new CatalogClient({ accountName: ACCOUNT, headers: { Host: "evil.test" } })).toThrow(
      "Forbidden header: host"
    );
  });

  test("query parameters with control characters never reach the URL", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    expect(() => client.listDatabases({ filter: "a\r\nHost: evil.test" })).toThrow(
      "Invalid control character in query parameter: $filter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("MCP input rejects oversized strings, deep nesting and huge node counts", () => {
    expect(prepareInput(`{"databaseName":"${"a".repeat(5000)}"}`).ok).toBe(false);

    let deep = '{"databaseName":"db1"}';
    for (let i = 0; i < 60; i += 1) {
      deep = `{"n":${deep}}`;
    }
    const deepResult = prepareInput(deep);
    expect(deepResult.ok).toBe(false);
    expect(deepResult.error).toContain("nesting depth");

    const wide = JSON.stringify(Object.fromEntries(Array.from({ length: 2000 }, (_v, i) => [`k${i}`, i])));
    const wideResult = prepareInput(wide);
    expect(wideResult.ok).toBe(false);
    expect(wideResult.error).toContain("node count");

    expect(prepareInput("{not json").error).toBe("Input is not valid JSON");
  });

  test("oversized input is rejected quickly instead of being regexed", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const started = Date.now();
    const longName = await server.callTool("catalog_get_database", { databaseName: "a".repeat(300) });
    expect(longName.isError).toBe(true);
    const huge = await server.callTool("catalog_get_database", { databaseName: "a".repeat(200_000) });
    expect(huge.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${TOKEN}` }, 401));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, token: TOKEN, maxRetries: 0 });
    const error = await client.listDatabases().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(TOKEN)).toBe(false);
      expect(error.message).toBe("HTTP 401 for GET /catalog/usql/databases");
    }
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider: TokenProvider = async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: provider });
    await Promise.all([
      client.listDatabases(),
      client.listSchemas("db1"),
      client.listTables("db1", "dbo"),
      client.listViews("db1", "dbo"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toBe(true);
  });

  test("a hostile token provider cannot inject headers", async () => {
    const provider: TokenProvider = async () => "abc\r\nX-Evil: 1";
    const { fetch } = mockFetch(() => json({}));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: provider });
    await expect(client.listDatabases()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});
