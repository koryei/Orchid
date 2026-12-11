import { describe, expect, test } from "bun:test";
import { MacieClient, type FetchLike, type Query } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL) => Response = () => json({})): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function deepObject(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let index = 0; index < depth; index += 1) {
    const next: Record<string, unknown> = { leaf: true };
    cursor[`level${index}`] = next;
    cursor = next;
  }
  return root;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses base URLs with embedded credentials or a smuggled query", () => {
    expect(
      () => new MacieClient({ baseUrl: "https://macie2.us-east-1.amazonaws.com@evil.example" })
    ).toThrow("credentials");
    expect(
      () => new MacieClient({ baseUrl: "https://evil.example/?next=https://macie2.us-east-1.amazonaws.com" })
    ).toThrow("query or fragment");
    expect(() => new MacieClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new MacieClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("a protocol-relative path cannot move the request to another host", () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch });
    const url = client.buildUrl("//evil.example/macie");
    expect(url.hostname).toBe("macie2.us-east-1.amazonaws.com");
    expect(url.origin).toBe("https://macie2.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("//evil.example/macie");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-segments, encoded slashes and null bytes in path parameters", () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch });
    const payloads = [
      "../../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%252e%252e%252fadmin",
      "a/b",
      "a\\b",
      "a%5cb",
      "id\u0000tail",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/members/{id}", { id: payload })).toThrow();
    }
    expect(() => client.buildUrl("/members/{id}", { id: "." })).toThrow("traversal blocked");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype keys from JSON bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new MacieClient({ fetch });
    const body = JSON.parse(
      '{"accountId":"111122223333","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    );
    await client.createMember(body);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.accountId).toBe("111122223333");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(sent.nested).toEqual({});
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses a __proto__ query parameter", () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch });
    const query = JSON.parse('{"__proto__":"x"}') as Query;
    expect(() => client.buildUrl("/macie", undefined, query)).toThrow("Unsafe query parameter");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in header values and separators in header names", async () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch, maxRetries: 0 });
    await expect(
      client.getMacieSession({ headers: { "X-Evil": "a\r\nSet-Cookie: pwned=1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      client.getMacieSession({ headers: { "X-Evil\r\nX-Injected": "1" } })
    ).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: resource exhaustion", () => {
  test("refuses oversized path parameters and header values before any work", () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch });
    expect(() => client.buildUrl("/members/{id}", { id: "a".repeat(200_000) })).toThrow(
      "Path parameter too long"
    );
    expect(() => client.buildUrl("/members/{id}", { id: "" })).toThrow("Empty path parameter");
  });

  test("refuses deeply nested and oversized JSON bodies", async () => {
    const { fetch } = mockFetch();
    const client = new MacieClient({ fetch });
    await expect(client.createMember(deepObject(200))).rejects.toThrow("nesting too deep");
    await expect(client.createMember({ blob: "x".repeat(1_100_000) })).rejects.toThrow("too long");
  });
});

describe("redteam: credential leakage", () => {
  test("redacts bearer tokens from transport errors", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("Authorization: Bearer sk-live-SECRET-123456 rejected");
    };
    const client = new MacieClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getMacieSession().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("sk-live-SECRET-123456");
    expect(message).toContain("[redacted]");
  });

  test("concurrent requests keep independent abort controllers", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new MacieClient({ fetch: fetchImpl, maxRetries: 0 });
    const first = new AbortController();
    const second = new AbortController();
    const a = client.getMacieSession({ signal: first.signal });
    const b = client.getUsageTotals(undefined, { signal: second.signal });
    first.abort();
    second.abort();
    const settled = await Promise.allSettled([a, b]);
    for (const entry of settled) {
      expect(entry.status).toBe("rejected");
    }
  });
});

describe("redteam: MCP tool surface", () => {
  test("refuses prototype-polluting bodies before they reach the transport", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new MacieClient({ fetch }));
    const result = await server.callTool("create_member", {
      body: JSON.parse('{"accountId":"111122223333","__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("prototype-polluting");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects traversal path parameters without issuing a request", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new MacieClient({ fetch }));
    const result = await server.callTool("get_member", { id: "../../admin" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized bodies and unknown keys at the schema boundary", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new MacieClient({ fetch }));
    const oversized = await server.callTool("create_member", { body: { blob: "x".repeat(1_100_000) } });
    expect(oversized.isError).toBe(true);
    const smuggled = await server.callTool(
      "get_member",
      JSON.parse('{"id":"member-1","__proto__":{"polluted":true}}')
    );
    expect(smuggled.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("never echoes a bearer token from a failing transport", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("token=sk-live-SECRET-123456 expired");
    };
    const server = createMcpServer(new MacieClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("get_macie_session", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("sk-live-SECRET-123456");
  });
});
