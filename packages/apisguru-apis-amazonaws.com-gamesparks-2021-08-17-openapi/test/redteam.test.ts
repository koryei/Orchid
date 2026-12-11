import { describe, expect, test } from "bun:test";
import { GameSparksApiError, GameSparksClient } from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import {
  assertSafeHeaders,
  assertSafeKeys,
  assertWithinByteLimit,
  createFlightGate,
  redactSecrets,
} from "../src/guard";
import { findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

const BASE = "https://gamesparks.us-east-1.amazonaws.com";

function nest(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative and backslash-smuggled origins", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/game")).toBe(`${BASE}/game`);
  });

  test("neutralises absolute URLs by keeping the configured origin", () => {
    const url = new URL(resolveSameOrigin(BASE, "http://evil.example.com/steal"));
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("gamesparks.us-east-1.amazonaws.com");
  });

  test("refuses control characters smuggled into the request path", () => {
    expect(() => resolveSameOrigin(BASE, "/game\u0000/../admin")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/game\r\nHost: evil.example.com")).toThrow(
      /foreign origin/
    );
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-segment traversal in path parameters", () => {
    expect(() => fillPath("/game/{GameName}", { GameName: "../../admin" })).toThrow(/traversal/);
    expect(() => fillPath("/game/{GameName}", { GameName: ".." })).toThrow(/traversal/);
    expect(() => fillPath("/game/{GameName}", { GameName: "a/../b" })).toThrow(/traversal/);
    expect(() => fillPath("/game/{GameName}", { GameName: "..\\windows" })).toThrow(/traversal/);
  });

  test("rejects percent-encoded traversal and encoded slashes", () => {
    expect(() => fillPath("/game/{GameName}", { GameName: "%2e%2e%2fadmin" })).toThrow(/traversal/);
    expect(() => fillPath("/game/{GameName}", { GameName: "a%2Fb" })).toThrow(/traversal/);
    expect(() => fillPath("/game/{GameName}", { GameName: "a%5Cb" })).toThrow(/traversal/);
    expect(fillPath("/game/{GameName}", { GameName: "my-game_1" })).toBe("/game/my-game_1");
  });

  test("rejects control characters inside path parameters", () => {
    expect(() => fillPath("/game/{GameName}", { GameName: "g\r\nX-Evil: 1" })).toThrow(
      /control characters/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ keys in query parameters", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => appendQuery("/game", hostile)).toThrow(/reserved key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses constructor.prototype payloads without polluting Object.prototype", () => {
    const hostile = JSON.parse(
      '{"constructor":{"prototype":{"polluted":true}}}'
    ) as Record<string, unknown>;
    expect(() => assertSafeKeys(hostile)).toThrow(/reserved key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(appendQuery("/game", { page: 1 })).toBe("/game?page=1");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("never transmits a CRLF-injected header", async () => {
    const { fetch, calls } = mockFetch();
    const client = new GameSparksClient({ fetch, maxRetries: 0 });

    let refused = false;
    try {
      await client.getGame(
        { GameName: "g" },
        { headers: { "X-Amz-Security-Token": "session\r\nX-Injected: 1" } }
      );
    } catch {
      refused = true;
    }

    expect(refused).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF and invalid names in the header guard", () => {
    expect(() => assertSafeHeaders({ "X-Token": "a\r\nX-Injected: 1" })).toThrow(/control/);
    expect(() => assertSafeHeaders({ "X-Token": "a\nb" })).toThrow(/control/);
    expect(() => assertSafeHeaders({ "Bad Header": "v" })).toThrow(/invalid header name/);
    expect(() => assertSafeHeaders({ "X-Ok": "value" })).not.toThrow();
  });
});

describe("redteam: token leakage", () => {
  test("keeps auth tokens out of error messages and logs", async () => {
    const token = "SuperSecretSessionToken123";
    const fetchImpl = async (): Promise<Response> =>
      new Response(JSON.stringify({ message: `bad credentials for ${token}` }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const client = new GameSparksClient({
      fetch: fetchImpl as unknown as typeof globalThis.fetch,
      headers: { Authorization: `Bearer ${token}` },
    });

    let caught: unknown;
    try {
      await client.getGame({ GameName: "g" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GameSparksApiError);
    const message = caught instanceof Error ? caught.message : "";
    expect(message).not.toContain(token);

    const redacted = redactSecrets(`Authorization: Bearer ${token}`);
    expect(redacted).not.toContain(token);
    expect(redacted).toContain("[redacted]");
  });
});

describe("redteam: denial of service", () => {
  test("stops deeply nested payloads before they exhaust the stack", () => {
    expect(() => assertSafeKeys(nest(200))).toThrow(/nesting depth/);
    expect(() => assertSafeKeys({ ok: ["a", 1, true] })).not.toThrow();
  });

  test("rejects oversized payloads at the byte limit", () => {
    const big = "x".repeat(2048);
    expect(() => assertWithinByteLimit(big, 1024)).toThrow(/byte limit/);
    expect(() => assertWithinByteLimit("small", 1024)).not.toThrow();
  });

  test("Zod schemas reject ReDoS-shaped and oversized input promptly", () => {
    const gameSchema = findTool("GetGame")?.inputSchema;
    const snapshotSchema = findTool("GetSnapshot")?.inputSchema;
    expect(gameSchema).toBeDefined();
    expect(snapshotSchema).toBeDefined();

    const started = performance.now();
    const hostileSnapshot = `Snapshot_${"0".repeat(100000)}!`;
    expect(
      snapshotSchema?.safeParse({ GameName: "g", SnapshotId: hostileSnapshot }).success
    ).toBe(false);
    expect(gameSchema?.safeParse({ GameName: `${"a".repeat(200000)}!` }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1000);

    expect(
      findTool("ImportGameConfiguration")?.inputSchema.safeParse({
        GameName: "g",
        File: "x".repeat(1024001),
      }).success
    ).toBe(false);
  });
});

describe("redteam: OAuth refresh race", () => {
  test("coalesces concurrent refreshes into one single flight", async () => {
    const gate = createFlightGate<string>();
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await Promise.resolve();
      return "fresh-token";
    };

    const [first, second] = await Promise.all([gate.run(refresh), gate.run(refresh)]);
    expect(first).toBe("fresh-token");
    expect(second).toBe("fresh-token");
    expect(refreshes).toBe(1);
    expect(gate.inFlight).toBe(false);

    await gate.run(refresh);
    expect(refreshes).toBe(2);
  });
});
