import { afterEach, describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  type CloudFrontClientConfig,
} from "../src/client";

interface RequestRecord {
  method: string;
  url: string;
  authorization: string | null;
  contentType: string | null;
  body: string | undefined;
}

interface MockState {
  requests: RequestRecord[];
}

type MockHandler = (request: Request, state: MockState) => Response | Promise<Response>;

interface MockServer {
  baseUrl: string;
  state: MockState;
  count: () => number;
}

const liveServers: Array<ReturnType<typeof Bun.serve>> = [];

afterEach(() => {
  while (liveServers.length > 0) {
    liveServers.pop()?.stop(true);
  }
});

function startMock(handler: MockHandler): MockServer {
  const requests: RequestRecord[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      requests.push({
        method: request.method,
        url: request.url,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: request.body === null ? undefined : await request.text(),
      });
      return handler(request, { requests });
    },
  });
  liveServers.push(server);
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    state: { requests },
    count: () => requests.length,
  };
}

function clientFor(mock: MockServer, overrides: Partial<CloudFrontClientConfig> = {}): CloudFrontClient {
  return new CloudFrontClient({
    baseUrl: mock.baseUrl,
    maxRetries: 2,
    timeoutMs: 2000,
    ...overrides,
  });
}

function requestAt(mock: MockServer, index: number): RequestRecord {
  const record = mock.state.requests[index];
  if (record === undefined) {
    throw new Error(`no request recorded at index ${index}`);
  }
  return record;
}

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

async function capture(pending: Promise<unknown>): Promise<unknown> {
  try {
    return await pending;
  } catch (error) {
    return error;
  }
}

describe("chaos: rate limiting and transient outages", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    let hits = 0;
    const mock = startMock(() => {
      hits += 1;
      if (hits === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<Distribution/>");
    });

    expect(await clientFor(mock).getDistribution("E1")).toBe("<Distribution/>");
    expect(mock.count()).toBe(2);
  });

  test("throws CloudFrontApiError when 429 persists past the retry budget", async () => {
    const mock = startMock(
      () => new Response("throttled", { status: 429, headers: { "Retry-After": "0" } })
    );

    const caught = await capture(clientFor(mock, { maxRetries: 2 }).getDistribution("E1"));

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).status).toBe(429);
    expect((caught as CloudFrontApiError).body).toBe("throttled");
    expect(mock.count()).toBe(3);
  });

  test("honors a numeric Retry-After before retrying", async () => {
    let hits = 0;
    const mock = startMock(() => {
      hits += 1;
      if (hits === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "1" } });
      }
      return xml("<Distribution/>");
    });

    const started = Date.now();
    await clientFor(mock, { maxRetries: 1 }).getDistribution("E1");
    const elapsed = Date.now() - started;

    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(2500);
  });

  test("falls back to exponential backoff when Retry-After is not numeric", async () => {
    let hits = 0;
    const mock = startMock(() => {
      hits += 1;
      if (hits === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "later" } });
      }
      return xml("<Distribution/>");
    });

    const started = Date.now();
    await clientFor(mock, { maxRetries: 1 }).getDistribution("E1");

    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(mock.count()).toBe(2);
  });

  for (const status of [500, 502, 503, 504]) {
    test(`retries a ${status} transient failure and then succeeds`, async () => {
      let hits = 0;
      const mock = startMock(() => {
        hits += 1;
        if (hits === 1) {
          return new Response("transient", { status, headers: { "Retry-After": "0" } });
        }
        return xml("<Distribution/>");
      });

      expect(await clientFor(mock).getDistribution("E1")).toBe("<Distribution/>");
      expect(mock.count()).toBe(2);
    });
  }

  test("survives a mixed stateful sequence of throttling and outages", async () => {
    const script = [429, 429, 503, 200];
    let index = 0;
    const mock = startMock(() => {
      const status = script[index] ?? 200;
      index += 1;
      if (status === 200) {
        return xml("<Distribution/>");
      }
      return new Response("transient", { status, headers: { "Retry-After": "0" } });
    });

    expect(await clientFor(mock, { maxRetries: 3 }).getDistribution("E1")).toBe("<Distribution/>");
    expect(mock.count()).toBe(4);
  });

  test("does not retry a non-retryable 400", async () => {
    const mock = startMock(() => new Response("<Error>bad request</Error>", { status: 400 }));

    const caught = await capture(clientFor(mock).getDistribution("E1"));

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).status).toBe(400);
    expect(mock.count()).toBe(1);
  });

  test("retries a POST without losing the body or content type", async () => {
    let hits = 0;
    const mock = startMock(() => {
      hits += 1;
      if (hits === 1) {
        return new Response("unavailable", { status: 503, headers: { "Retry-After": "0" } });
      }
      return xml("<Distribution/>", 201);
    });

    await clientFor(mock).createDistribution("<DistributionConfig/>");

    expect(mock.count()).toBe(2);
    expect(requestAt(mock, 0).body).toBe("<DistributionConfig/>");
    expect(requestAt(mock, 1).body).toBe("<DistributionConfig/>");
    expect(requestAt(mock, 1).method).toBe("POST");
    expect(requestAt(mock, 1).contentType).toBe("text/xml");
  });
});

