import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type JwtParams } from "../src/client";

const JWT = "header.payload.signature";

interface MockCall {
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | null;
  readonly signal: AbortSignal | null;
}

type Behavior = (call: MockCall) => Response | Promise<Response>;

interface MockServer {
  readonly calls: MockCall[];
  restore(): void;
}

function server(behaviors: Behavior[]): MockServer {
  const calls: MockCall[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const call: MockCall = {
      url: new URL(request.url),
      headers: request.headers,
      body: init?.body === undefined ? null : String(init.body),
      signal: init?.signal ?? null,
    };
    calls.push(call);
    const behavior = behaviors[Math.min(calls.length - 1, behaviors.length - 1)] ?? (() => json({ ok: true }));
    return behavior(call);
  }) as typeof globalThis.fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

function makeClient(overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({ baseUrl: "https://hardened.test", baseDelayMs: 1, maxRetries: 0, ...overrides });
}

let mock: MockServer | null = null;

afterEach(() => {
  mock?.restore();
  mock = null;
});

describe("adversarial: header and path injection", () => {
  test("CRLF in a configured header is rejected before any request", async () => {
    mock = server([() => json({ data: [] })]);
    const client = makeClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    const error = await capture(client.getRegions({ jwt: JWT }));

    expect((error as Error).message).toContain("CRLF");
    expect(mock.calls.length).toBe(0);
  });

  test("CRLF in a query value is percent-encoded, never sent raw", async () => {
    mock = server([() => json({ data: [] })]);
    await makeClient().getRegions({ jwt: "a\r\nX-Injected: 1" });

    const query = mock.calls[0]?.url.searchParams.get("jwt") ?? "";
    expect(query).toContain("\r\n");
    expect(mock.calls[0]?.url.href).not.toContain("\r");
    expect(mock.calls[0]?.url.href).not.toContain("\n");
  });

  test("path traversal segments are rejected", async () => {
    mock = server([() => json({ ok: true })]);
    const client = makeClient();

    for (const value of ["..", ".", "a/b", "a\\b", "a\r\nb"]) {
      const error = await capture(client.call("GET", "/listings/{dealerID}", { pathParams: { dealerID: value } }));
      expect(error instanceof Error).toBe(true);
      expect((error as Error).message).toContain("Invalid path parameter");
    }
    expect(mock.calls.length).toBe(0);
  });

  test("missing path parameters are rejected", async () => {
    mock = server([() => json({ ok: true })]);
    const error = await capture(makeClient().call("GET", "/listings/{dealerID}"));

    expect((error as Error).message).toContain("Missing path parameter: dealerID");
    expect(mock.calls.length).toBe(0);
  });

  test("valid path parameters are encoded exactly once", async () => {
    mock = server([() => json({ ok: true })]);
    await makeClient().call("GET", "/listings/{dealerID}", { pathParams: { dealerID: "10 0%" } });

    expect(mock.calls[0]?.url.pathname).toBe("/listings/10%200%25");
  });

  test("SSRF: a scheme-relative path keeps the configured origin", () => {
    const client = makeClient();
    const url = client.buildUrl("//evil.test/steal");

    expect(url.origin).toBe("https://hardened.test");
    expect(url.hostname).toBe("hardened.test");
  });

  test("SSRF: absolute URLs inside a path never change the origin", () => {
    const client = makeClient();
    const url = client.buildUrl("https://evil.test/steal");

    expect(url.origin).toBe("https://hardened.test");
    expect(url.pathname).toBe("/https://evil.test/steal");
  });

  test("non http protocols are rejected", () => {
    expect(() => makeClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/getRegions")).toThrow();
    expect(() => makeClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/getRegions")).toThrow();
  });
});

describe("adversarial: prototype pollution", () => {
  test("a __proto__ JSON body key does not pollute Object.prototype", async () => {
    mock = server([() => json({ ok: true })]);
    const body = JSON.parse('{"__proto__": {"polluted": true}, "endPoints": ["/getBrands"]}') as Record<
      string,
      unknown
    >;
    await makeClient().makeSubUserKey({ apiID: "id-1", apiKey: "key-1" }, body);

    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(probe, "polluted")).toBe(false);
    expect(mock.calls[0]?.body).toContain("__proto__");
  });

  test("a __proto__ query key stays an own query parameter", async () => {
    mock = server([() => json({ data: [] })]);
    const query = JSON.parse('{"jwt": "t", "__proto__": {"polluted": true}}') as unknown as JwtParams;
    await makeClient().getRegions(query);

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(mock.calls[0]?.url.searchParams.get("__proto__")).toBe("[object Object]");
  });

  test("constructor and prototype keys do not break URL building", () => {
    const url = makeClient().buildUrl("/getRegions", {
      constructor: "x",
      prototype: "y",
      toString: "z",
    });
    expect(url.searchParams.get("constructor")).toBe("x");
    expect(url.searchParams.get("prototype")).toBe("y");
    expect(url.searchParams.get("toString")).toBe("z");
  });
});

describe("adversarial: streams, timeouts and retry metadata", () => {
  test("a long header value without CRLF is accepted quickly (no ReDoS)", async () => {
    mock = server([() => json({ data: [] })]);
    const long = "a".repeat(64_000);
    const started = Date.now();
    await makeClient({ headers: { "X-Long": long } }).getRegions({ jwt: JWT });

    expect(Date.now() - started).toBeLessThan(500);
    expect(mock.calls[0]?.headers.get("x-long")).toBe(long);
  });

  test("a truncated stream chunk fails the attempt and the retry recovers", async () => {
    mock = server([
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"data": ["For'));
              controller.error(new Error("stream truncated"));
            },
          }),
          { status: 200 }
        ),
      () => json({ data: ["Ford"] }),
    ]);
    const result = await makeClient({ maxRetries: 1 }).getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
    expect(mock.calls.length).toBe(2);
  });

  test("a body that hangs after headers is aborted by the timeout", async () => {
    mock = server([
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start() {
              // Never enqueues and never closes: the body read would hang forever.
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    ]);
    const error = await capture(makeClient({ timeoutMs: 10, maxRetries: 1 }).getRegions({ jwt: JWT }));

    expect(error instanceof ApiError).toBe(true);
    expect((error as Error).message).toContain("aborted");
  });

  test("an already aborted signal rejects without calling fetch", async () => {
    mock = server([() => json({ data: [] })]);
    const controller = new AbortController();
    controller.abort();
    const error = await capture(makeClient().getRegions({ jwt: JWT }, { signal: controller.signal }));

    expect(error instanceof ApiError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  test("a negative Retry-After falls back to the base delay", async () => {
    mock = server([() => json({ msg: "slow down" }, 429, { "Retry-After": "-5" }), () => json({ data: [] })]);
    const started = Date.now();
    const result = await makeClient({ maxRetries: 1, baseDelayMs: 1 }).getRegions({ jwt: JWT });

    expect(result.data).toEqual([]);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("a non JSON content type is still parsed as JSON", async () => {
    mock = server([
      () => new Response('{"data": ["Ford"]}', { status: 200, headers: { "Content-Type": "text/plain" } }),
    ]);
    const result = await makeClient().getBrands({ jwt: JWT });

    expect(result.data).toEqual(["Ford"]);
  });

  test("error payloads are surfaced on the ApiError body", async () => {
    mock = server([() => json({ detail: [{ loc: ["query", "jwt"], msg: "invalid", type: "value_error" }] }, 422)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).body).toEqual({
      detail: [{ loc: ["query", "jwt"], msg: "invalid", type: "value_error" }],
    });
  });
});
