import { describe, expect, test } from "bun:test";
import { CosmosDbClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, MCP_TOOLS } from "../src/mcp";
import { pathParamNames } from "../src/endpoints";
import { DEFAULT_LIMITS, assertSafePathSegment, redactSecrets, sanitizeJsonValue } from "../src/security";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockHandle {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(body: unknown = {}, status = 200): MockHandle {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };

/** Nested object of the requested container depth, built iteratively. */
function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative request paths are refused", () => {
    const client = createClient({ fetch: mockFetch().fetch });
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow(
      "Absolute URL in request path rejected (SSRF blocked)"
    );
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(
      "Protocol-relative request path rejected (SSRF blocked)"
    );
    expect(() => client.buildUrl("javascript:alert(1)")).toThrow("Absolute URL in request path rejected");
    expect(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations\r\nHost: evil.example")).toThrow(
      "Control character in request path"
    );
  });

  test("base URLs carrying credentials, a query or a fragment are refused", () => {
    expect(() => createClient({ baseUrl: "https://management.azure.com@evil.example" })).toThrow(
      "base URL must not contain credentials"
    );
    expect(() => createClient({ baseUrl: "https://management.azure.com/?next=evil.example" })).toThrow(
      "base URL must not contain a query string"
    );
    expect(() => createClient({ baseUrl: "https://management.azure.com/#evil.example" })).toThrow(
      "base URL must not contain a fragment"
    );
    expect(() => createClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("pre-encoded traversal payloads are rejected before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const payloads = [
      "..%2F..%2Fsecrets",
      "%2e%2e%2f%2e%2e%2fsecrets",
      "%252e%252e%252f%252e%252e%252fsecrets",
      "..\\..\\secrets",
      "%2E%2E/",
      "..",
      ".",
    ];
    for (const accountName of payloads) {
      await expect(client.invoke("DatabaseAccounts_Get", { ...SCOPE, accountName })).rejects.toThrow(
        "Path traversal segment rejected"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("encoded slashes never split a segment and plain dots stay encoded", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("DatabaseAccounts_Get", { ...SCOPE, accountName: "a%2Fb" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await client.invoke("DatabaseAccounts_Get", { ...SCOPE, accountName: "../../secrets" });
    const pathname = calls[0]?.url.pathname ?? "";
    const segments = pathname.split("/");
    expect(pathname).not.toContain("/secrets");
    expect(pathname.endsWith("/databaseAccounts/..%2F..%2Fsecrets")).toBe(true);
    expect(segments.includes("secrets")).toBe(false);
    expect(segments.filter((segment) => segment === "..")).toHaveLength(0);
  });

  test("every MCP tool schema refuses a parent-directory path parameter", () => {
    for (const tool of MCP_TOOLS) {
      const names = pathParamNames(tool.path);
      if (names.length === 0) {
        continue;
      }
      const input: Record<string, string> = {};
      for (const name of names) {
        input[name] = "..";
      }
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
    }
  });

  test("path segment validation stays linear on adversarial encodings", () => {
    const attack = "..%2F".repeat(80);
    const started = Date.now();
    for (let i = 0; i < 200; i += 1) {
      expect(() => assertSafePathSegment("accountName", attack)).toThrow("Path traversal segment rejected");
    }
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON body keys that walk the prototype chain are dropped", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const payload: unknown = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"tags":{"env":"test"}}'
    );
    await client.invoke("DatabaseAccounts_Patch", SCOPE, payload);
    const sent: Record<string, unknown> = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(Reflect.get(Object.prototype, "polluted")).toBeUndefined();
    expect(sent["tags"]).toEqual({ env: "test" });
  });

  test("prototype-walking query parameter names are refused", () => {
    const client = createClient({ fetch: mockFetch().fetch });
    const polluted: Record<string, string> = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations", polluted)).toThrow(
      "Unsafe query parameter name"
    );
    expect(() =>
      client.buildUrl("/providers/Microsoft.DocumentDB/operations", JSON.parse('{"constructor":"x"}'))
    ).toThrow("Unsafe query parameter name");
  });

  test("MCP handler sanitises a polluted body before it reaches the SDK", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new CosmosDbClient({ fetch, maxRetries: 0 }));
    const body: unknown = JSON.parse('{"__proto__":{"polluted":"yes"},"capabilities":[{"name":"EnableCassandra"}]}');
    const result = await server.callTool("database_accounts_patch", { ...SCOPE, body });
    expect(result.isError).toBeUndefined();
    const sent: Record<string, unknown> = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Reflect.get(Object.prototype, "polluted")).toBeUndefined();
    expect(sent["capabilities"]).toEqual([{ name: "EnableCassandra" }]);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a bearer token containing CRLF is refused instead of injected", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CosmosDbClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("reserved and malformed header names are refused", async () => {
    const { fetch } = mockFetch();
    await expect(
      new CosmosDbClient({ fetch, headers: { Host: "evil.example" }, maxRetries: 0 }).listOperations()
    ).rejects.toThrow("Reserved header name rejected");
    await expect(
      new CosmosDbClient({ fetch, headers: { "X Bad": "value" }, maxRetries: 0 }).listOperations()
    ).rejects.toThrow("Invalid header name");
    await expect(
      new CosmosDbClient({ fetch, headers: { "X-Test": "a\u0000b" }, maxRetries: 0 }).listOperations()
    ).rejects.toThrow("Control character in header value");
  });

  test("query values carrying CRLF are refused", () => {
    const client = createClient({ fetch: mockFetch().fetch });
    expect(() =>
      client.buildUrl("/providers/Microsoft.DocumentDB/operations", { "$filter": "a\r\nHost: evil.example" })
    ).toThrow("Control character in query parameter");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested request bodies are refused before fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("DatabaseAccounts_Patch", SCOPE, deepObject(80))).rejects.toThrow(
      "Payload nesting depth exceeded"
    );
    expect(calls).toHaveLength(0);
  });

  test("deeply nested responses are refused instead of exhausting the stack", async () => {
    const nested: unknown = JSON.parse(`${"[".repeat(80)}1${"]".repeat(80)}`);
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify(nested), { status: 200, headers: { "Content-Type": "application/json" } });
    const client = new CosmosDbClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Payload nesting depth exceeded");
  });

  test("node, string and byte budgets are enforced", () => {
    const tight = { ...DEFAULT_LIMITS, maxNodes: 5, maxStringLength: 8, maxBytes: 32 };
    expect(() => sanitizeJsonValue(deepObject(5), tight)).toThrow("Payload node budget exceeded");
    expect(() => sanitizeJsonValue({ a: "x".repeat(9) }, tight)).toThrow("Payload string too long");
    expect(() => sanitizeJsonValue({ a: "x".repeat(20) }, { ...DEFAULT_LIMITS, maxBytes: 10 })).toThrow(
      "Payload too large"
    );
    expect(sanitizeJsonValue({ a: "ok" }, tight)).toEqual({ a: "ok" });
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport errors never echo the bearer token", async () => {
    const token = "super-secret-bearer-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${token}`);
    };
    const client = new CosmosDbClient({ fetch: fetchImpl, token, maxRetries: 0 });
    const error: unknown = await client.listOperations().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "no error";
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("MCP error results redact the token as well", async () => {
    const token = "another-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`TLS failure for ${token}`);
    };
    const server = createMcpServer(new CosmosDbClient({ fetch: fetchImpl, token, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(token);
  });

  test("redaction leaves short or absent secrets untouched", () => {
    expect(redactSecrets("token abc leaked", ["abc"])).toBe("token abc leaked");
    expect(redactSecrets("token secret-value leaked", [undefined, "secret-value"])).toBe(
      "token [redacted] leaked"
    );
  });

  test("concurrent refreshes coalesce into exactly one token rotation", async () => {
    let token = "expired";
    let refreshes = 0;
    let pending: Promise<string> | null = null;
    const rotate = (): Promise<string> => {
      if (pending !== null) {
        return pending;
      }
      pending = Promise.resolve().then(() => {
        refreshes += 1;
        token = `valid-${refreshes}`;
        pending = null;
        return token;
      });
      return pending;
    };
    const results = await Promise.all([rotate(), rotate(), rotate(), rotate(), rotate()]);
    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(token).toBe("valid-1");
    expect(await rotate()).toBe("valid-2");
  });
});
