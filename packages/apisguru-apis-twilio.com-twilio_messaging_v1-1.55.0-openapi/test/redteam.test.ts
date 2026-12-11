import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TwilioMessagingClient,
  buildUrl,
  createClient,
  isPolluted,
  type FetchLike,
  type FormBody,
  type QueryParams,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const MG = `MG${"a".repeat(32)}`;
const SECRET = "super-secret-auth-token-value";

function capture(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => {
      throw new Error("expected the request to be refused");
    },
    (error: Error) => error
  );
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base url that carries credentials or a non-http scheme", async () => {
    expect(() => buildUrl("https://user:pass@messaging.test", "/v1/Services")).toThrow(
      "Credentials in the base URL are not allowed"
    );
    expect(() => buildUrl("file:///etc/passwd", "/v1/Services")).toThrow("Unsupported protocol");
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch });
    await expect(client.fetchService(MG)).rejects.toThrow("Unsupported protocol");
    expect(calls.length).toBe(0);
  });

  test("refuses absolute urls and protocol-relative hosts smuggled through a path parameter", () => {
    for (const hostile of [
      "https://evil.test/steal",
      "http://evil.test",
      "//evil.test/admin",
      "@evil.test",
      "messaging.test\\\\@evil.test",
      "evil.test?next=1",
    ]) {
      expect(() => buildUrl("https://messaging.test", "/v1/Services/{Sid}", { Sid: hostile })).toThrow();
    }
  });

  test("keeps the configured origin and prefix for a well formed request", () => {
    const url = buildUrl("https://messaging.test/base", "/v1/Services/{Sid}", { Sid: MG }, { Page: 1 });
    expect(url.origin).toBe("https://messaging.test");
    expect(url.pathname).toBe(`/base/v1/Services/${MG}`);
    expect(url.searchParams.get("Page")).toBe("1");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dots and encoded slashes in path parameters", () => {
    for (const hostile of [
      "../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E",
      "a/b",
      "a%2Fb",
      "a%5Cb",
      "sid\u0000",
      "sid\r\nX-Evil: 1",
      "..",
    ]) {
      expect(() => buildUrl("https://messaging.test", "/v1/Services/{Sid}", { Sid: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("refuses traversal before any network call is made", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    const error = await capture(client.fetchService("../../v1/Keys"));
    expect(error.message).toContain("Unsafe path parameter");
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;

  test("flags polluting keys in parsed json", () => {
    expect(isPolluted(hostile)).toBe(true);
    expect(isPolluted(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toBe(true);
    expect(isPolluted({ nested: [{ prototype: 1 }] })).toBe(true);
    expect(isPolluted({ Sid: MG })).toBe(false);
  });

  test("refuses polluting keys in query and form inputs", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    await expect(client.request("ListService", { query: hostile as unknown as QueryParams })).rejects.toThrow(
      "Unsafe query key"
    );
    await expect(
      client.request("CreateService", {
        form: JSON.parse('{"FriendlyName":"a","constructor":"b"}') as unknown as FormBody,
      })
    ).rejects.toThrow("Unsafe form key");
    expect(calls.length).toBe(0);
  });

  test("never lets a hostile response body pollute Object.prototype", async () => {
    const { fetch } = mockFetch([{ status: 500, body: '{"__proto__":{"polluted":"yes"},"message":"boom"}' }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch, baseDelayMs: 1, maxRetries: 0 });
    const error = await capture(client.fetchService(MG));
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body).toBeUndefined();
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(probe, "__proto__")).toBe(false);
  });

  test("refuses polluting keys reaching an MCP tool handler", async () => {
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch: mockFetch([{}]).fetch });
    await expect(callTool("twilio_messaging_fetchService", hostile, context)).rejects.toThrow("forbidden key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and polluting header names", async () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\u0000b" } })).toThrow();
    expect(() => createClient({ headers: { ["__proto__"]: "evil" } })).toThrow("Unsafe header key");
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    await expect(
      client.request("FetchService", { path: { Sid: MG }, headers: { "X-Test": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow("Unsafe characters in header");
    expect(calls.length).toBe(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("bounded SID schema rejects a pathological string quickly", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "FetchService");
    expect(tool).toBeDefined();
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ Sid: `${"a".repeat(4000)}!` });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("refuses oversized strings, long arrays and deep nesting", async () => {
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch: mockFetch([{}]).fetch });
    await expect(
      callTool("twilio_messaging_fetchService", { Sid: MG, PageToken: "x".repeat(5000) }, context)
    ).rejects.toThrow("maximum length");

    const longArray: string[] = [];
    for (let index = 0; index < 100; index += 1) longArray.push("item");
    await expect(callTool("twilio_messaging_fetchService", { Sid: MG, extra: longArray }, context)).rejects.toThrow(
      "maximum length"
    );

    let deep: unknown = "leaf";
    for (let index = 0; index < 20; index += 1) deep = { nested: deep };
    await expect(callTool("twilio_messaging_fetchService", { Sid: MG, extra: deep }, context)).rejects.toThrow(
      "maximum nesting depth"
    );
  });
});

describe("redteam: token leakage and concurrent auth isolation", () => {
  test("error messages never echo the auth token", async () => {
    const { fetch } = mockFetch([
      { status: 401, body: JSON.stringify({ code: 20003, message: `bad credentials ${SECRET}` }) },
    ]);
    const client = createClient({
      baseUrl: "https://messaging.test",
      fetch,
      accountSid: "AC123",
      authToken: SECRET,
      maxRetries: 0,
    });
    const error = await capture(client.fetchService(MG));
    expect(error.message).toBe("Twilio request failed with status 401");
    expect(error.message.includes(SECRET)).toBe(false);
    expect(error.message.includes("AC123")).toBe(false);
  });

  test("concurrent requests keep their own credentials with no shared mutable state", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const clients = [0, 1, 2, 3, 4, 5].map((index) =>
      createClient({
        baseUrl: "https://messaging.test",
        fetch,
        accountSid: `AC${index}`,
        authToken: `token-${index}`,
      })
    );
    await Promise.all(clients.map((client) => client.fetchService(MG)));
    expect(calls.length).toBe(6);
    calls.forEach((call, index) => {
      expect(call.headers.get("authorization")).toBe(`Basic ${btoa(`AC${index}:token-${index}`)}`);
    });
  });

  test("hostile Retry-After values cannot stall the client", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "", headers: { "retry-after": "not-a-number" } },
      { body: JSON.stringify({ sid: MG }) },
    ]);
    const client = new TwilioMessagingClient({
      baseUrl: "https://messaging.test",
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const started = Date.now();
    const service = await client.fetchService(MG);
    expect(service.sid).toBe(MG);
    expect(calls.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});
