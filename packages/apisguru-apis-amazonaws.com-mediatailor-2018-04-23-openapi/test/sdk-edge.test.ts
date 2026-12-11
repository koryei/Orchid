import { expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

test("a 204 with no body resolves to undefined", async () => {
  const client = new OrchidClient({
    fetch: async () => new Response(null, { status: 204 }),
    maxRetries: 0,
  });
  await expect(client.deleteChannel("chan-1")).resolves.toBeUndefined();
});

test("a non-JSON error body keeps the real HTTP status", async () => {
  const client = new OrchidClient({
    fetch: async () => new Response("<html>boom</html>", { status: 500 }),
    maxRetries: 0,
  });
  const error = await client.listChannels().catch((err: unknown) => err);
  expect(error instanceof ApiError).toBe(true);
  if (error instanceof ApiError) {
    expect(error.status).toBe(500);
    expect(error.body).toBe("<html>boom</html>");
  }
});
