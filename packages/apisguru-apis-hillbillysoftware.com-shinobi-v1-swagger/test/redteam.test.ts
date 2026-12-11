import { describe, expect, test } from "bun:test";
import { ShinobiClient, createClient, type FetchLike } from "../src/client.js";
import { findTool } from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly headers: Headers;
}

function recordingFetch(calls: RecordedCall[]): FetchLike {
  return async (input, init) => {
    calls.push({ url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url, headers: new Headers(init?.headers) });
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

function hostileJson(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

async function captureMessage(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe("red-team: SSRF and origin override", () => {
  test("refuses base URLs that embed credentials", async () => {
    const client = createClient({ baseUrl: "https://user:pass@api.hillbillysoftware.com", fetch: recordingFetch([]) });
    const message = await captureMessage(client.episodesByID("token", "tt0903747"));
    expect(message).toContain("must not embed credentials");
  });

  test("refuses loopback, link-local and private base URLs", async () => {
    const targets = [
      "http://127.0.0.1:8080",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.5/internal",
      "http://localhost:9000",
    ];
    for (const baseUrl of targets) {
      const client = createClient({ baseUrl, fetch: recordingFetch([]) });
      const message = await captureMessage(client.episodesByID("token", "tt0903747"));
      expect(message).toContain("private or loopback");
    }
  });

  test("keeps the configured origin when a path looks like an authority override", async () => {
    const calls: RecordedCall[] = [];
    const client = createClient({ fetch: recordingFetch(calls) });

    await client.request("GET", "//evil.example/steal");

    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "about:blank").host).toBe("api.hillbillysoftware.com");
  });

  test("refuses non-HTTP protocols", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: recordingFetch([]) });
    const message = await captureMessage(client.episodesByID("token", "tt0903747"));
    expect(message).toContain("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("refuses dot segments, encoded dots and encoded slashes", async () => {
    const calls: RecordedCall[] = [];
    const client = createClient({ fetch: recordingFetch(calls) });
    const payloads = ["../../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "%2e%2e", "a%5c..%5cb", "..\\..\\win.ini"];

    for (const payload of payloads) {
      const message = await captureMessage(client.episodesByID("token", payload));
      expect(message.length).toBeGreaterThan(0);
    }
    expect(calls).toHaveLength(0);
  });

  test("refuses malformed percent encoding in a path segment", async () => {
    const client = createClient({ fetch: recordingFetch([]) });
    const message = await captureMessage(client.episodesByID("token", "%zz%2"));
    expect(message).toContain("malformed percent encoding");
  });
});

describe("red-team: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in JSON bodies", async () => {
    const calls: RecordedCall[] = [];
    const client = createClient({ fetch: recordingFetch(calls) });

    const protoMessage = await captureMessage(client.addActor(hostileJson('{"__proto__":{"polluted":true}}') as never));
    const constructorMessage = await captureMessage(
      client.addActor(hostileJson('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as never),
    );

    expect(protoMessage).toContain("forbidden key");
    expect(constructorMessage).toContain("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses __proto__ as a query parameter name", async () => {
    const client = createClient({ fetch: recordingFetch([]) });
    const query = hostileJson('{"__proto__":"1"}') as unknown as Record<string, string>;
    const message = await captureMessage(client.request("GET", "/Awards/ByYear/2023", { query }));
    expect(message).toContain("not allowed");
  });

  test("refuses prototype keys smuggled through the MCP schema", () => {
    const tool = findTool("episodes_by_id");
    expect(tool).toBeDefined();
    const polluted = hostileJson('{"AccessToken":"t","ID":"tt1","__proto__":{"polluted":true}}');
    expect(tool?.inputSchema.safeParse(polluted).success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF sequences in configured and per-request headers", async () => {
    const configured = createClient({
      fetch: recordingFetch([]),
      headers: { "X-Api-Key": "safe\r\nSet-Cookie: stolen=1" },
    });
    expect(await captureMessage(configured.episodesByID("token", "tt0903747"))).toContain("CRLF");

    const perRequest = createClient({ fetch: recordingFetch([]) });
    const message = await captureMessage(
      perRequest.request("GET", "/Episodes/ByID/token/tt1", { headers: { Authorization: "Bearer x\nX-Injected: 1" } }),
    );
    expect(message).toContain("CRLF");
  });

  test("refuses invalid header names", async () => {
    const client = createClient({ fetch: recordingFetch([]) });
    const message = await captureMessage(
      client.request("GET", "/Episodes/ByID/token/tt1", { headers: { "Bad Header": "value" } }),
    );
    expect(message).toContain("Invalid header name");
  });
});

describe("red-team: denial of service", () => {
  test("validates hostile long input in linear time", async () => {
    const client = createClient({ fetch: recordingFetch([]) });
    const hostile = `${"a".repeat(100_000)}%2e%2e%2f`;
    const started = performance.now();
    const message = await captureMessage(client.episodesByID("token", hostile));
    const elapsed = performance.now() - started;

    expect(message).toContain("too long");
    expect(elapsed).toBeLessThan(500);
  });

  test("refuses oversized and deeply nested payloads", async () => {
    const client = createClient({ fetch: recordingFetch([]) });

    const oversized = await captureMessage(client.addActor({ Name: "x".repeat(5_000) } as never));
    expect(oversized).toContain("oversized string");

    let nested: unknown = "leaf";
    for (let depth = 0; depth < 40; depth++) {
      nested = { child: nested };
    }
    const deep = await captureMessage(client.addActor(nested as never));
    expect(deep).toContain("maximum nesting depth");
  });

  test("MCP schemas refuse oversized strings", () => {
    const tool = findTool("episodes_by_id");
    expect(tool?.inputSchema.safeParse({ AccessToken: "t", ID: "x".repeat(5_000) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ AccessToken: "t", ID: "tt0903747" }).success).toBe(true);
  });
});

describe("red-team: auth token leakage and concurrency", () => {
  test("never echoes the auth token in an error message", async () => {
    const token = "Bearer sk-live-abcdef123456";
    const failingFetch: FetchLike = async () => {
      throw new Error(`upstream refused ${token}`);
    };
    const client = createClient({ fetch: failingFetch, headers: { Authorization: token }, maxRetries: 0 });

    const message = await captureMessage(client.episodesByID("token", "tt0903747"));

    expect(message).toContain("upstream refused");
    expect(message).toContain("[redacted]");
    expect(message).not.toContain(token);
    expect(message).not.toContain("sk-live-abcdef123456");
  });

  test("concurrent requests do not share abort state", async () => {
    const slowFetch: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(new Response('{"ok":true}', { status: 200 })), 30);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    const client = new ShinobiClient({ fetch: slowFetch, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();

    const cancelled = client.request("GET", "/Episodes/ByID/token/tt1", { signal: controller.signal });
    const survivor = client.request("GET", "/Episodes/ByID/token/tt2");
    setTimeout(() => controller.abort(), 5);

    expect(await captureMessage(cancelled)).toContain("aborted");
    await expect(survivor).resolves.toEqual({ ok: true });
  });
});
