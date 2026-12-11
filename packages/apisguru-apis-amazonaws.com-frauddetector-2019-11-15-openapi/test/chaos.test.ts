import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  FraudDetectorApiError,
  FraudDetectorClient,
  TARGET_HEADER,
  TARGET_PREFIX,
} from "../src/client";
import { StatefulMockServer, jsonScenario } from "./mock-server";

let server: StatefulMockServer;
let baseUrl: string;

beforeEach(async () => {
  server = new StatefulMockServer();
  baseUrl = await server.start();
});

afterEach(async () => {
  await server.stop();
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}) {
  return new FraudDetectorClient({
    baseUrl,
    fetch: globalThis.fetch,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 2_000,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

async function caught(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to fail, but it succeeded");
}

interface LabelPayload {
  labels?: { name?: string }[];
}

interface TokenPayload {
  nextToken?: string;
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and succeeds", async () => {
    server.enqueue(
      { status: 429, body: '{"__type":"ThrottlingException"}', headers: { "Retry-After": "0" } },
      jsonScenario({ labels: [{ name: "fraud" }] })
    );
    const res = (await client().getLabels()) as LabelPayload;
    expect(res.labels?.[0]?.name).toBe("fraud");
    expect(server.hits).toBe(2);
  });

  test("exhausts retries on persistent 429 and reports the status", async () => {
    server.setFallback({ status: 429, body: '{"__type":"ThrottlingException"}' });
    const error = await caught(() => client({ maxRetries: 1 }).getLabels());
    expect(error).toBeInstanceOf(FraudDetectorApiError);
    expect((error as FraudDetectorApiError).status).toBe(429);
    expect((error as FraudDetectorApiError).code).toBe("ThrottlingException");
    expect(server.hits).toBe(2);
  });

  test("honours a numeric Retry-After", async () => {
    server.enqueue(
      { status: 429, body: "", headers: { "Retry-After": "1" } },
      jsonScenario({ variables: [] })
    );
    const started = Date.now();
    await client().getVariables();
    expect(server.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("backs off exponentially when Retry-After is absent", async () => {
    server.enqueue({ status: 429, body: "" }, { status: 429, body: "" }, jsonScenario({ models: [] }));
    const res = await client({ baseDelayMs: 5 }).getModels();
    expect(res).toEqual({ models: [] });
    expect(server.hits).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} and then succeeds`, async () => {
      server.enqueue({ status, body: "upstream" }, jsonScenario({ outcomes: [{ name: "ok" }] }));
      const res = await client().getOutcomes();
      expect(res.outcomes?.[0]?.name).toBe("ok");
      expect(server.hits).toBe(2);
    });
  }

  test("gives up after maxRetries on a 503 storm", async () => {
    server.setFallback({ status: 503, body: "" });
    const error = await caught(() => client({ maxRetries: 3 }).getEntityTypes());
    expect(error).toBeInstanceOf(FraudDetectorApiError);
    expect((error as FraudDetectorApiError).status).toBe(503);
    expect(server.hits).toBe(4);
  });

  test("does not retry a non-retryable 400", async () => {
    server.setFallback(jsonScenario({ __type: "ValidationException", message: "bad" }, 400));
    const error = await caught(() => client({ maxRetries: 3 }).getEntityTypes());
    expect((error as FraudDetectorApiError).status).toBe(400);
    expect(server.hits).toBe(1);
  });

  test("retries a network failure and recovers", async () => {
    let calls = 0;
    const flaky = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new Error("socket hang up"));
      }
      return globalThis.fetch(input, init);
    };
    const flakyClient = new FraudDetectorClient({ baseUrl, fetch: flaky, maxRetries: 2 });
    server.setFallback(jsonScenario({ eventTypes: [] }));
    await flakyClient.getEventTypes();
    expect(calls).toBe(2);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns malformed JSON as raw text instead of throwing", async () => {
    server.setFallback({ status: 200, body: '{"detectors": [' });
    const res = await client().request("GetDetectors");
    expect(typeof res).toBe("string");
  });

  test("surfaces the raw body of a malformed 500", async () => {
    server.setFallback({ status: 500, body: "<html>oops</html>" });
    const error = await caught(() => client({ maxRetries: 0 }).getDetectors());
    expect((error as FraudDetectorApiError).status).toBe(500);
    expect((error as FraudDetectorApiError).body).toBe("<html>oops</html>");
  });

  test("maps an empty 204 to an empty object", async () => {
    server.setFallback({ status: 204, headers: {} });
    const res = await client().deleteOutcome({ name: "o" });
    expect(res).toEqual({});
  });

  test("maps an empty 200 body to an empty object", async () => {
    server.setFallback({ status: 200, body: "", headers: {} });
    const res = await client().putOutcome({ name: "o" });
    expect(res).toEqual({});
  });

  test("keeps a JSON null body as an empty object", async () => {
    server.setFallback({ status: 200, body: "null" });
    const res = await client().putLabel({ name: "l" });
    expect(res).toEqual({});
  });

  test("decodes an error body without a __type into an HTTP code", async () => {
    server.setFallback(jsonScenario({ message: "nope" }, 409));
    const error = await caught(() => client({ maxRetries: 0 }).putLabel({ name: "l" }));
    expect((error as FraudDetectorApiError).code).toBe("HTTP_409");
  });

  test("strips the namespace prefix from a __type", async () => {
    server.setFallback(jsonScenario({ __type: "com.amazonaws.fd#ResourceNotFoundException" }, 404));
    const error = await caught(() => client({ maxRetries: 0 }).getEvent({ eventId: "e" }));
    expect((error as FraudDetectorApiError).code).toBe("ResourceNotFoundException");
  });
});

describe("chaos: request shape", () => {
  test("sends the AWS JSON target header and content type on every attempt", async () => {
    server.enqueue({ status: 503, body: "" }, jsonScenario({}));
    await client().getRules({ detectorId: "d" });
    expect(server.hits).toBe(2);
    for (const request of server.requests) {
      expect(request.headers.get(TARGET_HEADER)).toBe(`${TARGET_PREFIX}.GetRules`);
      expect(request.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
      expect(request.method).toBe("POST");
      expect(JSON.parse(request.body)).toEqual({ detectorId: "d" });
    }
  });

  test("paginates query parameters while keeping the body intact", async () => {
    server.setFallback(jsonScenario({ nextToken: "t2" }));
    const res = (await client().getVariables({ maxResults: 2, nextToken: "t1" })) as TokenPayload;
    expect(res.nextToken).toBe("t2");
    const request = server.at(0);
    expect(request?.url).toContain("maxResults=2");
    expect(request?.url).toContain("nextToken=t1");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ maxResults: 2, nextToken: "t1" });
  });

  test("a concurrent burst hits the mock once per request", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const api = client();
    await Promise.all([
      api.getLabels(),
      api.getOutcomes(),
      api.getModels(),
      api.getVariables(),
      api.getEntityTypes(),
    ]);
    expect(server.hits).toBe(5);
  });
});
