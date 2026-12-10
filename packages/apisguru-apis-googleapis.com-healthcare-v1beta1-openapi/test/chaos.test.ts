import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HealthcareClient,
  createClient,
  parseRetryAfter,
  type FetchLike,
} from "../src/client.js";
import { callTool, createToolContext } from "../src/mcp.js";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly signal: AbortSignal | null | undefined;
}

type Handler = (request: RecordedRequest) => Response | Promise<Response>;

interface MockServer {
  readonly fetch: FetchLike;
  readonly requests: RecordedRequest[];
}

function createServer(handler: Handler): MockServer {
  const requests: RecordedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const request: RecordedRequest = {
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal,
    };
    requests.push(request);
    return handler(request);
  };
  return { fetch: fetchImpl, requests };
}

function at(requests: readonly RecordedRequest[], index: number): RecordedRequest {
  const found = requests[index];
  if (!found) throw new Error(`missing recorded request at index ${index}`);
  return found;
}

function json(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

/** Serves scripted responses in order, repeating the last one forever. */
function sequence(...steps: Array<Response | Handler>): Handler {
  let index = 0;
  return (request) => {
    const step = steps[Math.min(index, steps.length - 1)];
    index += 1;
    if (!step) return json({}, 200);
    return typeof step === "function" ? step(request) : step.clone();
  };
}

function hanging(request: RecordedRequest): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    request.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")));
  });
}

const BASE = "https://healthcare.test";
const DATASET_PARENT = "projects/p/locations/l";

