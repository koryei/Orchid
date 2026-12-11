import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  url: string;
  method: string;
  body: string | null;
}

function statefulFetch(steps: readonly ((init: RequestInit | undefined) => Response | Promise<Response>)[]): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const index = calls.length;
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    const step = steps[index];
    if (step === undefined) {
      throw new Error(`unexpected extra request #${index + 1}`);
    }
    return step(init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal === null || signal === undefined) {
      reject(new Error("missing signal"));
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs and retries once", async () => {
    const { fetch, calls } = statefulFetch([hang, () => json({ status: "UP" })]);
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces the abort when every attempt hangs", async () => {
    const { fetch, calls } = statefulFetch([hang, hang]);
    const client = new OrchidClient({ fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).rejects.toThrow("aborted");
    expect(calls).toHaveLength(2);
  });

  test("a caller signal aborts before any retry happens", async () => {
    const controller = new AbortController();
    const { fetch, calls } = statefulFetch([hang]);
    const client = new OrchidClient({ fetch, timeoutMs: 10_000, maxRetries: 3, baseDelayMs: 1 });
    const pending = client.getHeartbeat({ signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });

  test("a pre-aborted caller signal still rejects without hanging", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch } = statefulFetch([hang]);
    const client = new OrchidClient({ fetch, timeoutMs: 10_000, maxRetries: 0 });
    await expect(client.getHeartbeat({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("a slow but in-time response is not aborted", async () => {
    const { fetch } = statefulFetch([
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => resolve(json({ status: "UP" })), 5);
        }),
    ]);
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 0 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
  });

  test("the timeout signal is cleared after a successful call", async () => {
    const { fetch, calls } = statefulFetch([() => json({ status: "UP" })]);
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await client.getHeartbeat();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is an ApiError", async () => {
    const { fetch } = statefulFetch([() => new Response("{not-json", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("truncated JSON is refused after a retry", async () => {
    const { fetch, calls } = statefulFetch([
      () => new Response('{"keys": [', { status: 200 }),
      () => json({ keys: [] }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getCerts()).rejects.toThrow("Malformed JSON response");
    expect(calls).toHaveLength(1);
  });

  test("malformed JSON on an error response is kept as text", async () => {
    const { fetch } = statefulFetch([() => new Response("<html>bad gateway</html>", { status: 400 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const { fetch, calls } = statefulFetch([() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHeartbeat()).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("an empty 202 response resolves to undefined for a POST", async () => {
    const { fetch, calls } = statefulFetch([() => new Response("", { status: 202 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createSession({ clientId: "cm", clientSecret: "s", grantType: "client_credentials" })).resolves
      .toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
  });

  test("a JSON null body is preserved", async () => {
    const { fetch } = statefulFetch([() => new Response("null", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHeartbeat()).resolves.toBeNull();
  });

  test("an oversized error body is still surfaced as an ApiError", async () => {
    const { fetch } = statefulFetch([() => new Response("x".repeat(50_000), { status: 400 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(String(error.body).length).toBe(50_000);
    }
  });
});
