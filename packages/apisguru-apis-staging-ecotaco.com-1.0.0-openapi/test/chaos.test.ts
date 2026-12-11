import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { empty, hang, json, raw, sequence, startChaos, timed, type ChaosHandle } from "./chaos";

let server: ChaosHandle | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): OrchidClient {
  if (!server) {
    throw new Error("chaos server not started");
  }
  return new OrchidClient({
    baseUrl: server.origin,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 2_000,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    server = startChaos(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": "0" }), () => json([{ product: { id: 1 } }])])
    );
    const products = await client().listProducts();
    expect(products).toHaveLength(1);
    expect(server.hitCount()).toBe(2);
  });

  test("honours a numeric Retry-After delay before the retry", async () => {
    server = startChaos(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": "1" }), () => json([])])
    );
    const { elapsedMs } = await timed(() => client({ maxRetries: 1 }).listProducts());
    expect(elapsedMs).toBeGreaterThanOrEqual(900);
    expect(server.hitCount()).toBe(2);
  });

  test("parses an HTTP-date Retry-After without waiting for it", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    server = startChaos(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": past }), () => json([])])
    );
    const { elapsedMs } = await timed(() => client({ maxRetries: 1 }).listProducts());
    expect(elapsedMs).toBeLessThan(1_000);
    expect(server.hitCount()).toBe(2);
  });

  test("caps a hostile Retry-After so a retry storm cannot hang", async () => {
    server = startChaos(
      sequence([() => json({ message: "slow down" }, 429, { "Retry-After": "86400" }), () => json([])])
    );
    const { elapsedMs } = await timed(() => client({ maxRetries: 1 }).listProducts());
    expect(elapsedMs).toBeLessThan(4_000);
    expect(server.hitCount()).toBe(2);
  });

  test("surfaces ApiError with the retry body once 429 retries are exhausted", async () => {
    server = startChaos(() => json({ code: 429, message: "quota" }, 429, { "Retry-After": "0" }));
    const error = await client({ maxRetries: 2 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "quota" });
    }
    expect(server.hitCount()).toBe(3);
  });
});

describe("chaos: transient outage", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then recovers`, async () => {
      server = startChaos(sequence([() => json({ code: status }, status), () => json({ ride: { id: 9 } })]));
      const ride = await client().getRide(9);
      expect(ride.ride?.id).toBe(9);
      expect(server.hitCount()).toBe(2);
    });
  }

  test("retries a mixed 502 then 504 outage before succeeding", async () => {
    server = startChaos(
      sequence([() => json({ code: 502 }, 502), () => json({ code: 504 }, 504), () => json([])])
    );
    await expect(client({ maxRetries: 2 }).listCreditCards()).resolves.toEqual([]);
    expect(server.hitCount()).toBe(3);
  });

  test("does not retry a 500 server error", async () => {
    server = startChaos(() => json({ code: 500 }, 500));
    await expect(client({ maxRetries: 3 }).listProducts()).rejects.toThrow("HTTP 500");
    expect(server.hitCount()).toBe(1);
  });

  test("does not retry a 404", async () => {
    server = startChaos(() => json({ code: 404 }, 404));
    await expect(client({ maxRetries: 3 }).getProduct(404)).rejects.toThrow("HTTP 404");
    expect(server.hitCount()).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the client timeout", async () => {
    server = startChaos(hang);
    const { elapsedMs } = await timed(() =>
      client({ maxRetries: 0, timeoutMs: 120 })
        .listProducts()
        .catch((err: unknown) => err)
    );
    expect(elapsedMs).toBeLessThan(2_000);
    expect(server.hitCount()).toBe(1);
  });

  test("a timeout is reported as an error, not a silent success", async () => {
    server = startChaos(hang);
    const error = await client({ maxRetries: 0, timeoutMs: 60 })
      .listProducts()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toContain("timed out");
  });

  test("a caller abort during a hang rejects promptly", async () => {
    server = startChaos(hang);
    const controller = new AbortController();
    const pending = client({ maxRetries: 0, timeoutMs: 10_000 })
      .listProducts({ signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("an already aborted signal never reaches the network", async () => {
    server = startChaos(() => json([]));
    const controller = new AbortController();
    controller.abort();
    const error = await client()
      .listProducts({ signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.hitCount()).toBe(0);
  });

  test("a slow but successful response within the timeout resolves", async () => {
    server = startChaos(async () => {
      await Bun.sleep(20);
      return json([{ product: { id: 3 } }]);
    });
    const products = await client({ timeoutMs: 2_000 }).listProducts();
    expect(products).toHaveLength(1);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 is surfaced as ApiError", async () => {
    server = startChaos(() => raw("{not-json"));
    const error = await client({ maxRetries: 0 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("a truncated JSON body is rejected", async () => {
    server = startChaos(() => raw('{"ride":{"id":1'));
    await expect(client({ maxRetries: 0 }).getRide(1)).rejects.toThrow("Malformed JSON response");
  });

  test("a malformed error body is kept as text for diagnostics", async () => {
    server = startChaos(() => raw("<html>gateway</html>", 400));
    const error = await client({ maxRetries: 0 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(typeof error.body).toBe("string");
    }
  });

  test("an oversized response body is refused", async () => {
    server = startChaos(() => raw("x".repeat(1_000_001)));
    await expect(client({ maxRetries: 0 }).listProducts()).rejects.toThrow(
      "Response body exceeds the size limit"
    );
  });
});

describe("chaos: empty responses", () => {
  test("204 on a delete-style call resolves to undefined", async () => {
    server = startChaos(() => empty(204));
    await expect(client().addPromotionalCode({ code: "PROMO" })).resolves.toBeUndefined();
  });

  test("204 on a password reset resolves to undefined", async () => {
    server = startChaos(() => empty());
    await expect(client().forgetPassword({ email: "a@b.co" })).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    server = startChaos(() => new Response("", { status: 200 }));
    await expect(client().updateSettings({ language: "en" })).resolves.toBeUndefined();
  });
});

describe("chaos: stateful behaviour", () => {
  test("per-request state changes the response of each hit", async () => {
    server = startChaos((hit) => {
      if (hit === 1) {
        return json({ code: 429 }, 429, { "Retry-After": "0" });
      }
      if (hit === 2) {
        return json({ code: 503 }, 503);
      }
      return json({ ride: { id: 7, status: "estimated" } });
    });
    const ride = await client({ maxRetries: 2 }).getRide(7);
    expect(ride.ride?.status).toBe("estimated");
    expect(server.hitCount()).toBe(3);
  });

  test("the mock records method, path and headers of every hit", async () => {
    server = startChaos(() => json({ user: { id: 18 } }));
    await client().signIn({ email: "a@b.co", password: "secret" });
    const recorded = server.requests()[0];
    expect(recorded?.method).toBe("POST");
    expect(recorded?.path).toBe("/accounts/sign_in");
    expect(recorded?.headers.get("Content-Type")).toBe("application/json");
  });

  test("pagination query survives a retry", async () => {
    server = startChaos(sequence([() => json({ code: 504 }, 504), () => json([])]));
    await client().listRides({ page: 4, perPage: 50 });
    expect(server.hitCount()).toBe(2);
    expect(server.requests()[1]?.path).toBe("/rides");
  });
});
