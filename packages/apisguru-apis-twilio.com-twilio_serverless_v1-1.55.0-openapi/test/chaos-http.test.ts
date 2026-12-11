import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { abortError, chaosFetch, hangingFetch, jsonResponse } from "./support";

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 waits for Retry-After seconds before retrying", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, hit) =>
      hit === 1
        ? jsonResponse({ code: 20429, message: "too many requests" }, 429, { "Retry-After": "1" })
        : jsonResponse({ sid: "ZS1" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.fetchService("ZS1")).resolves.toEqual({ sid: "ZS1" });
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(4000);
  });

  test("429 without Retry-After falls back to linear backoff and succeeds", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, hit) =>
      hit < 3 ? jsonResponse({ message: "slow down" }, 429) : jsonResponse({ sid: "ZS2" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.fetchService("ZS2")).resolves.toEqual({ sid: "ZS2" });
    expect(calls).toHaveLength(3);
  });

  test("exhausted 429 retries surface ApiError with status and body", async () => {
    const { fetch, calls } = chaosFetch(() =>
      jsonResponse({ code: 20429, message: "rate limited" }, 429, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 20429, message: "rate limited" });
    }
    expect(calls).toHaveLength(3);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, hit) =>
      hit === 1
        ? jsonResponse({ message: "slow" }, 429, { "Retry-After": "86400" })
        : jsonResponse({ sid: "ZS3" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = performance.now();
    await expect(client.fetchService("ZS3")).resolves.toEqual({ sid: "ZS3" });
    expect(performance.now() - started).toBeLessThan(5000);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("502, 503 and 504 are retried in order until the API recovers", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = chaosFetch((_url, _init, hit) =>
      hit <= statuses.length
        ? jsonResponse({ message: "upstream" }, statuses[hit - 1] ?? 503)
        : jsonResponse({ sid: "ZS4" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.fetchService("ZS4")).resolves.toEqual({ sid: "ZS4" });
    expect(calls).toHaveLength(4);
  });

  test("exhausted 504 surfaces ApiError rather than a bare network error", async () => {
    const { fetch, calls } = chaosFetch(() => jsonResponse({ message: "timeout" }, 504));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.fetchBuildStatus("ZS1", "ZB2").catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("network failures are retried and then reported", async () => {
    let hit = 0;
    const fetchImpl: FetchLike = async () => {
      hit += 1;
      if (hit === 1) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse({ sid: "ZS5" });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.fetchService("ZS5")).resolves.toEqual({ sid: "ZS5" });
    expect(hit).toBe(2);
  });

  test("persistent network failure throws the redacted transport message", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.fetchService("ZS1")).rejects.toThrow("socket hang up");
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const started = performance.now();
    await expect(client.listService()).rejects.toThrow("aborted");
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("timeout of one attempt is retried when retries remain", async () => {
    let hit = 0;
    const fetchImpl: FetchLike = (input, init) => {
      hit += 1;
      if (hit === 1) {
        return hangingFetch()(input, init);
      }
      return Promise.resolve(jsonResponse({ sid: "ZS6" }));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 1 });
    await expect(client.fetchService("ZS6")).resolves.toEqual({ sid: "ZS6" });
    expect(hit).toBe(2);
  });

  test("caller abort stops the retry loop immediately", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      controller.abort();
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(abortError()), { once: true });
        if (init?.signal?.aborted === true) {
          reject(abortError());
        }
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listService({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toBe(1);
  });
});

describe("chaos: malformed payloads and empty responses", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const { fetch } = chaosFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on a 500 response keeps the raw text body", async () => {
    const { fetch } = chaosFetch(() => new Response("<html>boom</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("truncated JSON stream chunk is treated as malformed", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"services":[{"sid":"ZS1"'));
        controller.close();
      },
    });
    const { fetch } = chaosFetch(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listService()).rejects.toThrow("Malformed JSON response");
  });

  test("204 with no body resolves to undefined for the SDK and the MCP tool", async () => {
    const { fetch, calls } = chaosFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteService("ZS1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    const server = createMcpServer(client);
    const result = await server.callTool("delete_service", { Sid: "ZS1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("200 with an empty body resolves to undefined", async () => {
    const { fetch } = chaosFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.listService()).resolves.toBeUndefined();
  });

  test("JSON null payloads survive parsing unchanged", async () => {
    const { fetch } = chaosFetch(() => jsonResponse(null));
    const client = new OrchidClient({ fetch });
    await expect(client.fetchService("ZS1")).resolves.toBeNull();
  });
});
