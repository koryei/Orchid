import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationAutoScalingClient,
  JSON_CONTENT_TYPE,
  type ClientOptions,
} from "../src/client";

interface Recorded {
  target: string | null;
  body: string;
  url: string;
}

type Handler = (request: Request, hit: number) => Response | Promise<Response>;

interface Harness {
  baseUrl: string;
  hits: Recorded[];
}

/** Runs `body` against a stateful local mock server that changes per request. */
async function withServer(handler: Handler, body: (harness: Harness) => Promise<void>): Promise<void> {
  const hits: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const text = await request.text();
      hits.push({ target: request.headers.get("X-Amz-Target"), body: text, url: request.url });
      return handler(request, hits.length);
    },
  });
  try {
    await body({ baseUrl: `http://127.0.0.1:${server.port}`, hits });
  } finally {
    server.stop(true);
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": JSON_CONTENT_TYPE, ...headers },
  });
}

/** A response that never arrives, modelling a hung upstream. */
function hang(): Promise<Response> {
  return new Promise<Response>(() => undefined);
}

function clientFor(
  baseUrl: string,
  options: Partial<ClientOptions> = {}
): ApplicationAutoScalingClient {
  return new ApplicationAutoScalingClient({
    baseUrl,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...options,
  });
}

async function failure(pending: Promise<unknown>): Promise<unknown> {
  try {
    await pending;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to reject");
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

describe("chaos: rate limiting and Retry-After backoff", () => {
  test("429 with Retry-After is retried once and then succeeds", async () => {
    await withServer(
      (_request, hit) => (hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Tags: {} })),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl);
        const result = await client.listTagsForResource({ ResourceARN: targetArn });
        expect(result).toEqual({ Tags: {} });
        expect(hits).toHaveLength(2);
        expect(hits[0]?.target).toBe("AnyScaleFrontendService.ListTagsForResource");
        expect(hits[1]?.target).toBe("AnyScaleFrontendService.ListTagsForResource");
        expect(hits[0]?.body).toBe(hits[1]?.body);
      }
    );
  });

  test("a 429 storm is absorbed while retries remain", async () => {
    await withServer(
      (_request, hit) =>
        hit <= 3 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ ScalableTargets: [] }),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl, { maxRetries: 3 });
        const result = await client.describeScalableTargets({ ServiceNamespace: "ecs" });
        expect(result).toEqual({ ScalableTargets: [] });
        expect(hits).toHaveLength(4);
      }
    );
  });

  test("a numeric Retry-After is honoured before the retry", async () => {
    await withServer(
      (_request, hit) => (hit === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({})),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl);
        const started = Date.now();
        await client.describeScheduledActions({ ServiceNamespace: "ecs" });
        expect(Date.now() - started).toBeGreaterThanOrEqual(900);
        expect(hits).toHaveLength(2);
      }
    );
  });

  test("an HTTP-date Retry-After falls back to exponential backoff", async () => {
    await withServer(
      (_request, hit) =>
        hit === 1
          ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
          : json({}),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl);
        await client.describeScalingActivities({ ServiceNamespace: "ecs" });
        expect(hits).toHaveLength(2);
      }
    );
  });

  test("an exhausted 429 surfaces an ApiError with the parsed body", async () => {
    await withServer(
      () => json({ message: "throttled" }, 429, { "Retry-After": "0" }),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl, { maxRetries: 1 });
        const error = await failure(client.describeScalableTargets({ ServiceNamespace: "ecs" }));
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.message).toBe("throttled");
          expect(error.body).toEqual({ message: "throttled" });
        }
        expect(hits).toHaveLength(2);
      }
    );
  });
});

