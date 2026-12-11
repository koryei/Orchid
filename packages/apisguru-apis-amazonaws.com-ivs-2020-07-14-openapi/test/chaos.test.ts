import { afterEach, describe, expect, test } from "bun:test";
import { IvsApiError, IvsClient, backoffMs, parseRetryAfter } from "../src/client";
import { hang, jsonResponse, requestAt, startMockServer, type MockServer } from "./mock-server";

const CHANNEL_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";
const RESOURCE_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function serve(handler: Parameters<typeof startMockServer>[0]): MockServer {
  server = startMockServer(handler);
  return server;
}

function clientFor(
  mock: MockServer,
  extra: { timeoutMs?: number; maxRetries?: number } = {}
): IvsClient {
  return new IvsClient({
    baseUrl: mock.origin,
    maxRetries: extra.maxRetries ?? 2,
    timeoutMs: extra.timeoutMs ?? 1_000,
  });
}

describe("rate limiting", () => {
  test("429 with Retry-After is retried and the second attempt succeeds", async () => {
    const mock = serve((_request, index) =>
      index === 0
        ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ channel: { arn: CHANNEL_ARN, name: "prod" } })
    );

    const res = await clientFor(mock).getChannel({ arn: CHANNEL_ARN });

    expect(res.channel?.name).toBe("prod");
    expect(mock.requests).toHaveLength(2);
  });

  test("429 without Retry-After backs off exponentially and eventually gives up", async () => {
    const mock = serve(() => new Response("slow down", { status: 429 }));
    const client = clientFor(mock, { maxRetries: 2 });

    await expect(client.getChannel({ arn: CHANNEL_ARN })).rejects.toBeInstanceOf(IvsApiError);
    expect(mock.requests).toHaveLength(3);
  });

  test("Retry-After is honoured as an HTTP-date as well as delta seconds", () => {
    const future = new Date(Date.now() + 5_000).toUTCString();
    const fromDate = parseRetryAfter(future);
    expect(fromDate).not.toBeNull();
    expect(fromDate ?? 0).toBeGreaterThan(3_000);
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("not-a-date")).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
    expect(backoffMs(0, "1")).toBe(1_000);
    expect(backoffMs(3, null)).toBe(400);
    expect(backoffMs(10, null)).toBe(2_000);
  });

  test("a hostile huge Retry-After is capped so retries stay bounded", () => {
    expect(backoffMs(0, "86400")).toBe(2_000);
  });
});

describe("transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried and then succeeds`, async () => {
      const mock = serve((_request, index) =>
        index < 2 ? new Response("upstream", { status }) : jsonResponse({ streams: [] })
      );

      const res = await clientFor(mock, { maxRetries: 2 }).listStreams({});

      expect(res.streams).toEqual([]);
      expect(mock.requests).toHaveLength(3);
    });
  }

  test("500 is retried too while 400 fails fast", async () => {
    const retrying = serve((_request, index) =>
      index === 0 ? new Response("boom", { status: 500 }) : jsonResponse({ streams: [] })
    );
    await clientFor(retrying).listStreams({});
    expect(retrying.requests).toHaveLength(2);
    retrying.stop();
    server = null;

    const failing = serve(() => jsonResponse({ message: "bad" }, 400));
    await expect(clientFor(failing).listStreams({})).rejects.toBeInstanceOf(IvsApiError);
    expect(failing.requests).toHaveLength(1);
  });

  test("a socket failure is retried and surfaces the last error", async () => {
    let calls = 0;
    const client = new IvsClient({
      baseUrl: "http://127.0.0.1:1",
      maxRetries: 1,
      fetch: (async () => {
        calls += 1;
        throw new Error("connection reset");
      }) as unknown as typeof globalThis.fetch,
    });

    await expect(client.getChannel({ arn: CHANNEL_ARN })).rejects.toThrow(/connection reset/);
    expect(calls).toBe(2);
  });
});

describe("timeouts and aborts", () => {
  test("a hanging response aborts on the configured timeout", async () => {
    const mock = serve(() => hang());
    const client = clientFor(mock, { timeoutMs: 20, maxRetries: 0 });
    const started = Date.now();

    await expect(client.getStream({ channelArn: CHANNEL_ARN })).rejects.toThrow(/timed out/);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("an external abort stops the request immediately", async () => {
    const mock = serve(() => hang());
    const controller = new AbortController();
    const client = clientFor(mock, { maxRetries: 0 });
    const pending = client.getStream({ channelArn: CHANNEL_ARN }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);

    await expect(pending).rejects.toThrow();
  });

  test("an already-aborted signal never reaches the network", async () => {
    const mock = serve(() => jsonResponse({}));
    const controller = new AbortController();
    controller.abort();

    await expect(
      clientFor(mock).getChannel({ arn: CHANNEL_ARN }, { signal: controller.signal })
    ).rejects.toThrow(/aborted/);
    expect(mock.requests).toHaveLength(0);
  });
});

describe("malformed and empty payloads", () => {
  test("truncated JSON from a 200 is rejected instead of half-parsed", async () => {
    const mock = serve(
      () =>
        new Response('{"channel": {"arn": "arn:aws', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );

    await expect(clientFor(mock).getChannel({ arn: CHANNEL_ARN })).rejects.toThrow(/Malformed/);
  });

  test("an empty 204 body decodes to undefined", async () => {
    const mock = serve(() => new Response(null, { status: 204 }));

    const res = await clientFor(mock).deleteChannel({ arn: CHANNEL_ARN });

    expect(res).toBeUndefined();
    expect(requestAt(mock.requests, 0).method).toBe("POST");
  });

  test("plain-text error bodies are surfaced verbatim on the error", async () => {
    const mock = serve(() => new Response("internal failure", { status: 403 }));

    let caught: unknown;
    try {
      await clientFor(mock).stopStream({ channelArn: CHANNEL_ARN });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(IvsApiError);
    expect((caught as IvsApiError).body).toBe("internal failure");
  });

  test("a JSON body served as text is still parsed", async () => {
    const mock = serve(
      () =>
        new Response('{"tags":{"team":"obs"}}', {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        })
    );

    const res = await clientFor(mock).listTagsForResource(RESOURCE_ARN);

    expect(res.tags.team).toBe("obs");
  });
});