describe("chaos: timeouts, aborts and broken responses", () => {
  test("aborts a hanging response after the configured timeout", async () => {
    const mock = startMock(() => new Promise<Response>(() => {}));

    const caught = await capture(
      clientFor(mock, { timeoutMs: 10, maxRetries: 0 }).getDistribution("E1")
    );

    expect(caught).toBeInstanceOf(Error);
    expect(String((caught as Error).message)).toContain("failed");
  });

  test("retries after a timeout and then succeeds", async () => {
    let hits = 0;
    const mock = startMock(() => {
      hits += 1;
      if (hits === 1) {
        return new Promise<Response>(() => {});
      }
      return xml("<Distribution/>");
    });

    expect(await clientFor(mock, { timeoutMs: 10, maxRetries: 1 }).getDistribution("E1")).toBe(
      "<Distribution/>"
    );
    expect(mock.count()).toBe(2);
  });

  test("an external abort cancels the in-flight request", async () => {
    const mock = startMock(() => new Promise<Response>(() => {}));
    const controller = new AbortController();
    const client = clientFor(mock, { maxRetries: 0, signal: controller.signal, timeoutMs: 5000 });

    const pending = client.getDistribution("E1");
    setTimeout(() => controller.abort(), 10);

    expect(await capture(pending)).toBeInstanceOf(Error);
    expect(mock.count()).toBe(1);
  });

  test("returns a malformed JSON body verbatim", async () => {
    const mock = startMock(
      () => new Response('{"Distribution":', { status: 200, headers: { "Content-Type": "application/json" } })
    );

    const text = await clientFor(mock).getDistribution("E1");

    expect(text).toBe('{"Distribution":');
    expect(() => JSON.parse(text)).toThrow();
  });

  test("keeps a malformed error body on CloudFrontApiError", async () => {
    const mock = startMock(() => new Response("<Error><Message>oops", { status: 400 }));

    const caught = await capture(clientFor(mock).getDistribution("E1"));

    expect(caught).toBeInstanceOf(CloudFrontApiError);
    expect((caught as CloudFrontApiError).body).toBe("<Error><Message>oops");
    expect(mock.count()).toBe(1);
  });

  test("returns an empty string for a 204 response", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));

    expect(await clientFor(mock).deleteDistribution("E1")).toBe("");
    expect(mock.count()).toBe(1);
    expect(requestAt(mock, 0).method).toBe("DELETE");
  });

  test("retries a truncated response stream and then fails", async () => {
    const encoder = new TextEncoder();
    const mock = startMock(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode("<Distribution>"));
              controller.error(new Error("stream truncated"));
            },
          })
        )
    );

    const caught = await capture(clientFor(mock, { maxRetries: 1 }).getDistribution("E1"));

    expect(caught).toBeInstanceOf(Error);
    expect(mock.count()).toBe(2);
  });

  test("returns the full body when the stream completes", async () => {
    const encoder = new TextEncoder();
    const mock = startMock(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode("<Distribution>"));
              controller.enqueue(encoder.encode("</Distribution>"));
              controller.close();
            },
          })
        )
    );

    expect(await clientFor(mock).getDistribution("E1")).toBe("<Distribution></Distribution>");
  });
});
