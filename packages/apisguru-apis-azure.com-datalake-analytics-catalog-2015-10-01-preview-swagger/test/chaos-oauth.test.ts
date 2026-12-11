import { describe, expect, test } from "bun:test";
import { CatalogClient, type FetchLike, type TokenProvider } from "../src/client";
import { createMcpServer } from "../src/mcp";

/** Concurrent single-flight OAuth refresh races driven by a controllable provider. */

interface Attempt {
  readonly url: string;
  readonly authorization: string | null;
}

function recordingFetch(handler: (call: number, attempt: Attempt) => Response): {
  fetch: FetchLike;
  attempts: Attempt[];
} {
  const attempts: Attempt[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const attempt = { url: url.toString(), authorization: headers.get("Authorization") };
    attempts.push(attempt);
    return handler(attempts.length, attempt);
  };
  return { fetch: fetchImpl, attempts };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ACCOUNT = "adlacct";

interface Gate {
  readonly provider: TokenProvider;
  readonly calls: () => number;
  readonly release: () => void;
}

/** A provider that blocks until released, so races are deterministic. */
function gatedProvider(token = "fresh-token"): Gate {
  let calls = 0;
  let release = (): void => {
    /* replaced below */
  };
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  const provider: TokenProvider = async () => {
    calls += 1;
    await opened;
    return token;
  };
  return { provider, calls: () => calls, release: () => release() };
}

describe("chaos: OAuth refresh races", () => {
  test("N concurrent calls share exactly one in-flight refresh", async () => {
    const gate = gatedProvider();
    const { fetch, attempts } = recordingFetch(() => json({ value: [] }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: gate.provider });
    const pending = Array.from({ length: 12 }, (_value, index) =>
      index % 2 === 0 ? client.listDatabases() : client.listSchemas("db1")
    );
    expect(gate.calls()).toBe(1);
    gate.release();
    await Promise.all(pending);
    expect(gate.calls()).toBe(1);
    expect(attempts).toHaveLength(12);
    expect(attempts.every((attempt) => attempt.authorization === "Bearer fresh-token")).toBe(true);
  });

  test("the cached token is reused across sequential waves without refreshing again", async () => {
    const gate = gatedProvider("wave-token");
    const { fetch, attempts } = recordingFetch(() => json({ value: [] }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: gate.provider });
    const firstWave = Promise.all([client.listDatabases(), client.listViews("db1", "dbo")]);
    gate.release();
    await firstWave;
    await Promise.all([client.listTables("db1", "dbo"), client.listTypes("db1", "dbo")]);
    expect(gate.calls()).toBe(1);
    expect(attempts).toHaveLength(4);
    expect(attempts.every((attempt) => attempt.authorization === "Bearer wave-token")).toBe(true);
  });

  test("a rejected refresh clears the in-flight slot so the next call retries", async () => {
    let calls = 0;
    const provider: TokenProvider = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("refresh failed");
      }
      return "second-token";
    };
    const { fetch, attempts } = recordingFetch(() => json({ value: [] }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: provider, maxRetries: 0 });
    await expect(client.listDatabases()).rejects.toThrow("refresh failed");
    await expect(client.listDatabases()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.authorization).toBe("Bearer second-token");
  });

  test("a hostile refresh token cannot inject a header", async () => {
    const gate = gatedProvider("abc\r\nX-Evil: 1");
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: gate.provider, maxRetries: 0 });
    const pending = client.listDatabases();
    gate.release();
    await expect(pending).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("refreshes triggered after 429 retries do not multiply provider calls", async () => {
    const gate = gatedProvider("retry-token");
    let served = 0;
    const { fetch, attempts } = recordingFetch(() => {
      served += 1;
      return served === 1 ? json({ message: "slow" }, 429) : json({ value: [] });
    });
    const client = new CatalogClient({
      fetch,
      accountName: ACCOUNT,
      tokenProvider: gate.provider,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const pending = client.listDatabases();
    gate.release();
    await pending;
    expect(gate.calls()).toBe(1);
    expect(attempts).toHaveLength(2);
  });

  test("the MCP server shares one refresh across concurrent tool calls", async () => {
    const gate = gatedProvider("mcp-token");
    const { fetch, attempts } = recordingFetch(() => json({ value: [] }));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT, tokenProvider: gate.provider }));
    const pending = Promise.all([
      server.callTool("catalog_list_databases", {}),
      server.callTool("catalog_list_schemas", { databaseName: "db1" }),
      server.callTool("catalog_get_database", { databaseName: "db1" }),
    ]);
    gate.release();
    const results = await pending;
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(gate.calls()).toBe(1);
    expect(attempts).toHaveLength(3);
  });
});
