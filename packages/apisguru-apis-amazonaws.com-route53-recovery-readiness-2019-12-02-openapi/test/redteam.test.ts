import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecoveryReadinessClient,
  SecurityError,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function tool(name: string, fetchImpl: FetchLike) {
  const found = createMcpTools(new RecoveryReadinessClient({ fetch: fetchImpl })).find(
    (entry) => entry.name === name
  );
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

describe("red-team: SSRF and origin override", () => {
  test("blocks internal, metadata and look-alike hosts", () => {
    const hostile = [
      "http://169.254.169.254/latest/meta-data",
      "http://127.0.0.1:8080",
      "http://localhost",
      "https://evil.example.com",
      "https://route53-recovery-readiness.us-east-1.amazonaws.com.evil.example",
      "https://evilroute53-recovery-readiness.us-east-1.amazonaws.com",
      "https://route53-recovery-readiness.us-east-1.amazonaws.com@evil.example",
    ];
    for (const baseUrl of hostile) {
      const client = new RecoveryReadinessClient({ baseUrl });
      expect(() => client.buildUrl("/cells")).toThrow(SecurityError);
    }
  });

  test("rejects userinfo credentials smuggled into the base URL", () => {
    const client = new RecoveryReadinessClient({
      baseUrl: "https://user:pass@route53-recovery-readiness.us-east-1.amazonaws.com",
    });
    expect(() => client.buildUrl("/cells")).toThrow("Userinfo in base URL is not allowed");
  });

  test("keeps the request on the configured origin for normal calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ Cells: [] }));
    const client = createClient({ fetch });
    await client.listCells();
    expect(new URL(calls[0]?.url ?? "").hostname).toBe(
      "route53-recovery-readiness.us-east-1.amazonaws.com"
    );
  });

  test("rejects invalid regions instead of interpolating them into the host", () => {
    expect(() => new RecoveryReadinessClient({ region: "us-east-1.evil.example" })).toThrow(
      SecurityError
    );
    expect(() => new RecoveryReadinessClient({ region: "../etc" })).toThrow(SecurityError);
  });

  test("allows explicitly trusted extra hosts only", () => {
    const client = new RecoveryReadinessClient({
      baseUrl: "https://gateway.internal.test",
      allowedHosts: ["gateway.internal.test"],
    });
    expect(client.buildUrl("/cells").origin).toBe("https://gateway.internal.test");
    const blocked = new RecoveryReadinessClient({
      baseUrl: "https://gateway.internal.test",
      allowedHosts: ["other.internal.test"],
    });
    expect(() => blocked.buildUrl("/cells")).toThrow(SecurityError);
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot segments, encoded traversal and encoded slashes", () => {
    const client = new RecoveryReadinessClient();
    const hostile = [
      "../../etc/passwd",
      "..%2f..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E/admin",
      "a/../../b",
      "..\\windows\\system32",
      "cells%2f..%2f..%2fiam",
    ];
    for (const cellName of hostile) {
      expect(() => client.buildUrl("/cells/{cellName}", { cellName })).toThrow(SecurityError);
    }
  });

  test("blocks CRLF in path parameters", () => {
    const client = new RecoveryReadinessClient();
    expect(() => client.buildUrl("/cells/{cellName}", { cellName: "a\r\nHost: evil" })).toThrow(
      SecurityError
    );
  });

  test("encodes benign slashes so a parameter never escapes its segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    await client.getCell({ cellName: "cell/a" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/cells/cell%2Fa");
    expect(url.pathname.startsWith("/cells/")).toBe(true);
  });
});

