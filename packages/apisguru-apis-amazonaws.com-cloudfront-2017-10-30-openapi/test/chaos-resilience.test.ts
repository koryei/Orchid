import { describe, expect, test } from "bun:test";
import { CloudFrontApiError, CloudFrontClient } from "../src/client";
import { type ChaosServer, type MockHandler, hang, startChaosServer } from "./chaos-mock";

async function withServer(
  run: (server: ChaosServer) => Promise<void>,
  handler?: MockHandler
): Promise<void> {
  const server = startChaosServer(handler);
  try {
    await run(server);
  } finally {
    await server.stop();
  }
}

function clientFor(
  server: ChaosServer,
  overrides: Partial<ConstructorParameters<typeof CloudFrontClient>[0]> = {}
): CloudFrontClient {
  return new CloudFrontClient({ baseUrl: server.url, maxRetries: 2, timeoutMs: 2_000, ...overrides });
}

describe("chaos: rate limits and transient outages", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) =>
        index === 0 ? new Response("slow down", { status: 429, headers: { "Retry-After": "0" } }) : undefined
      );
      const client = clientFor(server);

      const body = await client.getDistribution("EDFDVBD632BHDS5");

      expect(body).toBe("<Ok/>");
      expect(server.requestCount()).toBe(2);
      expect(server.lastRequest().method).toBe("GET");
    });
  }, 10_000);

  test("waits for the Retry-After delay before retrying a 429", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) =>
        index === 0 ? new Response("slow down", { status: 429, headers: { "Retry-After": "1" } }) : undefined
      );
      const client = clientFor(server, { maxRetries: 1 });

      const started = Date.now();
      await client.listDistributions();
      const elapsed = Date.now() - started;

      expect(elapsed).toBeGreaterThanOrEqual(900);
      expect(server.requestCount()).toBe(2);
    });
  }, 10_000);

  test("survives a 502, 503 and 504 sequence before the real response", async () => {
    await withServer(async (server) => {
      const statuses = [502, 503, 504];
      server.setHandler((_request, index) => {
        const status = statuses[index];
        return status === undefined ? undefined : new Response(`outage ${status}`, { status });
      });
      const client = clientFor(server, { maxRetries: 3 });

      const body = await client.getDistribution("E1");

      expect(body).toBe("<Ok/>");
      expect(server.requestCount()).toBe(4);
    });
  }, 10_000);

  test("surfaces the last CloudFrontApiError once retries are exhausted", async () => {
    await withServer(async (server) => {
      server.setHandler(() => new Response("<Error><Message>unavailable</Message></Error>", { status: 504 }));
      const client = clientFor(server, { maxRetries: 1 });

      const error = await client.getDistribution("E1").catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(CloudFrontApiError);
      expect((error as CloudFrontApiError).status).toBe(504);
      expect((error as CloudFrontApiError).body).toContain("unavailable");
      expect(server.requestCount()).toBe(2);
    });
  }, 10_000);

  test("does not retry a non-retryable 403", async () => {
    await withServer(async (server) => {
      server.setHandler(() => new Response("<Error><Message>denied</Message></Error>", { status: 403 }));
      const client = clientFor(server);

      await expect(client.getPublicKey("K1")).rejects.toBeInstanceOf(CloudFrontApiError);
      expect(server.requestCount()).toBe(1);
    });
  }, 10_000);

  test("keeps the If-Match header and XML content type across a retry", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) => (index === 0 ? new Response("busy", { status: 503 }) : undefined));
      const client = clientFor(server, { maxRetries: 1 });

      await client.updateDistribution("E1", "<DistributionConfig/>", "E2QWRUHAPOMQZL");

      expect(server.requestCount()).toBe(2);
      for (const request of server.requests) {
        expect(request.method).toBe("PUT");
        expect(request.path).toBe("/2017-10-30/distribution/E1/config");
        expect(request.headers.get("If-Match")).toBe("E2QWRUHAPOMQZL");
        expect(request.headers.get("Content-Type")).toBe("text/xml");
        expect(request.body).toBe("<DistributionConfig/>");
      }
    });
  }, 10_000);
});

