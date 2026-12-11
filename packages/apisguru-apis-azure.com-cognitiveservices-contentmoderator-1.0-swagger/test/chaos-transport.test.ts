import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { delay, emptyResponse, jsonResponse, usingServer } from "./chaos-helpers";

describe("chaos: timeouts, aborts and malformed payloads", () => {
  test("AbortController timeout fires on a hanging server and rejects", async () => {
    await usingServer(
      async () => {
        await delay(2_000);
        return jsonResponse({ Id: 1 });
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 40, maxRetries: 0 });
        const started = performance.now();
        const error = await client.listManagementImageListsGetAll().catch((caught: unknown) => caught);
        const elapsed = performance.now() - started;
        expect(error).toBeInstanceOf(Error);
        expect(elapsed).toBeLessThan(1_000);
      }
    );
  });

  test("timeouts are retried when retries remain and succeed once the server answers", async () => {
    await usingServer(
      async (_request, index) => {
        if (index === 1) {
          await delay(500);
        }
        return jsonResponse([{ Id: index }]);
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 50, baseDelayMs: 1, maxRetries: 1 });
        const lists = await client.listManagementImageListsGetAll();
        expect(lists).toHaveLength(1);
        expect(server.count()).toBe(2);
      }
    );
  });

  test("a caller signal aborts an in-flight request", async () => {
    await usingServer(
      async () => {
        await delay(1_000);
        return jsonResponse([]);
      },
      async (server) => {
        const controller = new AbortController();
        const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0, timeoutMs: 5_000 });
        const pending = client.listManagementImageListsGetAll({ signal: controller.signal });
        setTimeout(() => controller.abort(), 30);
        const started = performance.now();
        const error = await pending.catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(Error);
        expect(performance.now() - started).toBeLessThan(900);
        expect(server.count()).toBe(1);
      }
    );
  });

  test("malformed JSON on a 200 response is rejected as ApiError", async () => {
    await usingServer(
      () => new Response('{"Id": 1,', { status: 200, headers: { "Content-Type": "application/json" } }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
        const error = await client.listManagementImageListsGetAll().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
          expect(error.status).toBe(200);
        }
        expect(server.count()).toBe(1);
      }
    );
  });

  test("a successful response with an empty body resolves to undefined", async () => {
    await usingServer(
      () => new Response(null, { status: 200 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const result = await client.listManagementImageListsGetAll();
        expect(result).toBeUndefined();
        expect(server.count()).toBe(1);
      }
    );
  });

  test("empty 204 responses resolve to undefined for write endpoints", async () => {
    await usingServer(
      () => emptyResponse(204),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const deleted = await client.listManagementTermDeleteTerm({ listId: "1", term: "x", language: "eng" });
        expect(deleted).toBeUndefined();
        const published = await client.reviewsPublishVideoReview({ teamName: "t", reviewId: "r" });
        expect(published).toBeUndefined();
        expect(server.count()).toBe(2);
      }
    );
  });

  test("malformed JSON on an error response is kept as raw text", async () => {
    await usingServer(
      () => new Response("upstream exploded", { status: 500 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
        const error = await client.listManagementImageListsGetAll().catch((caught: unknown) => caught);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(500);
          expect(error.body).toBe("upstream exploded");
        }
        expect(server.count()).toBe(1);
      }
    );
  });

  test("a truncated JSON array body is rejected", async () => {
    await usingServer(
      () => new Response('[{"Id": 1}', { status: 200 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
        await expect(client.listManagementTermListsGetAll()).rejects.toThrow("Malformed JSON response");
        expect(server.count()).toBe(1);
      }
    );
  });
});
