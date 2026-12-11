import { describe, expect, test } from "bun:test";
import { ApiError, IxApiClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { RefreshMutex, scrubSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

function offlineClient(overrides: Partial<ClientOptions> = {}): IxApiClient {
  const { fetch } = mockFetch(() => json({}));
  return new IxApiClient({ fetch, maxRetries: 0, ...overrides });
}

async function rejectedMessage(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (err: unknown) => err
  );
  if (!(error instanceof Error)) {
    throw new Error("expected the hostile input to be rejected");
  }
  return error.message;
}

describe("red-team: SSRF and origin override", () => {
  test("scheme-relative and absolute path injection cannot change the request host", () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1" }));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    for (const hostile of ["//evil.test/steal", "https://evil.test/steal", "/\\evil.test"]) {
      expect(() => client.buildUrl("/accounts/{id}", { id: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(calls).toHaveLength(0);
    const url = client.buildUrl("/accounts/{id}", { id: "IX:Account:1" });
    expect(url.host).toBe("api.ix-api.net");
    expect(url.origin).toBe("https://api.ix-api.net");
  });

  test("rejects base URLs that smuggle credentials or a non-http scheme", () => {
    expect(() => new IxApiClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      "Credentials are not allowed"
    );
    expect(() => new IxApiClient({ baseUrl: "javascript://evil.test/%0aalert(1)" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new IxApiClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all refused", () => {
    const client = offlineClient();
    const vectors = ["..", "../../etc/passwd", "%2e%2e%2fsecret", "a%2Fb", "a%5Cb", "a/b", "a\\b"];
    for (const vector of vectors) {
      expect(() => client.buildUrl("/accounts/{id}", { id: vector })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(() => client.buildUrl("/accounts/{id}", { id: "ok".repeat(400) })).toThrow(
      "Path parameter too long"
    );
    expect(() => client.buildUrl("/accounts/{id}", { id: "a\u0000b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("the MCP tool refuses traversal before any HTTP call is made", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new IxApiClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("accounts_read", { id: "%2e%2e%2fadmin" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys never reach the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true},"name":"x"}') as unknown;
    await expect(client.accountsCreate(polluted)).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"isAdmin":true}}}}') as unknown;
    await expect(client.accountsCreate(nested)).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("legitimate bodies are copied, not aliased", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const body = { capacity: 20000, tags: ["a"] };
    await client.accountsUpdate("42", body);
    body.capacity = 1;
    expect(calls[0]?.body).toBe('{"capacity":20000,"tags":["a"]}');
  });
});

describe("red-team: CRLF and header injection", () => {
  test("auth and custom headers reject control characters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new IxApiClient({
      fetch,
      maxRetries: 0,
      accessToken: "good-token\r\nX-Evil: 1",
    });
    await expect(injected.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const injectedHeader = new IxApiClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "abc\nSet-Cookie: pwned=1" },
    });
    await expect(injectedHeader.accountsList()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const injectedName = new IxApiClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Bad\r\nHost": "evil" },
    });
    await expect(injectedName.accountsList()).rejects.toThrow("Invalid header name");

    const reserved = new IxApiClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer evil" },
    });
    await expect(reserved.accountsList()).rejects.toThrow("Reserved header cannot be overridden");
    expect(calls).toHaveLength(0);
  });

  test("query values with CRLF are refused", () => {
    const client = offlineClient();
    expect(() => client.buildUrl("/accounts", {}, { state: "production\r\nX: 1" })).toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deeply nested and oversized bodies are refused quickly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < 80; index += 1) {
      deep = { child: deep };
    }
    await expect(client.accountsCreate(deep)).rejects.toThrow("Payload nesting too deep");
    const wide = { items: Array.from({ length: 20_000 }, (_value, index) => index) };
    await expect(client.accountsCreate(wide)).rejects.toThrow("Payload too large");
    expect(calls).toHaveLength(0);
  });

  test("Zod schemas reject oversized identifiers without catastrophic backtracking", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new IxApiClient({ fetch, maxRetries: 0 }));
    const started = performance.now();
    const hostile = `${"a".repeat(5000)}!${"../".repeat(1000)}`;
    const result = await server.callTool("accounts_read", { id: hostile });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1000);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("bearer tokens never appear in error messages, even when the server echoes them", async () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.super-secret-value.signature";
    const { fetch } = mockFetch(() => json({ title: `Bearer ${secret} rejected` }, 401));
    const client = new IxApiClient({ fetch, accessToken: secret, maxRetries: 0 });
    const message = await rejectedMessage(client.accountsList());
    expect(message).not.toContain(secret);
    expect(message).not.toContain("super-secret-value");
    const apiError = new ApiError(`token ${secret} invalid`, 401, {});
    expect(apiError.message).not.toContain(secret);
    expect(scrubSecrets('api_key="abc123" access_token: zzz')).not.toContain("abc123");
  });

  test("concurrent refresh calls are coalesced into a single token rotation", async () => {
    let rotations = 0;
    const { fetch, calls } = mockFetch(() => {
      rotations += 1;
      return json({ access_token: `a${rotations}`, refresh_token: `r${rotations}` });
    });
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.refreshAccessToken("refresh-1"))
    );
    expect(calls).toHaveLength(1);
    expect(results.every((token) => token.access_token === "a1")).toBe(true);
  });

  test("a failed refresh releases the mutex so the next call can retry", async () => {
    const mutex = new RefreshMutex();
    let attempts = 0;
    await expect(
      mutex.run(async () => {
        attempts += 1;
        throw new Error("network down");
      })
    ).rejects.toThrow("network down");
    const value = await mutex.run(async () => {
      attempts += 1;
      return "recovered";
    });
    expect(value).toBe("recovered");
    expect(attempts).toBe(2);
    expect(mutex.runs).toBe(2);
  });
});