describe("chaos: transient upstream outages", () => {
  for (const status of [502, 503, 504, 500]) {
    test(`${status} is retried and then succeeds`, async () => {
      await withServer(
        (_request, hit) => (hit === 1 ? json({ message: "upstream" }, status) : json({ Tags: { a: "b" } })),
        async ({ baseUrl, hits }) => {
          const client = clientFor(baseUrl);
          const result = await client.listTagsForResource({ ResourceARN: targetArn });
          expect(result).toEqual({ Tags: { a: "b" } });
          expect(hits).toHaveLength(2);
        }
      );
    });
  }

  test("a persistent 502 keeps its status, its body and a usable message", async () => {
    await withServer(
      () => new Response("upstream unavailable", { status: 502 }),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl, { maxRetries: 1 });
        const error = await failure(client.describeScalingPolicies({ ServiceNamespace: "rds" }));
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(502);
          expect(error.body).toBe("upstream unavailable");
          expect(error.message).toContain("502");
          expect(error.message).toContain("DescribeScalingPolicies");
        }
        expect(hits).toHaveLength(2);
      }
    );
  });

  test("a persistent 503 with a JSON body surfaces the AWS message", async () => {
    await withServer(
      () => json({ Message: "service unavailable" }, 503),
      async ({ baseUrl }) => {
        const client = clientFor(baseUrl, { maxRetries: 0 });
        const error = await failure(client.describeScalingPolicies({ ServiceNamespace: "rds" }));
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(503);
          expect(error.message).toBe("service unavailable");
        }
      }
    );
  });

  test("a 400 is never retried", async () => {
    await withServer(
      () => json({ message: "bad request" }, 400),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl);
        const error = await failure(client.describeScalableTargets({ ServiceNamespace: "ecs" }));
        expect(error instanceof ApiError).toBe(true);
        expect(hits).toHaveLength(1);
      }
    );
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected as an ApiError", async () => {
    await withServer(
      () => new Response("{not-json", { status: 200 }),
      async ({ baseUrl }) => {
        const client = clientFor(baseUrl, { maxRetries: 0 });
        const error = await failure(client.describeScalableTargets({ ServiceNamespace: "ecs" }));
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
        }
      }
    );
  });

  test("malformed JSON on a retryable error keeps the raw text", async () => {
    await withServer(
      () => new Response("{oops", { status: 503 }),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl, { maxRetries: 1 });
        const error = await failure(client.describeScalableTargets({ ServiceNamespace: "ecs" }));
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(503);
          expect(error.body).toBe("{oops");
        }
        expect(hits).toHaveLength(2);
      }
    );
  });

  test("an empty 204 resolves to an empty object", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async ({ baseUrl }) => {
        const client = clientFor(baseUrl);
        await expect(
          client.tagResource({ ResourceARN: targetArn, Tags: { team: "core" } })
        ).resolves.toEqual({});
      }
    );
  });

  test("an empty 200 body resolves to an empty object", async () => {
    await withServer(
      () => new Response("", { status: 200 }),
      async ({ baseUrl }) => {
        const client = clientFor(baseUrl);
        await expect(client.deregisterScalableTarget({
          ServiceNamespace: "ecs",
          ResourceId: "service/default/web-app",
          ScalableDimension: "ecs:service:DesiredCount",
        })).resolves.toEqual({});
      }
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hung request is bounded by the per-attempt timeout", async () => {
    await withServer(hang, async ({ baseUrl, hits }) => {
      const client = clientFor(baseUrl, { timeoutMs: 40, maxRetries: 0 });
      const error = await failure(client.describeScalableTargets({ ServiceNamespace: "ecs" }));
      expect(messageOf(error).toLowerCase()).toContain("abort");
      expect(hits).toHaveLength(1);
    });
  });

  test("a timeout is retried and a later attempt succeeds", async () => {
    await withServer(
      (_request, hit) => (hit === 1 ? hang() : json({ ScalableTargets: [] })),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl, { timeoutMs: 40, maxRetries: 1, baseDelayMs: 1 });
        const result = await client.describeScalableTargets({ ServiceNamespace: "ecs" });
        expect(result).toEqual({ ScalableTargets: [] });
        expect(hits).toHaveLength(2);
      }
    );
  });

  test("a caller abort during a hung request stops further attempts", async () => {
    await withServer(hang, async ({ baseUrl, hits }) => {
      const controller = new AbortController();
      const client = clientFor(baseUrl, { timeoutMs: 5_000, maxRetries: 2 });
      const pending = client.describeScalableTargets({
        ServiceNamespace: "ecs",
        signal: controller.signal,
      });
      setTimeout(() => controller.abort(), 20);
      const error = await failure(pending);
      expect(messageOf(error).toLowerCase()).toContain("abort");
      expect(hits).toHaveLength(1);
    });
  });

  test("an already aborted signal sends nothing", async () => {
    await withServer(
      () => json({}),
      async ({ baseUrl, hits }) => {
        const controller = new AbortController();
        controller.abort();
        const client = clientFor(baseUrl);
        const error = await failure(
          client.describeScalableTargets({ ServiceNamespace: "ecs", signal: controller.signal })
        );
        expect(messageOf(error).toLowerCase()).toContain("abort");
        expect(hits).toHaveLength(0);
      }
    );
  });
});

describe("chaos: concurrent state", () => {
  test("concurrent calls each receive their own stateful response", async () => {
    await withServer(
      (_request, hit) => json({ Seq: hit }),
      async ({ baseUrl, hits }) => {
        const client = clientFor(baseUrl);
        const results = await Promise.all(
          Array.from({ length: 5 }, () =>
            client.call<{ Seq: number }>("DescribeScalableTargets", { ServiceNamespace: "ecs" })
          )
        );
        expect(results.map((entry) => entry.Seq).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
        expect(hits).toHaveLength(5);
      }
    );
  });
});
