import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  RefreshRaceError,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, scrubSecrets } from "../src/mcp";
import { decodeFully, jsonProblem, MCP_LIMITS } from "../src/security";

const SECRET = "sk-live-9f8e7d6c5b4a3210";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

/** Build hostile input without a type escape hatch. */
function hostile(text: string): unknown {
  return JSON.parse(text) as unknown;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative path cannot retarget the request host", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Protocol-relative");
    expect(calls).toHaveLength(0);
  });

  test("base URL with credentials, CRLF or a non-HTTP scheme is refused", () => {
    expect(() => createClient({ baseUrl: "https://user:pw@ntp1node.nebl.io/" })).toThrow("credentials");
    expect(() => createClient({ baseUrl: "https://ntp1node.nebl.io/\r\nHost: evil" })).toThrow("Control character");
    const fileClient = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/ins/sync")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments and encoded dot segments are rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const attack of ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a\\..\\b"]) {
      await expect(client.getBlock(attack)).rejects.toThrow(/Unsafe path parameter/);
    }
    expect(calls).toHaveLength(0);
  });

  test("double-encoded traversal is decoded and rejected", async () => {
    expect(decodeFully("%252e%252e%252fadmin")).toBe("../admin");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getAddressBalance("%252e%252e%252fadmin")).rejects.toThrow(/Unsafe path parameter/);
  });

  test("a benign path parameter is still percent-encoded and sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ rawtx: "0100" }));
    const client = new OrchidClient({ fetch });
    await client.getRawTx("aa/bb cc");
    expect(calls[0]?.url).toBe("https://ntp1node.nebl.io/ins/rawtx/aa%2Fbb%20cc");
  });
});

describe("redteam: prototype pollution", () => {
  test("MCP tool rejects an __proto__ key in a body", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const attack = hostile('{"rawtx":"0100","__proto__":{"polluted":true}}');
    const result = await server.callTool("send_tx", attack);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool rejects constructor.prototype in metadata", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const attack = hostile(
      '{"fee":10000,"to":[{"address":"Nabc"}],"metadata":{"constructor":{"prototype":{"admin":true}}}}'
    );
    const result = await server.callTool("send_token", attack);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
  });

  test("SDK refuses a polluted query key and a polluted body", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const query = hostile('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/ins/txs", query)).toThrow("Unsafe parameter name");
    const body = hostile('{"rawtx":"0100","__proto__":{"pwned":1}}') as { rawtx: string };
    expect(() => client.serializeBody(body)).toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF and malformed header names are refused on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const crlf = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Token": "abc\r\nX-Evil: 1" } });
    await expect(crlf.getSync()).rejects.toThrow("Invalid CRLF");
    const badName = new OrchidClient({ fetch, maxRetries: 0, headers: { "Bad Name": "abc" } });
    await expect(badName.getSync()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("query values containing CRLF are rejected", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/ins/txs", { address: "a\r\nHost: evil" })).toThrow("Control character");
  });

  test("path parameters containing NUL or CRLF are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTx("a\u0000b")).rejects.toThrow("Control character");
    await expect(client.getTx("a\nb")).rejects.toThrow("Control character");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested MCP input is refused quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested = "1";
    for (let i = 0; i < 200; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const started = Date.now();
    const result = await server.callTool("send_token", hostile(nested));
    expect(Date.now() - started).toBeLessThan(500);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("depth");
  });

  test("a very long adversarial string finishes in linear time", () => {
    const payload = "a".repeat(200_000) + "!";
    const started = Date.now();
    const problem = jsonProblem(payload, MCP_LIMITS);
    expect(Date.now() - started).toBeLessThan(500);
    expect(problem).toContain("exceeds");
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages never echo the configured credential", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${SECRET}` }, 401));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${SECRET}` },
    });
    const error = await client.getSync().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("MCP tool results scrub credentials from upstream bodies", async () => {
    const { fetch } = mockFetch(() => json({ message: `Authorization: Bearer ${SECRET}` }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_sync", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
    expect(scrubSecrets(`token=${SECRET}`)).not.toContain(SECRET);
  });

  test("concurrent refreshes with the same token race-proof to one winner", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const results = await Promise.allSettled([
      client.refreshAccessToken("refresh-1"),
      client.refreshAccessToken("refresh-1"),
      client.refreshAccessToken("refresh-2"),
    ]);
    const fulfilled = results.filter((entry) => entry.status === "fulfilled");
    expect(fulfilled).toHaveLength(2);
    const rejected = results.filter((entry) => entry.status === "rejected");
    expect(rejected).toHaveLength(1);
    const rejection = rejected[0];
    expect(rejection?.status === "rejected" && rejection.reason instanceof RefreshRaceError).toBe(true);
  });

  test("an empty refresh token is refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.refreshAccessToken("")).rejects.toThrow("Refresh token is required");
  });
});

describe("redteam: MCP schema surface stays strict", () => {
  test("every tool rejects unknown keys and prototype keys", () => {
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(entry.inputSchema.safeParse(hostile('{"__proto__":{"x":1}}')).success).toBe(false);
    }
  });
});