describe("Retry-After parsing", () => {
  test("parses delta-seconds into milliseconds", () => {
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(" 1.5 ")).toBe(1500);
  });

  test("parses an HTTP-date into a bounded delay", () => {
    const target = Date.now() + 5000;
    const parsed = parseRetryAfter(new Date(target).toUTCString());
    expect(parsed).not.toBeNull();
    const delay = parsed ?? 0;
    expect(delay).toBeGreaterThan(3000);
    expect(delay).toBeLessThanOrEqual(5000);
  });

  test("returns null for absent or unparseable values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});

describe("429 rate limiting", () => {
  test("honours Retry-After and then succeeds", async () => {
    const server = createServer(
      sequence(
        json({ error: { code: 429 } }, 429, { "retry-after": "0" }),
        json({ datasets: [{ name: "d1" }] })
      )
    );
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const result = await client.datasetsList(DATASET_PARENT);
    expect(result.datasets).toEqual([{ name: "d1" }]);
    expect(server.requests.length).toBe(2);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const server = createServer(() => json({ error: { code: 429, message: "quota" } }, 429, { "retry-after": "0" }));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const failure = client.datasetsList(DATASET_PARENT);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(429);
      expect(apiError.body).toEqual({ error: { code: 429, message: "quota" } });
    }
    expect(server.requests.length).toBe(4);
  });

  test("caps a hostile Retry-After at maxDelayMs", async () => {
    const server = createServer(sequence(json({}, 429, { "retry-after": "120" }), json({ datasets: [] })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxDelayMs: 20 });
    const started = Date.now();
    await client.datasetsList(DATASET_PARENT);
    const elapsed = Date.now() - started;
    expect(server.requests.length).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(15);
    expect(elapsed).toBeLessThan(1000);
  });

  test("falls back to exponential backoff without Retry-After", async () => {
    const server = createServer(sequence(json({}, 429), json({}, 503), json({ datasets: [] })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    await client.datasetsList(DATASET_PARENT);
    expect(server.requests.length).toBe(3);
  });
});

describe("transient outages", () => {
  test("retries a 502 gateway failure", async () => {
    const server = createServer(sequence(json({}, 502), json({ locations: [] })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const result = await client.locationsList("projects/p");
    expect(result.locations).toEqual([]);
    expect(server.requests.length).toBe(2);
  });

  test("retries through a 503 then 504 window", async () => {
    const server = createServer(sequence(json({}, 503), json({}, 504), json({ name: "op" })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const operation = await client.operationsGet("projects/p/locations/l/datasets/d/operations/o");
    expect(operation.name).toBe("op");
    expect(server.requests.length).toBe(3);
  });

  test("retries a 500 server error", async () => {
    const server = createServer(sequence(json({}, 500), json({ name: "hl7" })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const store = await client.hl7V2StoresGetMetrics("projects/p/locations/l/datasets/d/hl7V2Stores/s");
    expect(store.name).toBe("hl7");
    expect(server.requests.length).toBe(2);
  });

  test("throws ApiError 504 after exhaustion", async () => {
    const server = createServer(() => json({ error: { code: 504 } }, 504));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toBeInstanceOf(ApiError);
    expect(server.requests.length).toBe(2);
  });

  test("retries a network failure and then succeeds", async () => {
    let failures = 0;
    const server = createServer(() => {
      if (failures === 0) {
        failures += 1;
        throw new Error("socket hang up");
      }
      return json({ datasets: [{ name: "after-flake" }] });
    });
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const result = await client.datasetsList(DATASET_PARENT);
    expect(result.datasets).toEqual([{ name: "after-flake" }]);
    expect(server.requests.length).toBe(2);
  });

  test("rethrows the network error once retries are exhausted", async () => {
    const server = createServer(() => {
      throw new Error("connection reset");
    });
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toThrow("connection reset");
    expect(server.requests.length).toBe(3);
  });

  test("replays method, body and query on every retry", async () => {
    const server = createServer(sequence(json({}, 503), json({ name: "store" })));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    await client.fhirStoresCreate(DATASET_PARENT, { name: "store" }, { fhirStoreId: "s1" });
    expect(server.requests.length).toBe(2);
    for (const request of server.requests) {
      expect(request.method).toBe("POST");
      expect(request.body).toBe(JSON.stringify({ name: "store" }));
      expect(new URL(request.url).searchParams.get("fhirStoreId")).toBe("s1");
      expect(request.headers.get("content-type")).toBe("application/json");
    }
  });
});

describe("timeouts and aborts", () => {
  test("rejects with a TimeoutError when the deadline elapses", async () => {
    const server = createServer(hanging);
    const client = createClient({
      baseUrl: BASE,
      fetch: server.fetch,
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    try {
      await client.datasetsList(DATASET_PARENT);
      throw new Error("expected a timeout");
    } catch (error) {
      expect((error as Error).name).toBe("TimeoutError");
    }
  });

  test("propagates a caller abort as AbortError", async () => {
    const server = createServer(hanging);
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, maxRetries: 0, timeoutMs: 5000 });
    const controller = new AbortController();
    const pending = client.messagesDelete("projects/p/messages/m", {}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    try {
      await pending;
      throw new Error("expected an abort");
    } catch (error) {
      expect((error as Error).name).toBe("AbortError");
    }
  });

  test("short-circuits when the caller signal is already aborted", async () => {
    const server = createServer(() => json({}));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const controller = new AbortController();
    controller.abort();
    await expect(client.messagesDelete("projects/p/messages/m", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(server.requests.length).toBe(0);
  });
});

describe("response edge cases", () => {
  test("returns raw text for malformed JSON", async () => {
    const server = createServer(() => new Response("{not json", { status: 200 }));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const result = await client.datasetsList(DATASET_PARENT);
    expect(result as unknown as string).toBe("{not json");
  });

  test("returns null for an empty 204 response", async () => {
    const server = createServer(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const result = await client.consentsDeleteRevision("projects/p/consents/c");
    expect(result).toBeNull();
  });

  test("returns null for an empty 204 delete", async () => {
    const server = createServer(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const result = await client.messagesDelete("projects/p/messages/m");
    expect(result).toBeNull();
    expect(at(server.requests, 0).method).toBe("DELETE");
  });

  test("parses a JSON payload with the standard query envelope", async () => {
    const server = createServer(() => json({ version: 3, bindings: [] }));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch });
    const policy = await client.iamGetPolicy("projects/p/datasets/d", {
      "options.requestedPolicyVersion": 3,
      prettyPrint: true,
    });
    expect(policy.version).toBe(3);
    const url = new URL(at(server.requests, 0).url);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });
});

describe("OAuth refresh races", () => {
  test("coalesces concurrent 401s into a single refresh", async () => {
    let validToken = "t1";
    let refreshes = 0;
    const server = createServer((request) =>
      request.headers.get("authorization") === `Bearer ${validToken}` ? json({ datasets: [] }) : json({}, 401)
    );
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        validToken = `t${refreshes + 1}`;
        return validToken;
      },
    });
    const results = await Promise.all([
      client.datasetsList(DATASET_PARENT),
      client.datasetsList(DATASET_PARENT),
      client.datasetsList(DATASET_PARENT),
      client.datasetsList(DATASET_PARENT),
      client.datasetsList(DATASET_PARENT),
      client.datasetsList(DATASET_PARENT),
    ]);
    expect(results.length).toBe(6);
    expect(refreshes).toBe(1);
    expect(client.accessToken).toBe("t2");
  });

  test("refreshes again once the previous refresh settled", async () => {
    let validToken = "t1";
    let refreshes = 0;
    const server = createServer((request) =>
      request.headers.get("authorization") === `Bearer ${validToken}` ? json({ datasets: [] }) : json({}, 401)
    );
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "t0",
      baseDelayMs: 1,
      refreshToken: () => {
        refreshes += 1;
        validToken = `t${refreshes + 1}`;
        return validToken;
      },
    });
    await client.datasetsList(DATASET_PARENT);
    expect(refreshes).toBe(1);
    validToken = "expired";
    await client.datasetsList(DATASET_PARENT);
    expect(refreshes).toBe(2);
  });

  test("propagates a refresh failure and clears the in-flight promise", async () => {
    const server = createServer(() => json({}, 401));
    let attempts = 0;
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh endpoint unavailable");
        return "fresh";
      },
    });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toThrow("refresh endpoint unavailable");
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toBeInstanceOf(ApiError);
    expect(attempts).toBe(2);
  });

  test("throws ApiError 401 when no refresher is configured", async () => {
    const server = createServer(() => json({ error: { code: 401 } }, 401));
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, token: "stale" });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toBeInstanceOf(ApiError);
    expect(server.requests.length).toBe(1);
  });

  test("stops after one refresh attempt per request", async () => {
    let refreshes = 0;
    const server = createServer(() => json({}, 401));
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: () => {
        refreshes += 1;
        return `t${refreshes}`;
      },
    });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toBeInstanceOf(ApiError);
    expect(refreshes).toBe(1);
    expect(server.requests.length).toBe(2);
  });

  test("rejects an empty refreshed token", async () => {
    const server = createServer(() => json({}, 401));
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: () => "",
    });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toThrow("empty token");
  });

  test("sends the refreshed bearer token on the retried request", async () => {
    const server = createServer(sequence(json({}, 401), json({ datasets: [] })));
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: () => "fresh",
    });
    await client.datasetsList(DATASET_PARENT);
    expect(at(server.requests, 0).headers.get("authorization")).toBe("Bearer stale");
    expect(at(server.requests, 1).headers.get("authorization")).toBe("Bearer fresh");
  });

  test("rejects refreshed tokens containing CRLF", async () => {
    const server = createServer(() => json({}, 401));
    const client = new HealthcareClient({
      baseUrl: BASE,
      fetch: server.fetch,
      token: "stale",
      baseDelayMs: 1,
      refreshToken: () => "fresh\r\nX-Evil: 1",
    });
    await expect(client.datasetsList(DATASET_PARENT)).rejects.toThrow("Unsafe characters");
  });
});

