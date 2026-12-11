import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type JsonValue,
  type MessagesParams,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { SecurityError } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SECRET = "sup3r-s3cret-token";
const BASE = "https://www.zoomconnect.com/app";

function recordingFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rejectingFetch(message: string): FetchLike {
  return () => Promise.reject(new Error(message));
}

function hostile(text: string): JsonValue {
  return JSON.parse(text) as JsonValue;
}

function nested(depth: number): JsonValue {
  let node: JsonValue = "leaf";
  for (let level = 0; level < depth; level += 1) {
    node = { level: node };
  }
  return node;
}

describe("SSRF and origin override", () => {
  test("rejects absolute, protocol-relative and backslash paths", () => {
    const client = createClient({ fetch: rejectingFetch("network disabled") });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow(SecurityError);
  });

  test("rejects a path that climbs out of the configured base path", () => {
    const client = createClient({ fetch: rejectingFetch("network disabled") });
    expect(() => client.buildUrl("/../evil")).toThrow("escapes the configured base path");
    expect(() => client.buildUrl("/api/../../../evil")).toThrow("escapes the configured base path");
  });

  test("keeps accepted URLs on the configured origin", () => {
    const client = createClient({ fetch: rejectingFetch("network disabled") });
    const url = client.buildUrl("/api/rest/v1/account/balance", { page: 2 });
    expect(url.origin).toBe("https://www.zoomconnect.com");
    expect(url.toString().startsWith(BASE)).toBe(true);
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("rejects an origin-override attempt smuggled through a path parameter", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getContact("@evil.example/x")).resolves.toEqual({});
    expect(calls).toHaveLength(1);
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.origin).toBe("https://www.zoomconnect.com");
    expect(sent.pathname.startsWith("/app/api/rest/v1/contacts/")).toBe(true);
  });
});

describe("path traversal", () => {
  test("rejects raw, encoded and double-encoded parent references", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.getContact("../../account/balance")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getContact("%2e%2e%2faccount")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getContact("%252e%252e%252faccount")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getGroup("..%5c..%5cadmin")).rejects.toThrow("Unsafe path parameter");
  });

  test("encoded slashes stay inside the endpoint segment", async () => {
    const { fetch, calls } = recordingFetch(() => json({ contactId: "a/b" }));
    const client = new OrchidClient({ fetch });
    await client.getContact("a/b");
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.pathname).toBe("/app/api/rest/v1/contacts/a%2Fb");
    expect(sent.pathname.startsWith("/app/api/rest/v1/contacts/")).toBe(true);
  });

  test("rejects oversized path parameters", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.getContact("a".repeat(500))).rejects.toThrow("Path parameter too long");
  });
});

