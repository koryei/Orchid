import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { stubFetch } from "./.patch-fragment";

/**
 * Regression coverage for malformed and non-JSON payloads: a 2xx response with
 * a broken body must raise a descriptive error, while an error response with a
 * non-JSON body keeps the raw text inside the thrown ApiError.
 */
describe("malformed payload handling", () => {
  test("a successful response with a broken JSON body raises a clear error", async () => {
    const client = new OrchidClient({
      fetch: stubFetch(new Response("{not-json", { status: 200 })),
      maxRetries: 0,
    });
    const error = await client.getMenu().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Malformed JSON response");
  });

  test("an error response with a non-JSON body keeps the text in ApiError", async () => {
    const client = new OrchidClient({
      fetch: stubFetch(new Response("<html>bad gateway</html>", { status: 502 })),
      maxRetries: 0,
    });
    const error = await client.getMenu().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });
});
