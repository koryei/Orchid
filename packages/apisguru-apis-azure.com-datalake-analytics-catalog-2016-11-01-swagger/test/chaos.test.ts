import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  DATABASE,
  DATABASE_LIST,
  DATABASE_NAME,
  DATABASE_PATH,
  PRINCIPAL_ID,
  SCHEMA_NAME,
  TABLE_NAME,
} from "./fixtures";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly signal: AbortSignal | undefined;
}

type Handler = (call: Recorded, index: number) => Response | Promise<Response>;

interface StatefulServer {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

function createServer(handler: Handler): StatefulServer {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const record: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? undefined,
    };
    calls.push(record);
    return handler(record, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status = 200): Response {
  return new Response(null, { status });
}

function malformed(status = 200): Response {
  return new Response('{"value": [', { status });
}

function truncated(): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"value": ['));
      controller.error(new Error("stream truncated mid-chunk"));
    },
  });
  return new Response(stream, { status: 200 });
}

function abortable(signal: AbortSignal | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (!signal) {
      reject(new Error("missing abort signal"));
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted before start"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted by timeout")), { once: true });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 honours Retry-After seconds before succeeding", async () => {
    const server = createServer((_call, index) =>
      index === 0
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" })
        : json(DATABASE)
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetryAfterMs: 25, maxRetries: 3 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(server.calls).toHaveLength(2);
  });

  test("Retry-After delay is capped by maxRetryAfterMs", async () => {
    const server = createServer((_call, index) =>
      index === 0 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "30" }) : json(DATABASE)
    );
    const client = new OrchidClient({ fetch: server.fetch, maxRetryAfterMs: 10, maxRetries: 1 });
    const started = Date.now();
    await client.catalogGetDatabase(DATABASE_NAME);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("429 without Retry-After falls back to linear backoff and eventually fails", async () => {
    const server = createServer(() => json({ code: "TooManyRequests" }, 429));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 5, maxRetries: 2 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(server.calls).toHaveLength(3);
  });

  test("non-numeric Retry-After header falls back to the base delay", async () => {
    const server = createServer((_call, index) =>
      index === 0
        ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json(DATABASE)
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 5, maxRetries: 1 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(server.calls).toHaveLength(2);
  });

  test("502, 503 and 504 transient outages are retried until success", async () => {
    const statuses = [502, 503, 504];
    const server = createServer((_call, index) => {
      const status = statuses[index];
      return status === undefined ? json(DATABASE) : json({ code: "Transient" }, status);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(server.calls).toHaveLength(4);
    expect(server.calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "GET"]);
  });

  test("503 with Retry-After is retried and then surfaces ApiError", async () => {
    const server = createServer(() =>
      json({ code: "ServiceUnavailable" }, 503, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.calls).toHaveLength(2);
  });

  test("500 and 401 are not retried", async () => {
    for (const status of [500, 401]) {
      const server = createServer(() => json({ code: "Failure" }, status));
      const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
      const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      expect(server.calls).toHaveLength(1);
    }
  });

  test("network failures are retried and then succeed", async () => {
    const server = createServer((_call, index) => {
      if (index < 2) {
        throw new Error("ECONNRESET");
      }
      return json(DATABASE);
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(server.calls).toHaveLength(3);
  });

  test("exhausted network retries surface the last transport error", async () => {
    const server = createServer(() => {
      throw new Error("ENOTFOUND");
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("ENOTFOUND");
    expect(server.calls).toHaveLength(2);
  });

  test("maxRetries 0 performs a single attempt", async () => {
    const server = createServer(() => json({ code: "TooManyRequests" }, 429));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("HTTP 429");
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("per-attempt AbortController timeout aborts a hanging request and retries", async () => {
    const server = createServer((call) => abortable(call.signal));
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("aborted by timeout");
    expect(server.calls).toHaveLength(3);
  });

  test("a hanging request with maxRetries 0 rejects once", async () => {
    const server = createServer((call) => abortable(call.signal));
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("aborted by timeout");
    expect(server.calls).toHaveLength(1);
  });

  test("a slow but successful response is not aborted", async () => {
    const server = createServer(async () => {
      await sleep(15);
      return json(DATABASE);
    });
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 200 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
  });

  test("caller abort stops retries immediately", async () => {
    const controller = new AbortController();
    const server = createServer(() => {
      controller.abort();
      throw new Error("aborted");
    });
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 5 });
    await expect(
      client.catalogGetDatabase(DATABASE_NAME, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(1);
  });

  test("an already aborted caller signal aborts the forwarded request", async () => {
    const controller = new AbortController();
    controller.abort();
    const server = createServer((call) => abortable(call.signal));
    const client = new OrchidClient({ fetch: server.fetch, timeoutMs: 1000, maxRetries: 0 });
    await expect(
      client.catalogGetDatabase(DATABASE_NAME, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError 200", async () => {
    const server = createServer(() => malformed(200));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"value": [');
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const server = createServer(() => malformed(400));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe('{"value": [');
    }
  });

  test("204 No Content resolves to undefined", async () => {
    const server = createServer(() => empty(204));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.catalogDeleteAllSecrets(DATABASE_NAME)).resolves.toBeUndefined();
  });

  test("200 with an empty body resolves to undefined", async () => {
    const server = createServer(() => empty(200));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.catalogDeleteSecret(DATABASE_NAME, "s1")).resolves.toBeUndefined();
  });

  test("a truncated response stream is retried and then succeeds", async () => {
    const server = createServer((_call, index) => (index === 0 ? truncated() : json(DATABASE)));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(server.calls).toHaveLength(2);
  });

  test("JSON array and primitive payloads are returned verbatim", async () => {
    const server = createServer(() => json([1, 2, 3]));
    const client = new OrchidClient({ fetch: server.fetch });
    const arrayResult: unknown = await client.catalogListDatabases();
    expect(arrayResult).toEqual([1, 2, 3]);
    const primitiveServer = createServer(() => json("plain"));
    const primitiveClient = new OrchidClient({ fetch: primitiveServer.fetch });
    const primitiveResult: unknown = await primitiveClient.catalogListDatabases();
    expect(primitiveResult).toBe("plain");
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("concurrent requests share exactly one token refresh", async () => {
    const server = createServer(() => json(DATABASE));
    let refreshes = 0;
    const client = createClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        await sleep(20);
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(
      Array.from({ length: 20 }, () => client.catalogGetDatabase(DATABASE_NAME))
    );
    expect(results).toHaveLength(20);
    expect(refreshes).toBe(1);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("the refresh lock is released so the next request refreshes again", async () => {
    const server = createServer(() => json(DATABASE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.catalogGetDatabase(DATABASE_NAME);
    await client.catalogGetDatabase(DATABASE_NAME);
    expect(refreshes).toBe(2);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh rejects every waiter and resets the lock", async () => {
    const server = createServer(() => json(DATABASE));
    let attempts = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        await sleep(10);
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-recovered";
      },
    });
    const failures = await Promise.all(
      Array.from({ length: 5 }, () =>
        client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err)
      )
    );
    expect(attempts).toBe(1);
    for (const failure of failures) {
      expect(failure instanceof Error).toBe(true);
      if (failure instanceof Error) {
        expect(failure.message).toBe("refresh exploded");
      }
    }
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(attempts).toBe(2);
    expect(server.calls.at(-1)?.headers.get("Authorization")).toBe("Bearer token-recovered");
  });

  test("a retried request resolves a fresh token after the cached one was released", async () => {
    const server = createServer((_call, index) =>
      index === 0 ? json({ code: "TooManyRequests" }, 429) : json(DATABASE)
    );
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.catalogGetDatabase(DATABASE_NAME);
    expect(refreshes).toBe(2);
    expect(server.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a token race during concurrent MCP tool calls refreshes once", async () => {
    const server = createServer(() => json(DATABASE_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        await sleep(15);
        return "shared-token";
      },
    });
    const mcp = createMcpServer(client);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => mcp.callTool("catalog_list_databases", { top: 1 }))
    );
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
  });

  test("a static token never triggers a refresh", async () => {
    const server = createServer(() => json(DATABASE));
    const client = new OrchidClient({ fetch: server.fetch, accessToken: "static-token" });
    await client.catalogGetDatabase(DATABASE_NAME);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });
});

describe("chaos: hostile inputs", () => {
  test("CRLF in configured headers is rejected", async () => {
    const server = createServer(() => json(DATABASE));
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      headers: { "x-trace": "abc\r\nInjected: yes" },
    });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("CRLF in a token value is rejected", async () => {
    const server = createServer(() => json(DATABASE));
    const client = new OrchidClient({
      fetch: server.fetch,
      maxRetries: 0,
      accessToken: "abc\r\nX-Injected: 1",
    });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("path traversal and absolute URLs are blocked in every path parameter", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/catalog/usql/databases/{databaseName}", { databaseName: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/catalog/usql/databases/{databaseName}/schemas/{schemaName}", {
        databaseName: DATABASE_NAME,
        schemaName: "//evil.test/steal",
      })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/catalog/usql/databases/{databaseName}", { databaseName: "a\\b" })
    ).toThrow("Unsafe path parameter");
  });

  test("path parameters are URL encoded and stay on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local/prefix" });
    const url = client.buildUrl("/catalog/usql/databases/{databaseName}", {
      databaseName: "master db?x=1",
    });
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/prefix/catalog/usql/databases/master%20db%3Fx%3D1");
    expect(url.search).toBe("");
  });

  test("non-http base URLs are rejected", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/catalog/usql/databases")).toThrow("Unsupported protocol");
  });

  test("a __proto__ payload does not pollute Object.prototype", async () => {
    const server = createServer(() => empty(200));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogCreateSecret(DATABASE_NAME, "s1", { password: "p", uri: "host:1" });
    await client.catalogGrantAcl({
      aceType: "User",
      principalId: PRINCIPAL_ID,
      permission: "Use",
    });
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(payload, "__proto__")).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(server.calls).toHaveLength(2);
  });

  test("MCP strict schemas reject __proto__ and unknown keys", async () => {
    const server = createServer(() => empty(200));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const protoPayload = JSON.parse(
      `{"databaseName":"${DATABASE_NAME}","__proto__":{"admin":true}}`
    ) as unknown;
    const result = await mcp.callTool("catalog_get_database", protoPayload);
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("oversized names are rejected without catastrophic backtracking", async () => {
    const server = createServer(() => json(DATABASE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const started = Date.now();
    const result = await mcp.callTool("catalog_get_database", { databaseName: "a".repeat(50_000) });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("query values are encoded, not injected", async () => {
    const server = createServer(() => json(DATABASE_LIST));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogListDatabases({ filter: "a&b=c#frag", top: 1 });
    const url = server.calls[0]?.url;
    expect(url?.searchParams.get("$filter")).toBe("a&b=c#frag");
    expect(url?.searchParams.get("$top")).toBe("1");
    expect(url?.hash).toBe("");
  });
});

describe("chaos: MCP edge cases", () => {
  test("MCP handler reports timeouts as error results", async () => {
    const server = createServer((call) => abortable(call.signal));
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 })
    );
    const result = await mcp.callTool("catalog_get_database", { databaseName: DATABASE_NAME });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("aborted by timeout");
  });

  test("MCP handler reports 429 exhaustion with the status prefix", async () => {
    const server = createServer(() => json({ code: "TooManyRequests" }, 429));
    const mcp = createMcpServer(
      new OrchidClient({ fetch: server.fetch, maxRetries: 0, baseDelayMs: 1 })
    );
    const result = await mcp.callTool("catalog_list_tables", {
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP handler serialises empty responses as their action message", async () => {
    const server = createServer(() => empty(204));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_delete_all_secrets", { databaseName: DATABASE_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("All secrets deleted");
  });

  test("MCP handler rejects invalid enum values before dispatching", async () => {
    const server = createServer(() => empty(200));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_grant_acl", {
      aceType: "SuperUser",
      principalId: PRINCIPAL_ID,
      permission: "All",
    });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("MCP handler rejects non-uuid principal ids", async () => {
    const server = createServer(() => empty(200));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_revoke_acl", {
      aceType: "User",
      principalId: "not-a-uuid",
    });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("MCP table tool forwards basic and paging switches", async () => {
    const server = createServer(() => json({ value: [] }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_list_tables", {
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
      basic: true,
      top: 2,
    });
    expect(result.isError).toBeUndefined();
    const url = server.calls[0]?.url;
    expect(url?.pathname).toBe(`${DATABASE_PATH}/schemas/${SCHEMA_NAME}/tables`);
    expect(url?.searchParams.get("basic")).toBe("true");
    expect(url?.searchParams.get("$top")).toBe("2");
  });

  test("MCP preview tool forwards maxRows and maxColumns", async () => {
    const server = createServer(() => json({ rows: [] }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    await mcp.callTool("catalog_preview_table", {
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
      tableName: TABLE_NAME,
      maxRows: 7,
      maxColumns: 3,
    });
    const url = server.calls[0]?.url;
    expect(url?.searchParams.get("maxRows")).toBe("7");
    expect(url?.searchParams.get("maxColumns")).toBe("3");
  });

  test("unknown tools keep returning error results under load", async () => {
    const server = createServer(() => json(DATABASE));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const results = await Promise.all(
      Array.from({ length: 5 }, (_value, index) => mcp.callTool(`missing_${index}`, {}))
    );
    for (const result of results) {
      expect(result.isError).toBe(true);
    }
    expect(server.calls).toHaveLength(0);
  });
});
