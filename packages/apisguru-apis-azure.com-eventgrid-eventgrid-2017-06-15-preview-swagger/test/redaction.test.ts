import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";

describe("credential redaction", () => {
  test("the access token is scrubbed from the ApiError message", async () => {
    const fetchImpl: FetchLike = async () => new Response("denied", { status: 403 });
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "secret-token-value",
      maxRetries: 0,
    });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("secret-token-value");
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("bearer credentials echoed by a transport error are redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("proxy rejected Bearer leaked-token-value");
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "leaked-token-value",
      maxRetries: 0,
    });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("leaked-token-value");
      expect(error.message).toContain("Bearer [redacted]");
    }
  });
});