describe("red-team: prototype pollution", () => {
  test("blocks __proto__ and constructor.prototype in JSON payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    const pollutedTags = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    await expect(client.createCell({ cellName: "cell-a", tags: pollutedTags })).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    const nested = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as {
      ComponentId?: string;
    };
    await expect(
      client.createResourceSet({
        resourceSetName: "rs",
        resourceSetType: "AWS::EC2::Volume",
        resources: [nested],
      })
    ).rejects.toThrow("Prototype pollution attempt blocked");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tools reject polluted input without mutating Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const createCell = tool("create_cell", fetch);
    const polluted = JSON.parse('{"cellName":"cell-a","__proto__":{"polluted":true}}') as unknown;
    const result = await createCell.handler(polluted);
    expect(result.isError).toBe(true);
    const tagTool = tool("tag_resource", fetch);
    const tagPolluted = JSON.parse(
      '{"resourceArn":"arn:aws:x","tags":{"__proto__":{"polluted":true}}}'
    ) as unknown;
    const tagResult = await tagTool.handler(tagPolluted);
    expect(tagResult.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in constructor and per-call header values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({
      fetch,
      headers: { "X-Amz-Security-Token": "abc\r\nX-Injected: 1" },
    });
    await expect(client.listCells()).rejects.toThrow(SecurityError);
    const clean = new RecoveryReadinessClient({ fetch });
    await expect(
      clean.listCells({ headers: { "X-Amz-Signature": "sig\nX-Injected: 1" } })
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("rejects header-name injection and NUL bytes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    await expect(client.listCells({ headers: { "X Bad Name": "value" } })).rejects.toThrow(
      "Invalid header name"
    );
    await expect(
      client.listCells({ headers: { "X-Amz-Date": "20240101T000000Z\0" } })
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query parameters", () => {
    const client = new RecoveryReadinessClient();
    expect(() => client.buildUrl("/rules", {}, { resourceType: "cell\r\nX: y" })).toThrow(
      SecurityError
    );
  });

  test("MCP header schema rejects CRLF values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const result = await tool("list_cells", fetch).handler({
      headers: { "X-Amz-Security-Token": "abc\r\nX-Injected: 1" },
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("resourceSetType regex rejects a long adversarial input quickly", async () => {
    const bomb = `AWS::${"A".repeat(50_000)}!`;
    const { fetch } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    const started = performance.now();
    await expect(
      client.createResourceSet({
        resourceSetName: "rs",
        resourceSetType: bomb,
        resources: [],
      })
    ).rejects.toThrow("resourceSetType");
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("Zod name schema rejects a long adversarial name quickly", () => {
    const createCell = MCP_TOOLS.find((entry) => entry.name === "create_cell");
    if (!createCell) {
      throw new Error("create_cell tool missing");
    }
    const started = performance.now();
    const parsed = createCell.inputSchema.safeParse({ cellName: `${"a_".repeat(40_000)}!` });
    expect(parsed.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("rejects deeply nested and oversized payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RecoveryReadinessClient({ fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.createCell({ cellName: "cell-a", tags: deep as Record<string, string> })
    ).rejects.toThrow("nesting");
    const oversized = "x".repeat(1_100_000);
    await expect(client.createCell({ cellName: oversized })).rejects.toThrow("exceeds");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema rejects oversized lists and over-long strings", async () => {
    const { fetch } = mockFetch(() => json({}));
    const updateCell = tool("update_cell", fetch);
    const tooMany = Array.from({ length: 700 }, (_value, index) => `arn:${index}`);
    expect((await updateCell.handler({ cellName: "cell-a", cells: tooMany })).isError).toBe(true);
    const huge = await updateCell.handler({ cellName: "cell-a", cells: ["a".repeat(5000)] });
    expect(huge.isError).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts credentials from error bodies and messages", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          message: "denied",
          token: "super-secret-token",
          authorization: "Bearer abc.def",
          nested: { secret: "shhh", password: "hunter2" },
        },
        484
      )
    );
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const error = await client
      .getCell({ cellName: "cell-a", headers: { "X-Amz-Security-Token": "session-token-value" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const serialized = JSON.stringify(error instanceof ApiError ? error.body : null);
    expect(serialized).not.toContain("super-secret-token");
    expect(serialized).not.toContain("abc.def");
    expect(serialized).not.toContain("shhh");
    expect(serialized).not.toContain("hunter2");
    expect(serialized).toContain("[REDACTED]");
    expect(String(error instanceof Error ? error.message : "")).not.toContain(
      "session-token-value"
    );
  });

  test("redacts credentials echoed in a malformed success response", async () => {
    const { fetch } = mockFetch(() => new Response('{"token":"leaked-token-value', { status: 200 }));
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const error = await client.listCells().catch((err: unknown) => err);
    const surface = `${error instanceof Error ? error.message : ""} ${
      error instanceof ApiError ? String(error.body) : ""
    }`;
    expect(surface).not.toContain("leaked-token-value");
  });

  test("MCP error results never echo secrets", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "denied", secret: "top-secret-value", token: "tok-123456" }, 484)
    );
    const server = createMcpServer(new RecoveryReadinessClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_cell", {
      cellName: "cell-a",
      headers: { "X-Amz-Security-Token": "session-token-value" },
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("top-secret-value");
    expect(text).not.toContain("tok-123456");
    expect(text).not.toContain("session-token-value");
    expect(text.startsWith("484:")).toBe(true);
  });

  test("concurrent refresh race: a single flight fetches the token once", async () => {
    let refreshCalls = 0;
    let token = "expired";
    let inFlight: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      if (token === "fresh") {
        return Promise.resolve(token);
      }
      inFlight ??= (async (): Promise<string> => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = "fresh";
        return token;
      })().finally(() => {
        inFlight = null;
      });
      return inFlight;
    };
    const { fetch, calls } = mockFetch((_url, init) =>
      new Headers(init?.headers).get("X-Amz-Security-Token") === "fresh"
        ? json({})
        : json({ message: "expired" }, 401)
    );
    const client = new RecoveryReadinessClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const auth = await getToken();
        return client.listCells({ headers: { "X-Amz-Security-Token": auth } });
      })
    );
    expect(refreshCalls).toBe(1);
    expect(calls).toHaveLength(8);
    expect(results).toHaveLength(8);
    expect(results.some((entry) => entry instanceof ApiError)).toBe(false);
  });

  test("a hostile Retry-After header cannot stall the retry loop", async () => {
    const hostile = new Response(JSON.stringify({ message: "slow down" }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "Infinity" },
    });
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? hostile : json({ Cells: [] })));
    const client = new RecoveryReadinessClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    const result = await client.listCells();
    expect(result).toEqual({ Cells: [] });
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(500);
  });
});
