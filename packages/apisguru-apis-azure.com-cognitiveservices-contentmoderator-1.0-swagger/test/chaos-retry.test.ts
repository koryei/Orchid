import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { jsonResponse, usingServer } from "./chaos-helpers";

const LISTS = [
  { Id: 99083, Name: "RacyContentList" },
  { Id: 89117, Name: "AbuseContentList" },
];

describe("chaos: rate limits and transient outages", () => {
  test("429 with a numeric Retry-After is honoured before the retry", async () => {
    await usingServer(
      (_request, index) =>
        index === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0.1" }) : jsonResponse(LISTS),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const started = performance.now();
        const lists = await client.listManagementImageListsGetAll();
        const elapsed = performance.now() - started;
        expect(lists).toEqual(LISTS);
        expect(server.count()).toBe(2);
        expect(elapsed).toBeGreaterThanOrEqual(90);
      }
    );
  });

  test("429 without Retry-After backs off using the configured base delay", async () => {
    await usingServer(
      (_request, index) =>
        index === 1 ? jsonResponse({ message: "slow down" }, 429) : jsonResponse(LISTS),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 30, maxRetries: 1 });
        const started = performance.now();
        await client.listManagementImageListsGetAll();
        const elapsed = performance.now() - started;
        expect(server.count()).toBe(2);
        expect(elapsed).toBeGreaterThanOrEqual(25);
      }
    );
  });

  test("502, 503 and 504 are retried in sequence until the service recovers", async () => {
    const statuses = [502, 503, 504];
    await usingServer(
      (_request, index) =>
        index <= statuses.length
          ? jsonResponse({ message: "outage" }, statuses[index - 1] ?? 503)
          : jsonResponse(LISTS),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
        await expect(client.listManagementImageListsGetAll()).resolves.toEqual(LISTS);
        expect(server.count()).toBe(4);
      }
    );
  });

  test("exhausted 502 retries surface an ApiError carrying the parsed body", async () => {
    await usingServer(
      () => jsonResponse({ Error: { Code: "502", Message: "bad gateway" } }, 502),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const error = await client.listManagementImageListsGetAll().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(502);
          expect(error.body).toEqual({ Error: { Code: "502", Message: "bad gateway" } });
        }
        expect(server.count()).toBe(3);
      }
    );
  });

  test("exhausted 429 retries surface an ApiError with status 429", async () => {
    await usingServer(
      () => jsonResponse({ message: "too many" }, 429, { "Retry-After": "0" }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        const error = await client.listManagementImageListsGetAll().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
        }
        expect(server.count()).toBe(2);
      }
    );
  });

  test("504 eventually succeeds after a single retry", async () => {
    await usingServer(
      (_request, index) => (index === 1 ? jsonResponse({}, 504) : jsonResponse(LISTS)),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        await expect(client.listManagementImageListsGetAll()).resolves.toEqual(LISTS);
        expect(server.count()).toBe(2);
      }
    );
  });

  test("non retryable statuses are never retried", async () => {
    await usingServer(
      () => jsonResponse({ Error: { Code: "400" } }, 400),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 3 });
        await expect(client.listManagementImageListsGetAll()).rejects.toThrow("HTTP 400");
        expect(server.count()).toBe(1);
      }
    );
  });

  test("401 is surfaced immediately without touching the token again", async () => {
    let refreshes = 0;
    await usingServer(
      () => jsonResponse({ Error: { Code: "401" } }, 401),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 3,
          tokenProvider: async () => {
            refreshes += 1;
            return "expired-token";
          },
        });
        await expect(client.listManagementImageListsGetAll()).rejects.toThrow("HTTP 401");
        expect(server.count()).toBe(1);
        expect(refreshes).toBe(1);
      }
    );
  });

  test("retries keep the subscription key and correlation header on every attempt", async () => {
    await usingServer(
      (_request, index) => (index <= 2 ? jsonResponse({}, 503) : jsonResponse(LISTS)),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          subscriptionKey: "secret-key",
          baseDelayMs: 1,
          maxRetries: 2,
        });
        await client.listManagementImageListsGetAll({ correlationId: "corr-1" });
        expect(server.count()).toBe(3);
        for (const request of server.requests) {
          expect(request.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
          expect(request.headers.get("X-Correlation-Id")).toBe("corr-1");
        }
      }
    );
  });

  test("a retryable status carrying malformed JSON still recovers", async () => {
    await usingServer(
      (_request, index) =>
        index === 1
          ? new Response("<html>bad gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } })
          : jsonResponse(LISTS),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
        await expect(client.listManagementImageListsGetAll()).resolves.toEqual(LISTS);
        expect(server.count()).toBe(2);
      }
    );
  });

  test("concurrent callers each retry their own request independently", async () => {
    const seen = new Map<string, number>();
    await usingServer(
      (request) => {
        const key = new URL(request.url).searchParams.get("language") ?? "none";
        const hits = (seen.get(key) ?? 0) + 1;
        seen.set(key, hits);
        return hits === 1 ? jsonResponse({}, 503) : jsonResponse({ Language: key });
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
        const results = await Promise.all([
          client.imageModerationOCR({ language: "eng" }),
          client.imageModerationOCR({ language: "deu" }),
          client.imageModerationOCR({ language: "fra" }),
        ]);
        expect(results.map((entry) => entry.Language)).toEqual(["eng", "deu", "fra"]);
        expect(server.count()).toBe(6);
      }
    );
  });
});
