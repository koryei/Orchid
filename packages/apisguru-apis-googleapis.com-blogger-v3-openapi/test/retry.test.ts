import { describe, expect, test } from "bun:test";
import { ApiError, BloggerClient, abortError, assertNotAborted, createClient } from "../src/client";
import { json, mockFetch } from "./mock-http";

describe("edges: retry budget and abort forwarding", () => {
  test("a 500 is not retried while 502 is, so call counts differ", async () => {
    const hard = mockFetch(() => json({ message: "boom" }, 500));
    await createClient({ fetch: hard.fetch, maxRetries: 2, baseDelayMs: 1 })
      .usersGet({ userId: "u_1" })
      .catch(() => undefined);
    expect(hard.calls).toHaveLength(1);
    const soft = mockFetch(() => json({ message: "gateway" }, 502));
    await createClient({ fetch: soft.fetch, maxRetries: 2, baseDelayMs: 1 })
      .usersGet({ userId: "u_1" })
      .catch(() => undefined);
    expect(soft.calls).toHaveLength(3);
  });

  test("network failures are retried and surface the last error", async () => {
    let attempts = 0;
    const failing = mockFetch(() => {
      attempts += 1;
      throw new Error("socket hang up");
    });
    const error = await createClient({ fetch: failing.fetch, maxRetries: 1, baseDelayMs: 1 })
      .usersGet({ userId: "u_1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(attempts).toBe(2);
  });

  test("an already aborted signal rejects without sending a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "u_1" }));
    const controller = new AbortController();
    controller.abort();
    const error = await createClient({ fetch, maxRetries: 0 })
      .usersGet({ userId: "u_1" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
    expect(calls).toHaveLength(0);
  });

  test("abort helpers report the cancellation state", () => {
    const controller = new AbortController();
    expect(assertNotAborted(undefined)).toBe(false);
    expect(assertNotAborted(controller.signal)).toBe(true);
    controller.abort();
    expect(() => assertNotAborted(controller.signal)).toThrow("Request aborted");
    expect(abortError().name).toBe("AbortError");
  });

  test("ApiError keeps its name and status for MCP error prefixes", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 403));
    const error = await new BloggerClient({ fetch, maxRetries: 0 })
      .blogsListByUser({ userId: "u_1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.name).toBe("ApiError");
      expect(error.status).toBe(403);
    }
  });
});