describe("stateful mock server", () => {
  function createStore(): MockServer {
    const datasets: Array<{ name: string; displayName: string }> = [];
    let flaky = 2;
    return createServer((request) => {
      const url = new URL(request.url);
      if (flaky > 0 && request.method === "GET") {
        flaky -= 1;
        return json({ error: { code: 503 } }, 503);
      }
      if (url.pathname.endsWith("/datasets") && request.method === "GET") {
        return json({ datasets, nextPageToken: datasets.length > 1 ? "page-2" : undefined });
      }
      if (url.pathname.endsWith("/datasets") && request.method === "POST") {
        const payload = JSON.parse(request.body ?? "{}") as { displayName?: string };
        const created = { name: `${url.pathname}/d${datasets.length + 1}`, displayName: payload.displayName ?? "" };
        datasets.push(created);
        return json(created);
      }
      if (request.method === "DELETE") {
        const removed = datasets.pop();
        if (!removed) return json({ error: { code: 404 } }, 404);
        return new Response(null, { status: 204 });
      }
      return json({ error: { code: 405 } }, 405);
    });
  }

  test("creates, lists and deletes against a stateful store", async () => {
    const server = createStore();
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const created = await client.datasetsCreate(DATASET_PARENT, { displayName: "first" }, { datasetId: "d1" });
    expect(created.displayName).toBe("first");
    const second = await client.datasetsCreate(DATASET_PARENT, { displayName: "second" });
    expect(second.name).toContain("/d2");
    const listed = await client.datasetsList(DATASET_PARENT);
    expect(listed.nextPageToken).toBe("page-2");
    expect((listed.datasets as unknown[]).length).toBe(2);
    const removed = await client.messagesDelete("projects/p/datasets/d2");
    expect(removed).toBeNull();
    const drained = await client.messagesDelete("projects/p/datasets/d1");
    expect(drained).toBeNull();
    await expect(client.messagesDelete("projects/p/datasets/missing")).rejects.toBeInstanceOf(ApiError);
  });

  test("rides out a flaky 503 window on the stateful store", async () => {
    const server = createStore();
    const client = createClient({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1, maxRetries: 3 });
    const listed = await client.datasetsList(DATASET_PARENT);
    expect(listed.datasets).toEqual([]);
    expect(server.requests.length).toBe(3);
  });
});

describe("MCP chaos integration", () => {
  test("retries through a tool handler", async () => {
    const server = createServer(sequence(json({}, 429, { "retry-after": "0" }), json({ name: "projects/p/locations" })));
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    const result = await callTool("healthcare_locationsList", { name: "projects/p" }, context);
    expect(result).toEqual({ name: "projects/p/locations" });
    expect(server.requests.length).toBe(2);
  });

  test("surfaces API errors from a tool handler", async () => {
    const server = createServer(() => json({ error: { code: 404, message: "missing" } }, 404));
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch, baseDelayMs: 1 });
    await expect(
      callTool("healthcare_messagesDelete", { name: "projects/p/messages/m" }, context)
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects tool input that fails the strict schema", async () => {
    const server = createServer(() => json({}));
    const context = createToolContext({ baseUrl: BASE, fetch: server.fetch });
    await expect(
      callTool("healthcare_datasetsList", { parent: DATASET_PARENT, unexpected: true }, context)
    ).rejects.toThrow();
    expect(server.requests.length).toBe(0);
  });
});
