import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { empty, hang, json, mockServer, scripted, text } from "./mockServer";

function client(server: ReturnType<typeof mockServer>, extra: { maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    fetch: server.fetch,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const USER = { data: { userName: "chaos" } };
const FAVORITES = { data: { favorites: ["1"] } };

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const server = mockServer(scripted([json({ Error: "slow down" }, 429, { "Retry-After": "0" }), json({ data: [{ id: 1 }] })]));
    const started = Date.now();
    const result = await client(server).getLanguages();
    expect(result).toEqual({ data: [{ id: 1 }] });
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    const server = mockServer(scripted([json({ Error: "slow down" }, 429), json(USER)]));
    const result = await client(server, { baseDelayMs: 2 }).getUser();
    expect(result).toEqual(USER);
    expect(server.requests).toHaveLength(2);
  });

  test("gives up after maxRetries and surfaces the 429 ApiError", async () => {
    const server = mockServer(() => json({ Error: "too many" }, 429, { "Retry-After": "0" }));
    const error = await client(server, { maxRetries: 2 }).getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ Error: "too many" });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("ignores a non numeric Retry-After header", async () => {
    const server = mockServer(scripted([json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }), json(FAVORITES)]));
    await expect(client(server, { baseDelayMs: 1 }).getUserFavorites()).resolves.toEqual(FAVORITES);
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    const server = mockServer(scripted([json({}, 502), json({}, 503), json({ data: { id: 2 } })]));
    const result = await client(server, { maxRetries: 3 }).getSeries(2);
    expect(result.data?.id).toBe(2);
    expect(server.requests).toHaveLength(3);
  });

  test("retries 504 gateway timeouts", async () => {
    const server = mockServer(scripted([json({}, 504), json({ data: [] })]));
    await expect(client(server, { maxRetries: 1 }).getSeriesEpisodes(1)).resolves.toEqual({ data: [] });
    expect(server.requests).toHaveLength(2);
  });

  test("exhausted 502 retries surface the status", async () => {
    const server = mockServer(() => json({ Error: "bad gateway" }, 502));
    const error = await client(server, { maxRetries: 1 }).getMovie(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
    }
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a 500 or a 404", async () => {
    const server = mockServer(scripted([json({ Error: "boom" }, 500), json({ Error: "missing" }, 404)]));
    const five = await client(server, { maxRetries: 3 }).getLanguages().catch((err: unknown) => err);
    expect(five instanceof ApiError && five.status === 500).toBe(true);
    const four = await client(server, { maxRetries: 3 }).getSeries(9).catch((err: unknown) => err);
    expect(four instanceof ApiError && four.status === 404).toBe(true);
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("an AbortController timeout cancels a hung request", async () => {
    const server = mockServer((request) => hang(request.signal));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10);
    const error = await client(server, { maxRetries: 0 })
      .getSeries(1, { signal: controller.signal })
      .catch((err: unknown) => err);
    clearTimeout(timer);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("aborted");
    }
    expect(server.requests).toHaveLength(1);
  });

  test("an already aborted signal short circuits the mock", async () => {
    const server = mockServer((request) => hang(request.signal));
    const controller = new AbortController();
    controller.abort();
    await expect(client(server).getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("abort during a retry backoff is respected by the next attempt", async () => {
    const server = mockServer((request) => (request.call === 1 ? json({}, 503) : hang(request.signal)));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    const error = await client(server, { maxRetries: 1, baseDelayMs: 10 })
      .getUser({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests.length).toBeGreaterThanOrEqual(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is rejected", async () => {
    const server = mockServer(() => text("{not-json", 200));
    await expect(client(server, { maxRetries: 0 }).getEpisode(1)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error status keeps the raw body", async () => {
    const server = mockServer(() => text("<html>oops</html>", 503));
    const error = await client(server, { maxRetries: 0 }).getEpisode(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ raw: "<html>oops</html>" });
      expect(error.message).toContain("<html>oops</html>");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const server = mockServer(() => empty(204));
    const result = await client(server, { maxRetries: 0 }).deleteUserFavorite(3);
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("a truncated streamed JSON body is rejected", async () => {
    const server = mockServer(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"data":[{"id":1'));
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    await expect(client(server, { maxRetries: 0 }).getLanguages()).rejects.toThrow("Malformed JSON response");
  });

  test("a JSON null body resolves to null", async () => {
    const server = mockServer(() => text("null", 200));
    const result = await client(server, { maxRetries: 0 }).getLanguages();
    expect(result).toBeNull();
  });
});
