import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";

describe("chaos: stateful mock transport", () => {
  test("a failing call followed by a healthy call recovers", async () => {
    const statuses = [500, 200];
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      const status = statuses[Math.min(calls, statuses.length - 1)] ?? 500;
      calls += 1;
      return new Response(status === 200 ? JSON.stringify({ value: [] }) : "boom", { status });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request(OPERATIONS)).rejects.toThrow("HTTP 500");
    await expect(client.request(OPERATIONS)).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("a non-retryable 401 is reported immediately", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response(JSON.stringify({ code: "Unauthorized" }), { status: 401 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toBe(1);
  });

  test("the access token never appears in a surfaced error message", async () => {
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

  test("the Authorization header carries the access token", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: "abc12345" });
    await client.request(OPERATIONS);
    expect(seen).toEqual(["Bearer abc12345"]);
  });
});
