import { describe, expect, test } from "bun:test";
import { EcsClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { inspectPayload, redactSecrets, sanitizeHeaders } from "../src/security";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | null;
}

function recordingFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

/** Build an attacker-controlled value without a type suppression directive. */
function hostile<T>(source: string): T {
  return JSON.parse(source) as T;
}

const LEAKED_TOKEN = "SecretSessionToken1234567890";

describe("SSRF and origin override", () => {
  test("rejects a backslash authority swap in the request path", () => {
    const client = new EcsClient({ baseUrl: "https://ecs.us-east-1.amazonaws.com" });
    expect(() => client.buildUrl("/\\attacker.test/steal")).toThrow("backslash");
    expect(() => client.buildUrl("/%5cattacker.test/steal")).toThrow("path traversal");
    const safe = client.buildUrl("/#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListClusters");
    expect(safe.origin).toBe("https://ecs.us-east-1.amazonaws.com");
  });

  test("rejects a non-http base URL protocol", () => {
    expect(() => new EcsClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new EcsClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow();
  });
});

describe("Path traversal", () => {
  test("rejects dot-dot, encoded dot-dot and encoded slash sequences", () => {
    const client = new EcsClient();
    for (const path of [
      "/../../admin",
      "/a/../b",
      "/%2e%2e/admin",
      "/%2E%2E%2Fadmin",
      "/a%2fb",
      "/a%5cb",
    ]) {
      expect(() => client.buildUrl(path)).toThrow("path traversal");
    }
  });

  test("never issues a request for a traversal path", async () => {
    const { fetch, calls } = recordingFetch(() => json({ clusterArns: [] }));
    const client = new EcsClient({ fetch });
    await client.listClusters();
    expect(calls).toHaveLength(1);
    expect(() => client.buildUrl("/../escape")).toThrow();
    expect(calls).toHaveLength(1);
  });
});

describe("Prototype pollution", () => {
  const polluted: Record<string, unknown> = hostile('{"__proto__":{"polluted":true}}');

  test("rejects __proto__ and constructor.prototype payload keys", async () => {
    expect(() => inspectPayload(polluted)).toThrow("forbidden key");
    expect(() =>
      inspectPayload(hostile('{"a":{"constructor":{"prototype":{"polluted":true}}}}'))
    ).toThrow("forbidden key");
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new EcsClient({ fetch });
    await expect(client.request("CreateCluster", polluted)).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("accepts a clean payload and keeps the global prototype intact", async () => {
    const { fetch, calls } = recordingFetch(() => json({ cluster: { clusterName: "default" } }));
    const client = new EcsClient({ fetch });
    await client.createCluster({ clusterName: "default" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clusterName: "default" });
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF and control characters in header values", () => {
    expect(() => sanitizeHeaders({ "X-Test": "a\r\nX-Injected: 1" })).toThrow("CRLF");
    expect(() => sanitizeHeaders({ "X-Test": "a\u0000b" })).toThrow("control character");
    expect(() => sanitizeHeaders({ "Bad Name": "v" })).toThrow("Invalid header name");
    const clean = sanitizeHeaders({ "X-Ok": "fine" });
    expect(clean).toEqual({ "X-Ok": "fine" });
  });

  test("rejects CRLF injection in per-call headers and query values", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new EcsClient({ fetch });
    await expect(
      client.listClusters({}, { headers: { "X-Custom": "x\r\nY: z" } })
    ).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
    expect(() => client.buildUrl("/x", { nextToken: "a\r\nb" })).toThrow("control characters");
  });
});

describe("ReDoS and denial of service", () => {
  test("rejects deeply nested and oversized payloads quickly", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const started = Date.now();
    expect(() => inspectPayload(deep)).toThrow("nesting exceeds");
    expect(Date.now() - started).toBeLessThan(500);

    expect(() => inspectPayload({ blob: "x".repeat(300_000) })).toThrow("exceeds");
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(() => inspectPayload(circular)).toThrow("circular");
  });

  test("bounds MCP schema strings and rejects hostile nesting", async () => {
    const server = createMcpServer(new EcsClient({ fetch: recordingFetch(() => json({})).fetch }));
    const oversized = await server.callTool("delete_cluster", { cluster: "c".repeat(5000) });
    expect(oversized.isError).toBe(true);
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const nested = await server.callTool("create_cluster", { settings: deep });
    expect(nested.isError).toBe(true);
    const clean = await server.callTool("delete_cluster", { cluster: "default" });
    expect(clean.isError).toBeUndefined();
  });
});

describe("Auth token leakage", () => {
  test("redacts credentials from error messages surfaced to callers", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`request failed with Authorization: Bearer ${LEAKED_TOKEN}`);
    };
    const client = new EcsClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.listClusters().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(LEAKED_TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("MCP error results never echo the token", async () => {
    const fetchImpl: FetchLike = async () => json({ message: `invalid token ${LEAKED_TOKEN}` }, 403);
    const server = createMcpServer(new EcsClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("list_clusters", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(LEAKED_TOKEN);
    expect(text.startsWith("403:")).toBe(true);
    const redacted = redactSecrets(`sessiontoken=${LEAKED_TOKEN}`);
    expect(redacted).not.toContain(LEAKED_TOKEN);
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent calls rotate the token once and never send a stale token", async () => {
    let current = "t0";
    let rotations = 0;
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const sent = new Headers(init?.headers).get("X-Amz-Security-Token") ?? current;
      seen.push(sent);
      if (sent !== current) {
        return json({ message: "stale credential" }, 403);
      }
      if (sent === "t0") {
        rotations += 1;
        current = "t1";
        return json({ message: "expired" }, 403);
      }
      return json({ clusterArns: [] });
    };
    const client = new EcsClient({ fetch: fetchImpl, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.listClusters(),
      client.listClusters(),
      client.listClusters(),
    ]);
    expect(rotations).toBe(1);
    expect(current).toBe("t1");
    expect(results[0]?.status).toBe("rejected");
    expect(results.slice(1).every((entry) => entry.status === "fulfilled")).toBe(true);
    expect(seen).toEqual(["t0", "t1", "t1"]);
    for (const entry of results) {
      if (entry.status === "rejected") {
        const reason: unknown = entry.reason;
        const text = reason instanceof Error ? reason.message : "";
        expect(text).not.toContain("t0");
        expect(text).not.toContain("t1");
      }
    }
  });
});
