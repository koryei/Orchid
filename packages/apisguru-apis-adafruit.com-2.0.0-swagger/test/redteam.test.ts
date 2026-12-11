import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  fillPath,
  type DataInput,
  type FetchLike,
} from "../src/client";
import { createSingleFlightTokenStore, withAuthRefresh } from "../src/auth";
import { HARDENED_MCP_SERVER, inspectInput, redactText } from "../src/mcp-guard";

const USER = "ada";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recordingFetch(reply: unknown = {}): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify(reply), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

function caught(action: () => unknown): unknown {
  try {
    action();
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative URLs are refused", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("http://io.adafruit.com/api/v2/user")).toThrow("SSRF blocked");
  });

  test("userinfo and non-http protocols are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/user")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@io.adafruit.com/api/v2" }).buildUrl(
      "/user"
    )).toThrow("SSRF blocked");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and backslashes are rejected", () => {
    for (const value of ["../admin", "..%2Fadmin", "%2e%2e/admin", "..\\admin", "a%2e%2eb"]) {
      expect(() => fillPath("/{username}/feeds/{feed_key}", { username: USER, feed_key: value })).toThrow(
        "Path traversal rejected"
      );
    }
  });

  test("the client refuses traversal before any request is sent", async () => {
    const { fetch, calls } = recordingFetch([]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFeed({ username: USER, feed_key: "../../tokens" })).rejects.toThrow(
      "Path traversal rejected"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped from a JSON request body", async () => {
    const { fetch, calls } = recordingFetch({ id: "1" });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"value":"1"}') as unknown as DataInput;
    await client.createData({ username: USER, feed_key: "temp" }, { body: hostile });
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(JSON.parse(sent)).toEqual({ value: "1" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys are refused", () => {
    const client = new OrchidClient({});
    const hostile = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, string>;
    expect(() => client.buildUrl("/user", hostile)).toThrow("Prototype pollution attempt rejected");
    expect(() => client.buildUrl("/user", { constructor: "x" })).toThrow(
      "Prototype pollution attempt rejected"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values carrying CRLF are refused", async () => {
    const { fetch } = recordingFetch({});
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.currentUser()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("header names and API keys carrying CRLF are refused", async () => {
    const { fetch } = recordingFetch({});
    const badName = new OrchidClient({ fetch, headers: { "X-Bad\r\nX-Evil": "1" }, maxRetries: 0 });
    await expect(badName.currentUser()).rejects.toThrow("Invalid header name");
    const badKey = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1", maxRetries: 0 });
    await expect(badKey.currentUser()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("path parameters carrying CRLF are refused", () => {
    expect(() => fillPath("/{username}", { username: "ada\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested input is measured iteratively without a stack overflow", () => {
    const deep = nested(20_000);
    const { depth } = inspectInput(deep);
    expect(depth).toBeGreaterThan(32);
  });

  test("a cyclic input terminates", () => {
    const cyclic: Record<string, unknown> = { name: "x" };
    cyclic.self = cyclic;
    expect(inspectInput(cyclic).depth).toBeLessThanOrEqual(2);
  });

  test("bounded MCP schemas refuse oversized and deeply nested payloads", async () => {
    const huge = await HARDENED_MCP_SERVER.callTool("create_data", {
      username: USER,
      feed_key: "temp",
      body: { value: "a".repeat(200_000) },
    });
    expect(huge.isError).toBe(true);
    const deep = await HARDENED_MCP_SERVER.callTool("create_data", {
      username: USER,
      feed_key: "temp",
      body: nested(200),
    });
    expect(deep.isError).toBe(true);
  });

  test("a long non-matching string does not hang the validators", () => {
    const started = Date.now();
    expect(() => fillPath("/{username}", { username: "a".repeat(10_000) })).toThrow(
      "Path parameter too long"
    );
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: credential leakage", () => {
  test("API errors never echo the API key", async () => {
    const secret = "aio_supersecretkey123";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: "bad key" }), { status: 401 });
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.currentUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });

  test("refresh failures and transport errors redact the token", async () => {
    const store = createSingleFlightTokenStore(async () => {
      throw new Error("provider rejected aio_supersecretkey123");
    });
    const failure = await store.refresh().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    if (failure instanceof Error) {
      expect(failure.message).not.toContain("aio_supersecretkey123");
    }
  });

  test("concurrent refresh stays single-flight and rejects CRLF tokens", async () => {
    let calls = 0;
    const store = createSingleFlightTokenStore(async () => {
      calls += 1;
      await Promise.resolve();
      return "token-1";
    });
    const tokens = await Promise.all([store.get(), store.get(), store.get()]);
    expect(new Set(tokens).size).toBe(1);
    expect(calls).toBe(1);
    const hostile = createSingleFlightTokenStore(async () => "token\r\nX-Evil: 1");
    const wrapped = withAuthRefresh(async () => new Response("[]", { status: 200 }), hostile);
    await expect(wrapped("https://io.adafruit.com/api/v2/user")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("credential-shaped text is redacted from tool output", () => {
    expect(redactText("key aio_supersecretkey123 leaked")).toBe("key [redacted] leaked");
  });
});