describe("chaos: broken responses", () => {
  test("returns a malformed JSON body verbatim instead of throwing", async () => {
    await withServer(async (server) => {
      server.setHandler(
        () => new Response('{"Distribution": ', { status: 200, headers: { "Content-Type": "application/json" } })
      );
      const client = clientFor(server);

      const body = await client.getDistribution("E1");

      expect(body).toBe('{"Distribution": ');
    });
  }, 10_000);

  test("returns an empty string for a 204 with no body", async () => {
    await withServer(async (server) => {
      server.setHandler(() => new Response(null, { status: 204 }));
      const client = clientFor(server);

      const body = await client.deleteDistribution("E1", "ETAG");

      expect(body).toBe("");
      expect(server.requestCount()).toBe(1);
    });
  }, 10_000);

  test("keeps a truncated XML error body intact and does not retry a 400", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) =>
        index === 0 ? new Response("<ErrorResponse><Message>trunc", { status: 400 }) : undefined
      );
      const client = clientFor(server, { maxRetries: 1 });

      const error = await client.getStreamingDistribution("S1").catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(CloudFrontApiError);
      expect((error as CloudFrontApiError).body).toBe("<ErrorResponse><Message>trunc");
      expect(server.requestCount()).toBe(1);
    });
  }, 10_000);

  test("an oversized error body is passed through without truncation", async () => {
    await withServer(async (server) => {
      const padding = "x".repeat(20_000);
      server.setHandler(() => new Response(`<Error><Message>${padding}</Message></Error>`, { status: 400 }));
      const client = clientFor(server, { maxRetries: 0 });

      const error = await client.getDistribution("E1").catch((caught: unknown) => caught);

      expect((error as CloudFrontApiError).body.length).toBeGreaterThan(20_000);
    });
  }, 10_000);
});

describe("chaos: timeouts and aborts", () => {
  test("times out a hanging server and rejects", async () => {
    await withServer(async (server) => {
      server.setHandler(() => hang());
      const client = clientFor(server, { timeoutMs: 25, maxRetries: 0 });

      const started = Date.now();
      await expect(client.getDistribution("E1")).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(2_000);
    });
  }, 10_000);

  test("retries after a timeout and succeeds on the next attempt", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) => (index === 0 ? hang() : undefined));
      const client = clientFor(server, { timeoutMs: 25, maxRetries: 1 });

      const body = await client.getDistribution("E1");

      expect(body).toBe("<Ok/>");
      expect(server.requestCount()).toBe(2);
    });
  }, 10_000);

  test("aborts an in-flight request through an external signal", async () => {
    await withServer(async (server) => {
      server.setHandler(() => hang());
      const controller = new AbortController();
      const client = clientFor(server, { maxRetries: 0, signal: controller.signal });

      const pending = client.getDistribution("E1");
      setTimeout(() => controller.abort(), 20);

      await expect(pending).rejects.toThrow();
    });
  }, 10_000);
});

describe("chaos: stateful mock", () => {
  test("mutations made by earlier calls are visible to later ones", async () => {
    await withServer(async (server) => {
      const invalidations: string[] = [];
      server.setHandler((request) => {
        if (request.method === "POST") {
          const id = `inv-${invalidations.length + 1}`;
          invalidations.push(id);
          return new Response(`<Invalidation><Id>${id}</Id></Invalidation>`, { status: 201 });
        }
        return new Response(`<InvalidationList><Quantity>${invalidations.length}</Quantity></InvalidationList>`);
      });
      const client = clientFor(server);

      const first = await client.createInvalidation("D1", "<InvalidationBatch/>");
      const second = await client.createInvalidation("D1", "<InvalidationBatch/>");
      const list = await client.listInvalidations("D1");

      expect(first).toContain("inv-1");
      expect(second).toContain("inv-2");
      expect(list).toContain("<Quantity>2</Quantity>");
      expect(server.requestCount()).toBe(3);
      expect(server.requests[2]?.path).toBe("/2017-10-30/distribution/D1/invalidation");
    });
  }, 10_000);

  test("a per-request rate limiter drains under concurrent load", async () => {
    await withServer(async (server) => {
      let budget = 2;
      server.setHandler(() => {
        if (budget > 0) {
          budget -= 1;
          return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
        }
        return undefined;
      });
      const client = clientFor(server, { maxRetries: 3 });

      const results = await Promise.all([
        client.getDistribution("A"),
        client.getDistribution("B"),
        client.getDistribution("C"),
      ]);

      expect(results).toEqual(["<Ok/>", "<Ok/>", "<Ok/>"]);
      expect(server.requestCount()).toBe(5);
    });
  }, 10_000);

  test("query parameters and fragments survive a retry unchanged", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) => (index === 0 ? new Response("busy", { status: 502 }) : undefined));
      const client = clientFor(server, { maxRetries: 1 });
      const arn = "arn:aws:cloudfront::123456789012:distribution/E1";

      await client.tagResource(arn, "<Tags/>");

      expect(server.requestCount()).toBe(2);
      for (const request of server.requests) {
        expect(request.method).toBe("POST");
        expect(request.url).toContain("Operation=Tag");
        expect(request.url).toContain("Resource=arn%3Aaws%3Acloudfront");
      }
    });
  }, 10_000);
});
