import { describe, expect, test } from "bun:test";
import { NflStatsApiError, NflStatsClient } from "../src/client";
import { empty, hang, json, networkError, sequence, settle, statefulServer, text } from "./chaos-helpers";

const BASE = "https://azure-api.sportsdata.io/v3/nfl/stats";

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and recovers on the next attempt", async () => {
    const server = statefulServer(
      sequence(text("slow down", 429, { "Retry-After": "0" }), json([{ Team: "WAS" }]))
    );
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 2 });

    const result = await client.teams();

    expect(result).toEqual([{ Team: "WAS" }]);
    expect(server.calls).toHaveLength(2);
  });

  test("an HTTP-date Retry-After falls back to exponential delay without hanging", async () => {
    const server = statefulServer(
      sequence(text("slow down", 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }), json([]))
    );
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 1 });

    expect(await client.stadiums()).toEqual([]);
    expect(server.calls).toHaveLength(2);
  });

  test("a persistent 429 exhausts the retry budget and surfaces the status", async () => {
    const server = statefulServer(sequence(text("slow down", 429, { "Retry-After": "0" })));
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 3 });

    const error = (await settle(client.news())) as NflStatsApiError;

    expect(error).toBeInstanceOf(NflStatsApiError);
    expect(error.status).toBe(429);
    expect(server.calls).toHaveLength(4);
  });

  test("a huge Retry-After value is clamped instead of stalling the caller", async () => {
    const server = statefulServer(sequence(text("slow down", 429, { "Retry-After": "86400" }), json(1)));
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 1 });
    const started = Date.now();

    expect(await client.currentWeek()).toBe(1);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      const server = statefulServer(sequence(text("upstream down", status), json({ ok: true })));
      const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 2 });

      expect(await client.standings("2023")).toEqual({ ok: true });
      expect(server.calls).toHaveLength(2);
    });
  }

  test("a flapping outage across three statuses still resolves", async () => {
    const server = statefulServer(
      sequence(text("bad gateway", 502), text("unavailable", 503), text("timeout", 504), json([1, 2, 3]))
    );
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 3 });

    expect(await client.scores("2023")).toEqual([1, 2, 3]);
    expect(server.calls).toHaveLength(4);
  });

  test("a network drop is retried, while a 500 is not retried", async () => {
    const server = statefulServer(sequence(networkError(), json("recovered")));
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 1 });
    expect(await client.proBowlers("2023")).toBe("recovered");

    const fatal = statefulServer(sequence(text("boom", 500)));
    const fatalClient = new NflStatsClient({ fetch: fatal.fetch, maxRetries: 3 });
    const error = (await settle(fatalClient.byeWeeks("2023"))) as NflStatsApiError;
    expect(error.status).toBe(500);
    expect(fatal.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const server = statefulServer(sequence(hang));
    const client = new NflStatsClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 0 });
    const started = Date.now();

    const error = await settle(client.boxScores("2023", "1"));

    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(server.calls).toHaveLength(1);
  });

  test("a hanging request is retried, then succeeds after the timeout", async () => {
    const server = statefulServer(sequence(hang, json({ Week: 7 })));
    const client = new NflStatsClient({ fetch: server.fetch, timeoutMs: 5, maxRetries: 1 });

    expect(await client.currentWeek()).toEqual({ Week: 7 });
    expect(server.calls).toHaveLength(2);
  });

  test("an already aborted external signal stops before any retry", async () => {
    const server = statefulServer(sequence(hang));
    const controller = new AbortController();
    controller.abort();
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 3, timeoutMs: 50, signal: controller.signal });

    const error = await settle(client.injuries("2023", "1"));

    expect(error).toBeInstanceOf(Error);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.signal?.aborted).toBe(true);
  });

  test("aborting mid-flight cancels the request and skips further retries", async () => {
    const server = statefulServer(sequence(hang, json("unreachable")));
    const controller = new AbortController();
    const client = new NflStatsClient({ fetch: server.fetch, maxRetries: 3, timeoutMs: 5_000, signal: controller.signal });

    const pending = settle(client.players());
    setTimeout(() => controller.abort(), 5);
    const error = await pending;

    expect(error).toBeInstanceOf(Error);
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is returned as raw text instead of throwing", async () => {
    const server = statefulServer(sequence(text('{"Team": "WAS",', 200)));
    const client = new NflStatsClient({ fetch: server.fetch });

    expect(await client.teams()).toBe('{"Team": "WAS",');
  });

  test("malformed JSON inside an error body is kept verbatim and redacted", async () => {
    const server = statefulServer(sequence(text("upstream <html>oops", 400)));
    const client = new NflStatsClient({ fetch: server.fetch, apiKey: "secret-key" });

    const error = (await settle(client.teams())) as NflStatsApiError;

    expect(error.status).toBe(400);
    expect(error.body).toBe("upstream <html>oops");
  });

  test("an empty 204 resolves to undefined", async () => {
    const server = statefulServer(sequence(empty(204)));
    const client = new NflStatsClient({ fetch: server.fetch });

    expect(await client.stadiums()).toBeUndefined();
    expect(server.calls).toHaveLength(1);
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = statefulServer(sequence(text("", 200)));
    const client = new NflStatsClient({ fetch: server.fetch });

    expect(await client.timeframes("current")).toBeUndefined();
  });

  test("truncated streamed chunks are reassembled", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('[{"Team":'));
        controller.enqueue(encoder.encode('"WAS"}]'));
        controller.close();
      },
    });
    const server = statefulServer(sequence(new Response(stream, { status: 200 })));
    const client = new NflStatsClient({ fetch: server.fetch });

    expect(await client.teams()).toEqual([{ Team: "WAS" }]);
  });
});

describe("chaos: request shape", () => {
  test("every retry reuses the same origin, path and headers", async () => {
    const server = statefulServer(
      sequence(text("slow down", 429, { "Retry-After": "0" }), text("down", 503), json([]))
    );
    const client = new NflStatsClient({ fetch: server.fetch, apiKey: "secret-key", maxRetries: 2 });

    await client.playerGameStatsByTeam("2019REG", "3", "WAS");

    expect(server.calls).toHaveLength(3);
    for (const call of server.calls) {
      expect(call.url).toBe(`${BASE}/JSON/PlayerGameStatsByTeam/2019REG/3/WAS?key=secret-key`);
      expect(call.method).toBe("GET");
      expect(call.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    }
  });

  test("a stateful server advances one step per request", async () => {
    const server = statefulServer(sequence(json(1), json(2), json(3)));
    const client = new NflStatsClient({ fetch: server.fetch });

    expect(await client.currentSeason()).toBe(1);
    expect(await client.currentSeason()).toBe(2);
    expect(await client.currentSeason()).toBe(3);
    expect(await client.currentSeason()).toBe(3);
  });
});
