import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hang, json, startServer, wait, type MockHandler, type MockServer } from "./chaos-helpers";

const servers: MockServer[] = [];

function serve(handler: MockHandler): MockServer {
  const server = startServer(handler);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: stateful retry and backoff", () => {
  test("429 Retry-After then 502 then success is retried in order", async () => {
    const server = serve((_request, hit) => {
      if (hit === 1) {
        return json({ message: "rate limited" }, 429, { "Retry-After": "0.05" });
      }
      if (hit === 2) {
        return json({ message: "bad gateway" }, 502);
      }
      return json({ chains: [{ name: "chains/1" }] });
    });
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 3 });
    const started = Date.now();
    const result = await client.mybusinessChainsSearch({ chainDisplayName: "acme" });
    const elapsed = Date.now() - started;

    expect(result).toEqual({ chains: [{ name: "chains/1" }] });
    expect(server.hits()).toBe(3);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("504 gateway timeout is retried until the upstream recovers", async () => {
    const server = serve((_request, hit) => (hit < 3 ? json({ message: "timeout" }, 504) : json({ ok: true })));
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.mybusinessAccountsList()).resolves.toEqual({ ok: true });
    expect(server.hits()).toBe(3);
  });

  test("exhausted 429 retries surface an ApiError with the last body", async () => {
    const server = serve(() => json({ message: "slow down" }, 429, { "Retry-After": "0.01" }));
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.mybusinessCategoriesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(server.hits()).toBe(3);
  });

  test("a 500 is not retried and keeps the parsed error body", async () => {
    const server = serve(() => json({ error: { code: 500 } }, 500));
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.mybusinessAttributesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ error: { code: 500 } });
    }
    expect(server.hits()).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is an ApiError and is not retried", async () => {
    const server = serve(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.url, maxRetries: 2 });
    await expect(client.mybusinessCategoriesList()).rejects.toThrow("Malformed JSON response");
    expect(server.hits()).toBe(1);
  });

  test("malformed JSON on a 503 body is retried and then succeeds", async () => {
    const server = serve((_request, hit) =>
      hit === 1 ? new Response("<html>upstream error</html>", { status: 503 }) : json({ recovered: true })
    );
    const client = new OrchidClient({ baseUrl: server.url, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.mybusinessAccountsList()).resolves.toEqual({ recovered: true });
    expect(server.hits()).toBe(2);
  });

  test("an empty 204 resolves to null without touching the body", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.url });
    const result = await client.mybusinessAccountsLocationsReviewsDeleteReply({ name: "accounts/1/locations/2/reviews/3" });
    expect(result).toBeNull();
    expect(server.hits()).toBe(1);
  });

  test("an empty 204 through the MCP tool yields a JSON null text block", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.url }));
    const result = await mcp.callTool("mybusiness_reviews_delete_reply", { name: "accounts/1/locations/2/reviews/3" });
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server trips the AbortController timeout and retries once", async () => {
    const server = serve(() => hang());
    const client = new OrchidClient({ baseUrl: server.url, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.mybusinessAccountsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.hits()).toBe(2);
  });

  test("a caller signal cancels a hanging request without retrying", async () => {
    const server = serve(() => hang());
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.url, timeoutMs: 5_000, maxRetries: 2, baseDelayMs: 1 });
    setTimeout(() => controller.abort(), 10);
    const error = await client
      .mybusinessAccountsList({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.hits()).toBe(1);
  });

  test("a slow but in-budget response still resolves", async () => {
    const server = serve(async () => {
      await wait(15);
      return json({ ok: true });
    });
    const client = new OrchidClient({ baseUrl: server.url, timeoutMs: 2_000 });
    await expect(client.mybusinessChainsGet({ name: "chains/1" })).resolves.toEqual({ ok: true });
  });
});
