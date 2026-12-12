import { describe, expect, test } from "bun:test";
import { ApiError, createClient, serializeBody, type FetchLike } from "../src/client";
import { json, mockFetch } from "./mock-http";

/** Error-surface regressions of the SDK, registered from operations.test.ts. */
export function registerErrorSurfaceTests(): void {
  describe("SDK: error surfaces", () => {
    test("a non-retryable 400 becomes an ApiError carrying the server message", async () => {
      const { fetch, calls } = mockFetch(() => json({ error: { message: "invalid blog id" } }, 400));
      const error = await createClient({ fetch })
        .blogsGet({ blogId: "b_1" })
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(400);
        expect(error.message).toContain("invalid blog id");
        expect(error.body).toEqual({ error: { message: "invalid blog id" } });
      }
      expect(calls).toHaveLength(1);
    });

    test("a long error body is bounded instead of being echoed in full", async () => {
      const long = "x".repeat(2000);
      const { fetch } = mockFetch(() => json({ message: long }, 500));
      const error = await createClient({ fetch, maxRetries: 0 })
        .usersGet({ userId: "u_1" })
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.message.length).toBeLessThanOrEqual(340);
        expect(error.message.startsWith("HTTP 500 for GET /v3/users/{userId}: xxx")).toBe(true);
        expect((error.body as Record<string, unknown>)["message"]).toBe(long);
      }
    });

    test("a plain-text error body is kept verbatim as the ApiError body", async () => {
      const { fetch } = mockFetch(() => new Response("boom", { status: 418 }));
      const error = await createClient({ fetch, maxRetries: 0 })
        .usersGet({ userId: "u_1" })
        .catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.body).toBe("boom");
        expect(error.message).toContain("HTTP 418");
        expect(error.message).toContain("boom");
      }
    });

    test("an oversized request body is rejected before any network call", async () => {
      const { fetch, calls } = mockFetch(() => json({ id: "pg_1" }));
      expect(() => serializeBody({ content: "y".repeat(1_000_001) })).toThrow(
        "Request body too large"
      );
      const client = createClient({ fetch, maxRetries: 0 });
      await expect(
        client.pagesInsert({ blogId: "b_1" }, { content: "y".repeat(1_000_001) })
      ).rejects.toThrow("Request body too large");
      expect(calls).toHaveLength(0);
    });
  });
}

/** Narrow a value to the fetch signature the SDK accepts. */
export type TestFetch = FetchLike;