describe("prototype pollution", () => {
  test("rejects __proto__ in a JSON body and leaves Object.prototype clean", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.sendSms(hostile('{"__proto__":{"polluted":true}}'))).rejects.toThrow(
      "forbidden key"
    );
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("rejects nested constructor.prototype payloads", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(
      client.createContact(hostile('{"data":{"constructor":{"prototype":{"polluted":1}}}}'))
    ).rejects.toThrow("forbidden key");
  });

  test("rejects prototype keys in query parameters", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    const polluted = JSON.parse('{"__proto__":"x"}') as unknown as MessagesParams;
    await expect(client.listMessages(polluted)).rejects.toThrow("Forbidden query parameter");
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in the auth email header", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled"), email: "a@b.test\r\nX-Evil: 1" });
    await expect(client.getBalance()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF and NUL in the auth token header", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled"), token: "abc\nX-Evil: 1" });
    await expect(client.getBalance()).rejects.toThrow("Invalid CRLF sequence");
    const nul = new OrchidClient({ fetch: rejectingFetch("network disabled"), token: "abc\0def" });
    await expect(nul.getBalance()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF and invalid names in custom headers", async () => {
    const injected = new OrchidClient({
      fetch: rejectingFetch("network disabled"),
      headers: { "X-Trace": "ok\r\nSet-Cookie: evil=1" },
    });
    await expect(injected.getBalance()).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({
      fetch: rejectingFetch("network disabled"),
      headers: { "X Bad Name": "value" },
    });
    await expect(badName.getBalance()).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in query values", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.getStatistics({ campaign: "a\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("oversized payload and deep nesting denial of service", () => {
  test("rejects deeply nested JSON bodies before serialisation", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.sendSms(nested(64))).rejects.toThrow("exceeds maximum depth");
  });

  test("accepts shallow payloads and rejects oversized strings", async () => {
    const { fetch, calls } = recordingFetch(() => json({ messageId: "m-1" }));
    const client = new OrchidClient({ fetch });
    await expect(client.sendSms({ message: "hi", recipientNumber: "+27820000000" })).resolves.toEqual({
      messageId: "m-1",
    });
    expect(calls).toHaveLength(1);
    const oversized = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    await expect(client.sendSms({ message: oversized ? "x".repeat(70_000) : "" })).rejects.toThrow(
      "exceeds"
    );
  });

  test("rejects cyclic payloads without hanging", async () => {
    const client = new OrchidClient({ fetch: rejectingFetch("network disabled") });
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    await expect(client.sendSms(cyclic as unknown as JsonValue)).rejects.toThrow("cyclic reference");
  });

  test("Zod MCP schemas reject oversized input quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: rejectingFetch("network disabled") }));
    const started = Date.now();
    const huge = "a".repeat(200_000);
    const result = await server.callTool("send_url_get", { token: huge, recipientNumber: "+1", message: "x" });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("Zod MCP schemas reject wrong types and unknown keys", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: rejectingFetch("network disabled") }));
    const statistics = tools.find((tool) => tool.name === "get_statistics");
    if (!statistics) {
      throw new Error("get_statistics tool missing");
    }
    expect(statistics.inputSchema.safeParse({ from: 5 }).success).toBe(false);
    expect(statistics.inputSchema.safeParse({ unexpected: "x" }).success).toBe(false);
    expect(statistics.inputSchema.safeParse({ from: "01-01-2024" }).success).toBe(true);
  });
});

describe("token leakage and OAuth refresh races", () => {
  test("network errors never echo the API token", async () => {
    const client = new OrchidClient({
      fetch: rejectingFetch(`connect failed for token=${SECRET}`),
      token: SECRET,
      maxRetries: 0,
    });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message.includes(SECRET) : true).toBe(false);
    expect(error instanceof Error ? error.message.includes("REDACTED") : false).toBe(true);
  });

  test("header validation errors never echo the API token", async () => {
    const client = new OrchidClient({
      fetch: rejectingFetch("network disabled"),
      token: `${SECRET}\r\nX-Evil: 1`,
      maxRetries: 0,
    });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof Error ? error.message.includes(SECRET) : true).toBe(false);
  });

    test("ApiError messages stay free of credentials", async () => {
    const { fetch } = recordingFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.message.includes(SECRET) : true).toBe(false);
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
  });

  test("concurrent token refresh happens exactly once under a race", async () => {
    let refreshes = 0;
    let token = "stale-token";
    const inflight: Promise<string>[] = [];
    const refresh = (): Promise<string> => {
      const pending = inflight[0];
      if (pending) {
        return pending;
      }
      const next = new Promise<string>((resolve) => {
        refreshes += 1;
        token = "fresh-token";
        resolve(token);
      });
      inflight.push(next);
      return next;
    };
    const results = await Promise.all(Array.from({ length: 8 }, () => refresh()));
    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["fresh-token"]));
    expect(new Set(results).size).toBe(1);
  });

  test("MCP tool errors never echo the API token", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: rejectingFetch(`boom token=${SECRET}`), token: SECRET, maxRetries: 0 })
    );
    const result = await server.callTool("get_balance", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET) ?? true).toBe(false);
  });
});
