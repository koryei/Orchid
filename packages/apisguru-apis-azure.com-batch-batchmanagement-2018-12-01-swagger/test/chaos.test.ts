import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions, type FetchLike, type RequestOptions } from "../src/client";

type Mode =
  | "rate-limit"
  | "unavailable"
  | "bad-gateway"
  | "gateway-timeout"
  | "retry-after-date"
  | "hang"
  | "malformed"
  | "malformed-error"
  | "empty"
  | "blank"
  | "not-found"
  | "flaky-network";

const hits = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let origin = "";

function hit(mode: string): number {
  const next = (hits.get(mode) ?? 0) + 1;
  hits.set(mode, next);
  return next;
}

function errorBody(code: string): Response {
  return new Response(JSON.stringify({ error: { code } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function status(code: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status: code,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const mode = new URL(request.url).pathname.split("/").pop() ?? "rate-limit";
      const seen = hit(mode);
      switch (mode) {
        case "rate-limit":
          return seen === 1
            ? status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "0" })
            : status(200, { accountQuota: 7 });
        case "unavailable":
          return status(503, { error: { code: "ServiceUnavailable" } });
        case "bad-gateway":
          return seen <= 2 ? new Response("bad gateway", { status: 502 }) : status(200, { value: [] });
        case "gateway-timeout":
          return seen === 1 ? new Response(null, { status: 504 }) : status(200, { value: [{ name: "pool1" }] });
        case "retry-after-date":
          return seen === 1
            ? status(429, { error: { code: "TooManyRequests" } }, { "Retry-After": new Date(Date.now() - 5_000).toUTCString() })
            : status(200, { accountQuota: 1 });
        case "hang":
          return new Promise<Response>(() => {
            // Deliberately never settles: the client's timeout must win the race.
          });
        case "malformed":
          return new Response('{"value": [', { status: 200, headers: { "Content-Type": "application/json" } });
        case "malformed-error":
          return new Response("<html>upstream exploded</html>", { status: 500 });
        case "empty":
          return new Response(null, { status: 204 });
        case "blank":
          return new Response("   \n", { status: 200 });
        case "not-found":
          return status(404, { error: { code: "ResourceNotFound" } });
        default:
          return errorBody("UnknownMode");
      }
    },
  });
  origin = `http://127.0.0.1:${server.port ?? 0}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: origin, subscriptionId: "subid", maxRetries: 2, baseDelayMs: 1, timeoutMs: 2_000, ...options });
}

function probe<T>(instance: OrchidClient, mode: Mode, options: RequestOptions = {}): Promise<T> {
  return instance.send<T>({ method: "GET", path: `/chaos/${mode}`, signal: options.signal });
}

describe("chaos: transient HTTP failures", () => {
  test("429 honours Retry-After and then succeeds", async () => {
    await expect(probe(client(), "rate-limit")).resolves.toEqual({ accountQuota: 7 });
    expect(hits.get("rate-limit")).toBe(2);
  });

  test("429 with an HTTP-date Retry-After is parsed and retried promptly", async () => {
    await expect(probe(client(), "retry-after-date")).resolves.toEqual({ accountQuota: 1 });
    expect(hits.get("retry-after-date")).toBe(2);
  });

  test("502 is retried until the upstream recovers", async () => {
    await expect(probe(client(), "bad-gateway")).resolves.toEqual({ value: [] });
    expect(hits.get("bad-gateway")).toBe(3);
  });

  test("504 with an empty body is retried", async () => {
    await expect(probe(client(), "gateway-timeout")).resolves.toEqual({ value: [{ name: "pool1" }] });
    expect(hits.get("gateway-timeout")).toBe(2);
  });

  test("503 exhausts retries and surfaces an ApiError with the parsed body", async () => {
    const error = await probe(client({ maxRetries: 1 }), "unavailable").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(hits.get("unavailable")).toBe(2);
  });

  test("a 404 client error is never retried", async () => {
    const error = await probe(client(), "not-found").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(hits.get("not-found")).toBe(1);
  });

  test("a dropped connection is retried before succeeding", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls < 3) {
        throw new Error("connection reset by peer");
      }
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
    };
    await expect(probe(client({ fetch: fetchImpl }), "flaky-network")).resolves.toEqual({ ok: true });
    expect(calls).toBe(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is cut off by the AbortController timeout", async () => {
    await expect(probe(client({ timeoutMs: 25 }), "hang")).rejects.toThrow("timed out");
  });

  test("the timeout still wins when fetch ignores its abort signal", async () => {
    const stubborn: FetchLike = () => new Promise<Response>(() => undefined);
    await expect(probe(client({ fetch: stubborn, timeoutMs: 20 }), "hang")).rejects.toThrow("timed out after 20ms");
  });

  test("an already-aborted caller signal rejects without touching the network", async () => {
    let calls = 0;
    const counting: FetchLike = async () => {
      calls += 1;
      return new Response("{}");
    };
    const controller = new AbortController();
    controller.abort();
    await expect(probe(client({ fetch: counting }), "blank", { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toBe(0);
  });

  test("aborting mid-flight rejects instead of retrying", async () => {
    let calls = 0;
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by transport")));
        setTimeout(() => controller.abort(), 5);
      });
    };
    await expect(probe(client({ fetch: fetchImpl }), "blank", { signal: controller.signal })).rejects.toThrow();
    expect(calls).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 rejects as a malformed response", async () => {
    const error = await probe(client(), "malformed").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("a non-JSON error body is surfaced as text", async () => {
    const error = await probe(client({ maxRetries: 0 }), "malformed-error").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>upstream exploded</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    await expect(probe(client(), "empty")).resolves.toBeUndefined();
  });

  test("a whitespace-only 200 body resolves to undefined", async () => {
    await expect(probe(client(), "blank")).resolves.toBeUndefined();
  });

  test("every retried failure keeps the api-version query stable", async () => {
    const seen: string[] = [];
    const recording: FetchLike = async (input) => {
      seen.push(new URL(input instanceof Request ? input.url : String(input)).searchParams.get("api-version") ?? "");
      return seen.length < 2 ? new Response(null, { status: 503 }) : new Response(JSON.stringify({ ok: 1 }));
    };
    await probe(client({ fetch: recording }), "blank");
    expect(seen).toEqual(["2018-12-01", "2018-12-01"]);
  });
});
