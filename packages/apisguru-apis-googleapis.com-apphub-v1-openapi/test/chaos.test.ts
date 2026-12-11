import { describe, expect, it } from "bun:test";
import { ApiError, AppHubClient, createClient } from "../src/index";

const BASE = "https://apphub.example.test";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function failingFetch(message: string): typeof globalThis.fetch {
  return (async () => {
    throw new Error(message);
  }) as unknown as typeof globalThis.fetch;
}

/**
 * A fetch that never resolves until aborted, mirroring the platform: an
 * already-aborted signal rejects immediately instead of hanging.
 */
const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    const onAbort = (): void => reject(new DOMException("Aborted", "AbortError"));
    if (init?.signal?.aborted) {
      onAbort();
      return;
    }
    init?.signal?.addEventListener("abort", onAbort);
  })) as typeof globalThis.fetch;

const op = { name: "projects/p/locations/global/operations/op-1", done: true };

describe("chaos: rate limiting and transient outages", () => {
  it("backs off on 429 Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ locations: [{ locationId: "global" }] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const res = await client.listLocations({ name: "projects/p" });

    expect(res.locations?.[0]?.locationId).toBe("global");
    expect(calls).toHaveLength(2);
  });

  it("honours a numeric Retry-After in seconds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0.02" } })
        : jsonResponse(op),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const started = Date.now();

    const result = await client.cancelOperation({ name: "projects/p/locations/global/operations/op-1" });

    expect(result.done).toBe(true);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(5);
  });

  it("honours an HTTP-date Retry-After without waiting past the cap", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": past } }) : jsonResponse(op),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const started = Date.now();

    await client.cancelOperation({ name: "projects/p/locations/global/operations/op-1" });

    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  it("retries a 502 gateway failure", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("bad gateway", { status: 502 }) : jsonResponse({ applications: [] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const res = await client.listApplications({ parent: "projects/p/locations/global" });

    expect(res.applications).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("retries a 503 service unavailable", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 503 }) : jsonResponse({ services: [] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const res = await client.listServices({ parent: "projects/p/locations/global/applications/a1" });

    expect(res.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 504 }) : jsonResponse({ workloads: [] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const res = await client.listWorkloads({ parent: "projects/p/locations/global/applications/a1" });

    expect(res.workloads).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("gives up after maxRetries and surfaces the last status", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { message: "still down" } }), { status: 503 }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await client.listOperations({ name: "projects/p" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).message).toBe("still down");
    expect(calls).toHaveLength(3);
  });

  it("does not retry a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { message: "bad request" } }), { status: 400 }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect((error as ApiError).status).toBe(400);
    expect(calls).toHaveLength(1);
  });

  it("retries a transport failure and then succeeds", async () => {
    let attempts = 0;
    const flaky = (async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("ECONNRESET");
      return jsonResponse({ operations: [{ name: "op-1" }] });
    }) as unknown as typeof globalThis.fetch;
    const client = createClient({ baseUrl: BASE, fetch: flaky, baseDelayMs: 1 });

    const res = await client.listOperations({ name: "projects/p" });

    expect(res.operations?.[0]?.name).toBe("op-1");
    expect(attempts).toBe(2);
  });

  it("throws the transport error after exhausting retries", async () => {
    const client = createClient({
      baseUrl: BASE,
      fetch: failingFetch("socket hang up"),
      baseDelayMs: 1,
      maxRetries: 1,
    });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect((error as Error).message).toBe("socket hang up");
  });
});

describe("chaos: timeouts and aborts", () => {
  it("aborts a hung request at the configured timeout", async () => {
    const client = createClient({ baseUrl: BASE, fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect((error as Error).name).toBe("AbortError");
  });

  it("aborts a hung request on the per-call timeout override", async () => {
    const client = createClient({ baseUrl: BASE, fetch: hangingFetch, timeoutMs: 10_000, maxRetries: 0 });

    const error = await client
      .listApplications({ parent: "projects/p" }, { timeoutMs: 5 })
      .catch((err: unknown) => err);

    expect((error as Error).name).toBe("AbortError");
  });

  it("does not retry an aborted request", async () => {
    let attempts = 0;
    const counting = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ baseUrl: BASE, fetch: counting, timeoutMs: 5, maxRetries: 3 });

    await client.listLocations({ name: "projects/p" }).catch(() => undefined);

    expect(attempts).toBe(1);
  });

  it("propagates a caller AbortSignal", async () => {
    const controller = new AbortController();
    const client = createClient({ baseUrl: BASE, fetch: hangingFetch, maxRetries: 0, timeoutMs: 10_000 });
    setTimeout(() => controller.abort(), 5);

    const error = await client
      .listLocations({ name: "projects/p" }, { signal: controller.signal })
      .catch((err: unknown) => err);

    expect((error as Error).name).toBe("AbortError");
  });

  it("aborts immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ baseUrl: BASE, fetch: hangingFetch, maxRetries: 0 });

    const error = await client
      .listLocations({ name: "projects/p" }, { signal: controller.signal })
      .catch((err: unknown) => err);

    expect((error as Error).name).toBe("AbortError");
  });
});
