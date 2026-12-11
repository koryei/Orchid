import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertSafeInput } from "../src/guards";
import { DATABASE, DATABASE_LIST, DATABASE_NAME, PRINCIPAL_ID } from "./fixtures";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function createServer(handler: (call: Recorded, index: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const record: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(record);
    return handler(record, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const DATABASE_TEMPLATE = "/catalog/usql/databases/{databaseName}";
const SCHEMA_TEMPLATE = `${DATABASE_TEMPLATE}/schemas/{schemaName}`;

describe("redteam: SSRF and origin pinning", () => {
  test("host-override path params never change the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    for (const hostile of ["@evil.test", "evil.test:8080", "azure.local#@evil.test", "master%40evil.test"]) {
      const url = client.buildUrl(DATABASE_TEMPLATE, { databaseName: hostile });
      expect(url.origin).toBe("https://azure.local");
      expect(url.host).toBe("azure.local");
    }
  });

  test("absolute, protocol-relative and scheme-bearing path params are rejected", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "https://evil.test/steal",
      "//evil.test/steal",
      "http://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
    ]) {
      expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("base URLs with embedded credentials or non-http schemes are rejected", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@azure.local" }).buildUrl(DATABASE_TEMPLATE, {
        databaseName: DATABASE_NAME,
      })
    ).toThrow("must not embed credentials");
    for (const baseUrl of ["file:///etc/passwd", "javascript:alert(1)", "data:text/html,x", "ftp://azure.local"]) {
      expect(() => new OrchidClient({ baseUrl }).buildUrl(DATABASE_TEMPLATE)).toThrow("Unsupported protocol");
    }
  });

  test("a base URL path prefix cannot be escaped by a path parameter", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local/api/v1" });
    const url = client.buildUrl(SCHEMA_TEMPLATE, { databaseName: DATABASE_NAME, schemaName: "dbo" });
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/api/v1/catalog/usql/databases/master/schemas/dbo");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are blocked", () => {
    const client = new OrchidClient();
    const payloads = [
      "../secrets",
      "..%2fsecrets",
      "%2e%2e/secrets",
      "%2e%2e%2fsecrets",
      "%2E%2E%5Csecrets",
      "..\\secrets",
      "%252e%252e%252fsecrets",
      "a/../../b",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("control characters and oversized path parameters are blocked", () => {
    const client = new OrchidClient();
    for (const payload of ["master\u0000", "master\n", "master\r\n", "master\t"]) {
      expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: "" })).toThrow(
      "Path parameter length out of bounds"
    );
    expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: "a".repeat(600) })).toThrow(
      "Path parameter length out of bounds"
    );
  });

  test("MCP schemas reject traversal and separators before any request is sent", async () => {
    const server = createServer(() => json(DATABASE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    for (const databaseName of ["../etc", "a/b", "a\\b", "%2e%2e", ".."]) {
      const result = await mcp.callTool("catalog_get_database", { databaseName });
      expect(result.isError).toBe(true);
    }
    expect(server.calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("prototype keys in JSON bodies are rejected before dispatch", async () => {
    const server = createServer(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    const polluted = JSON.parse(
      '{"password":"p","__proto__":{"polluted":"yes"}}'
    ) as DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters;
    await expect(client.catalogCreateSecret(DATABASE_NAME, "s1", polluted)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("prototype keys nested in bodies and in query maps are rejected", async () => {
    const server = createServer(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    const nested = JSON.parse(
      '{"aceType":"User","principalId":"34adfa4f-cedf-4dc0-ba29-b6d1a69ab345","permission":"Use","meta":{"constructor":{"prototype":{"admin":true}}}}'
    ) as Parameters<typeof client.catalogGrantAcl>[0];
    await expect(client.catalogGrantAcl(nested)).rejects.toThrow("Prototype pollution key rejected");
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl(DATABASE_TEMPLATE, { databaseName: DATABASE_NAME }, query)).toThrow(
      "Prototype pollution key rejected in query"
    );
    expect(server.calls).toHaveLength(0);
  });

  test("MCP payloads with __proto__ or constructor keys are rejected without polluting Object.prototype", async () => {
    const server = createServer(() => new Response(null, { status: 200 }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const protoPayload = JSON.parse(`{"databaseName":"${DATABASE_NAME}","__proto__":{"admin":true}}`) as unknown;
    const ctorPayload = JSON.parse('{"aceType":"User","principalId":"34adfa4f-cedf-4dc0-ba29-b6d1a69ab345","permission":"Use","constructor":{"prototype":{"admin":true}}}') as unknown;
    expect((await mcp.callTool("catalog_get_database", protoPayload)).isError).toBe(true);
    expect((await mcp.callTool("catalog_grant_acl", ctorPayload)).isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call({}, "admin")).toBe(false);
    expect(server.calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in configured header values and names is rejected", async () => {
    const server = createServer(() => json(DATABASE));
    const valueClient = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      headers: { "x-trace": "abc\r\nInjected: yes" },
    });
    await expect(valueClient.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const nameClient = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      headers: { "x-trace\r\nInjected": "yes" },
    });
    await expect(nameClient.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("Invalid header name");
    expect(server.calls).toHaveLength(0);
  });

  test("CRLF and control characters in the bearer token are rejected", async () => {
    const server = createServer(() => json(DATABASE));
    for (const accessToken of ["abc\r\nX-Injected: 1", "abc\nX-Injected: 1", "abc\u0000def"]) {
      const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0, accessToken });
      await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("header value");
    }
    expect(server.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested MCP payloads are rejected before Zod parsing", async () => {
    const server = createServer(() => json(DATABASE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    let deep: Record<string, unknown> = { databaseName: DATABASE_NAME };
    for (let level = 0; level < 40; level += 1) {
      deep = { databaseName: DATABASE_NAME, apiVersion: deep };
    }
    const result = await mcp.callTool("catalog_get_database", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting exceeds");
    expect(server.calls).toHaveLength(0);
  });

  test("oversized strings, node floods and cyclic payloads are bounded", async () => {
    const server = createServer(() => json(DATABASE_LIST));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const hugeString = await mcp.callTool("catalog_list_databases", { filter: "a".repeat(200_000) });
    expect(hugeString.isError).toBe(true);
    const flood: Record<string, unknown> = {};
    for (let index = 0; index < 5_000; index += 1) {
      flood[`k${index}`] = index;
    }
    const floodResult = await mcp.callTool("catalog_list_databases", flood);
    expect(floodResult.isError).toBe(true);
    const cyclic: Record<string, unknown> = { databaseName: DATABASE_NAME };
    cyclic["self"] = cyclic;
    const started = Date.now();
    const cyclicResult = await mcp.callTool("catalog_get_database", cyclic);
    expect(cyclicResult.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.calls).toHaveLength(0);
  });

  test("adversarial name strings validate in linear time", async () => {
    const server = createServer(() => json(DATABASE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const started = Date.now();
    for (const hostile of ["a".repeat(4_000) + "!", "a ".repeat(2_000) + "/", "a.-_ ".repeat(900)]) {
      const result = await mcp.callTool("catalog_get_database", { databaseName: hostile });
      expect(result.isError).toBe(true);
    }
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.calls).toHaveLength(0);
  });

  test("the shared input guard is deterministic and rejects pollution keys", () => {
    expect(() => assertSafeInput({ databaseName: DATABASE_NAME })).not.toThrow();
    expect(() => assertSafeInput(JSON.parse('{"__proto__":{"x":1}}'))).toThrow("Prototype pollution");
    expect(() => assertSafeInput("a".repeat(10_000))).toThrow("exceeds");
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("transport errors never echo the bearer token", async () => {
    const token = "s3cr3t-bearer-value";
    const fetchImpl: FetchLike = () => {
      throw new Error(`upstream rejected Bearer ${token} and token=${token}`);
    };
    const client = createClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("MCP error results never echo the bearer token", async () => {
    const token = "mcp-secret-token";
    const fetchImpl: FetchLike = () => {
      throw new Error(`refresh failed for Bearer ${token}`);
    };
    const mcp = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 }));
    const result = await mcp.callTool("catalog_get_database", { databaseName: DATABASE_NAME });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("concurrent requests share one refresh and never leak a stale token", async () => {
    const server = createServer(() => json(DATABASE));
    let refreshes = 0;
    const client = createClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 25 }, () => client.catalogGetDatabase(DATABASE_NAME))
    );
    expect(results).toHaveLength(25);
    expect(refreshes).toBe(1);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh rejects every waiter, releases the lock and recovers", async () => {
    const server = createServer(() => json(DATABASE));
    let attempts = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-recovered";
      },
    });
    const failures = await Promise.all(
      Array.from({ length: 8 }, () => client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err))
    );
    expect(attempts).toBe(1);
    for (const failure of failures) {
      expect(failure instanceof Error).toBe(true);
    }
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(attempts).toBe(2);
    expect(server.calls.at(-1)?.headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("a rotated token replaces the previous one on the next request", async () => {
    const server = createServer(() => json(DATABASE));
    let generation = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: () => {
        generation += 1;
        return `token-${generation}`;
      },
    });
    await client.catalogGetDatabase(DATABASE_NAME);
    await client.catalogGetDatabase(DATABASE_NAME);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    const aclServer = createServer(() => json(DATABASE));
    const aclClient = new OrchidClient({ fetch: aclServer.fetch, accessToken: `static-${PRINCIPAL_ID}` });
    await aclClient.catalogGetDatabase(DATABASE_NAME);
    expect(aclServer.calls[0]?.headers.get("Authorization")).toBe(`Bearer static-${PRINCIPAL_ID}`);
  });
});
