import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseBody } from "../src/client";
import { AbortedError } from "../src/resilience";
import { startChaosServer } from "./mock-server";
import type { ChaosStep } from "./mock-server";

const PARENT = "projects/p/locations/global";

async function withServer<T>(steps: readonly ChaosStep[], run: (url: string) => Promise<T>): Promise<T> {
  const server = startChaosServer(steps);
  try {
    return await run(server.url);
  } finally {
    server.close();
  }
}

function clientFor(
  url: string,
  extra: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number; maxDelayMs?: number } = {}
): OrchidClient {
  return new OrchidClient({
    baseUrl: url,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 1,
    maxDelayMs: extra.maxDelayMs ?? 5,
    timeoutMs: extra.timeoutMs ?? 2_000,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and succeeds after the quota window", async () => {
    const steps: ChaosStep[] = [
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ code: 429, message: "quota" }) },
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ code: 429, message: "quota" }) },
      { body: JSON.stringify({ apis: [{ name: "a1" }] }) },
    ];
    await withServer(steps, async (url) => {
      const client = clientFor(url);
      const page = await client.listApis({ parent: PARENT });
      expect(page.apis?.[0]?.name).toBe("a1");
    });
  });

  test("a hostile Retry-After is clamped by maxDelayMs instead of stalling", async () => {
    const steps: ChaosStep[] = [
      { status: 429, headers: { "Retry-After": "86400" }, body: "{}" },
      { body: JSON.stringify({ apiVersions: [] }) },
    ];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { maxDelayMs: 5 });
      const started = Date.now();
      const page = await client.listApiVersions({ parent: PARENT });
      expect(page.apiVersions).toEqual([]);
      expect(Date.now() - started).toBeLessThan(1_500);
    });
  });

  test("exhausted 429 retries surface an ApiError with the final status", async () => {
    const steps: ChaosStep[] = [
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ code: 429 }) },
    ];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { maxRetries: 1 });
      try {
        await client.listApis({ parent: PARENT });
        throw new Error("expected ApiError");
      } catch (error) {
        expect(error instanceof ApiError).toBe(true);
        expect((error as ApiError).status).toBe(429);
        expect((error as ApiError).attempts).toBe(2);
      }
    });
  });

  test("Retry-After also accepts an HTTP-date form", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const steps: ChaosStep[] = [{ status: 503, headers: { "Retry-After": past }, body: "{}" }, { body: "{}" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url);
      await client.getOperation({ name: "projects/p/operations/op1" });
    });
  });
});

describe("chaos: transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and reports the recovery`, async () => {
      const steps: ChaosStep[] = [
        { status, body: JSON.stringify({ code: status }) },
        { status, body: JSON.stringify({ code: status }) },
        { body: JSON.stringify({ name: "projects/p/locations/global/apis/a" }) },
      ];
      await withServer(steps, async (url) => {
        const client = clientFor(url, { maxRetries: 2 });
        const api = await client.createApi({ parent: PARENT }, { displayName: "demo" }, { apiId: "a" });
        expect(api.name).toBe("projects/p/locations/global/apis/a");
      });
    });
  }

  test("a 500 is not retried and fails immediately", async () => {
    const steps: ChaosStep[] = [{ status: 500, body: JSON.stringify({ code: 500 }) }, { body: "{}" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url);
      await expect(client.listApis({ parent: PARENT })).rejects.toThrow(/HTTP 500/);
    });
  });

  test("a network failure is retried", async () => {
    let calls = 0;
    const flaky = async (): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("fetch failed");
      }
      return new Response(JSON.stringify({ done: true }), { status: 200 });
    };
    const client = new OrchidClient({
      baseUrl: "https://registry.example.com",
      fetch: flaky,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const op = await client.getOperation({ name: "projects/p/operations/op1" });
    expect(op.done).toBe(true);
    expect(calls).toBe(2);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("a hanging response is cut off by the per-attempt timeout", async () => {
    const steps: ChaosStep[] = [{ hang: true }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { timeoutMs: 25, maxRetries: 0 });
      await expect(client.getOperation({ name: "projects/p/operations/slow" })).rejects.toThrow(/timed out/);
    });
  });

  test("a timed out attempt is retried and can then succeed", async () => {
    const steps: ChaosStep[] = [{ hang: true }, { body: JSON.stringify({ done: true }) }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { timeoutMs: 25, maxRetries: 1 });
      const op = await client.getOperation({ name: "projects/p/operations/slow" });
      expect(op.done).toBe(true);
    });
  });

  test("caller abort stops the request with AbortedError", async () => {
    const steps: ChaosStep[] = [{ hang: true }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { timeoutMs: 5_000, maxRetries: 3 });
      const controller = new AbortController();
      const pending = client.getOperation({ name: "projects/p/operations/x" }, {}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 10);
      await expect(pending).rejects.toThrow(AbortedError);
    });
  });

  test("an already aborted signal never reaches the network", async () => {
    const steps: ChaosStep[] = [{ body: "{}" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url);
      const controller = new AbortController();
      controller.abort();
      await expect(
        client.getOperation({ name: "projects/p/operations/x" }, {}, { signal: controller.signal })
      ).rejects.toThrow(AbortedError);
    });
  });
});

describe("chaos: malformed payloads", () => {
  test("an empty 204 response parses to undefined", async () => {
    const steps: ChaosStep[] = [{ status: 204, body: "" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url);
      const result = await client.deleteOperation({ name: "projects/p/operations/op1" });
      expect(result).toBeUndefined();
    });
  });

  test("malformed JSON is retried and then succeeds", async () => {
    const steps: ChaosStep[] = [{ body: "{not json" }, { body: JSON.stringify({ name: "recovered" }) }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { maxRetries: 1 });
      const op = await client.getOperation({ name: "projects/p/operations/op1" });
      expect(op.name).toBe("recovered");
    });
  });

  test("malformed JSON with no retries left is an ApiError, not a raw string", async () => {
    const steps: ChaosStep[] = [{ body: "{not json" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { maxRetries: 0 });
      let caught: unknown;
      try {
        await client.getOperation({ name: "projects/p/operations/op1" });
      } catch (error) {
        caught = error;
      }
      expect(caught instanceof ApiError).toBe(true);
      expect((caught as ApiError).body).toBe("{not json");
    });
  });

  test("parseBody distinguishes empty, valid and invalid bodies", () => {
    expect(parseBody("")).toBeUndefined();
    expect(parseBody('{"a":1}')).toEqual({ a: 1 });
    expect(() => parseBody("<html>oops</html>")).toThrow(SyntaxError);
  });

  test("an error response with a non-JSON body keeps the raw text", async () => {
    const steps: ChaosStep[] = [{ status: 404, body: "no such api" }];
    await withServer(steps, async (url) => {
      const client = clientFor(url, { maxRetries: 0 });
      let caught: unknown;
      try {
        await client.listApis({ parent: PARENT });
      } catch (error) {
        caught = error;
      }
      expect(caught instanceof ApiError).toBe(true);
      expect((caught as ApiError).body).toBe("no such api");
    });
  });
});
