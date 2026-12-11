import { describe, expect, test } from "bun:test";
import { ApiError, FrontDoorClient, type FetchLike } from "../src/client";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

type Step =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; body: string }
  | { kind: "empty"; status: number }
  | { kind: "hang"; ms: number };

interface Chaos {
  readonly baseUrl: string;
  readonly hits: number;
  readonly paths: string[];
  script(steps: Step[]): void;
  stop(): void;
}

/** Start a stateful mock HTTP server whose behaviour changes per request. */
function startChaos(): Chaos {
  const queue: Step[] = [];
  const paths: string[] = [];
  const state = { hits: 0 };
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      state.hits += 1;
      paths.push(new URL(request.url).pathname);
      const step: Step = queue.shift() ?? { kind: "empty", status: 204 };
      if (step.kind === "hang") {
        await new Promise((resolve) => setTimeout(resolve, step.ms));
        return new Response(null, { status: 204 });
      }
      if (step.kind === "raw") {
        return new Response(step.body, { status: step.status, headers: { "Content-Type": "application/json" } });
      }
      if (step.kind === "empty") {
        return new Response(null, { status: step.status });
      }
      return new Response(JSON.stringify(step.body), {
        status: step.status,
        headers: { "Content-Type": "application/json", ...(step.headers ?? {}) },
      });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    get hits() {
      return state.hits;
    },
    paths,
    script: (steps: Step[]) => {
      queue.push(...steps);
    },
    stop: () => {
      server.stop(true);
    },
  };
}

function chaosClient(chaos: Chaos, extra: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): FrontDoorClient {
  return new FrontDoorClient({
    baseUrl: chaos.baseUrl,
    subscriptionId: SUB,
    maxRetries: 2,
    baseDelayMs: 2,
    ...extra,
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value) => value,
    (error: unknown) => error
  );
}

describe("stateful chaos mock HTTP", () => {
  test("429 honours a fractional Retry-After before succeeding", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0.05" } },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos, { baseDelayMs: 1 });
      const started = performance.now();
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(performance.now() - started).toBeGreaterThanOrEqual(40);
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("429 without Retry-After falls back to exponential base delay", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 429, body: {} },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos, { baseDelayMs: 30 });
      const started = performance.now();
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(performance.now() - started).toBeGreaterThanOrEqual(20);
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("429 accepts an HTTP-date Retry-After", async () => {
    const chaos = startChaos();
    try {
      const at = new Date(Date.now() + 3000).toUTCString();
      chaos.script([
        { kind: "json", status: 429, body: {}, headers: { "Retry-After": at } },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos, { baseDelayMs: 1 });
      const started = performance.now();
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(performance.now() - started).toBeGreaterThanOrEqual(250);
    } finally {
      chaos.stop();
    }
  });

  test("429 with an unparsable Retry-After still backs off and retries", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 429, body: {}, headers: { "Retry-After": "soon-later" } },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos, { baseDelayMs: 20 });
      const started = performance.now();
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(performance.now() - started).toBeGreaterThanOrEqual(10);
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("transient 502 outage is retried", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "raw", status: 502, body: "bad gateway" },
        { kind: "json", status: 200, body: { value: [{ name: FD }] } },
      ]);
      const client = chaosClient(chaos);
      await expect(client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName: FD } })).resolves.toEqual({
        value: [{ name: FD }],
      });
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("transient 503 outage is retried", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 503, body: { code: "Unavailable" } },
        { kind: "json", status: 200, body: { name: FD } },
      ]);
      const client = chaosClient(chaos);
      await expect(client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName: FD } })).resolves.toEqual({
        name: FD,
      });
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("transient 504 outage is retried", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "empty", status: 504 },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos);
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("mixed 429, 503 then success keeps retrying in order", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 429, body: {}, headers: { "Retry-After": "0" } },
        { kind: "json", status: 503, body: {} },
        { kind: "json", status: 200, body: { ok: true } },
      ]);
      const client = chaosClient(chaos, { maxRetries: 2 });
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ ok: true });
      expect(chaos.hits).toBe(3);
    } finally {
      chaos.stop();
    }
  });

  test("exhausted 503 retries surface an ApiError with the decoded body", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 503, body: { code: "Unavailable" } },
        { kind: "json", status: 503, body: { code: "Unavailable" } },
      ]);
      const client = chaosClient(chaos, { maxRetries: 1 });
      const error = await capture(client.call("FrontDoors_List"));
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
        expect(error.body).toEqual({ code: "Unavailable" });
      }
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("exhausted 429 retries surface an ApiError", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "json", status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
        { kind: "json", status: 429, body: { code: "TooManyRequests" }, headers: { "Retry-After": "0" } },
      ]);
      const client = chaosClient(chaos, { maxRetries: 1 });
      const error = await capture(client.call("FrontDoors_List"));
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
      }
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "hang", ms: 200 }]);
      const client = chaosClient(chaos, { timeoutMs: 25, maxRetries: 0 });
      const error = await capture(client.call("FrontDoors_List"));
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(408);
        expect(error.message).toContain("timed out");
      }
    } finally {
      chaos.stop();
    }
  });

  test("a timeout is retried and the next attempt can succeed", async () => {
    const chaos = startChaos();
    try {
      chaos.script([
        { kind: "hang", ms: 120 },
        { kind: "json", status: 200, body: { value: [] } },
      ]);
      const client = chaosClient(chaos, { timeoutMs: 25, maxRetries: 1 });
      await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("an already aborted caller signal short-circuits the request", async () => {
    const chaos = startChaos();
    try {
      const controller = new AbortController();
      controller.abort();
      const client = chaosClient(chaos);
      const error = await capture(client.call("FrontDoors_List", { signal: controller.signal }));
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(499);
      }
      expect(chaos.hits).toBe(0);
    } finally {
      chaos.stop();
    }
  });

  test("caller abort during a hanging request rejects promptly", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "hang", ms: 200 }]);
      const controller = new AbortController();
      const client = chaosClient(chaos, { timeoutMs: 0, maxRetries: 2 });
      const pending = client.call("FrontDoors_List", { signal: controller.signal });
      setTimeout(() => controller.abort(), 10);
      const started = performance.now();
      const error = await capture(pending);
      expect(error instanceof Error).toBe(true);
      expect(performance.now() - started).toBeLessThan(150);
    } finally {
      chaos.stop();
    }
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "raw", status: 200, body: "{not-json" }]);
      const client = chaosClient(chaos, { maxRetries: 0 });
      await expect(client.call("FrontDoors_List")).rejects.toThrow("Malformed JSON response");
    } finally {
      chaos.stop();
    }
  });

  test("malformed JSON on an error response keeps the raw text", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "raw", status: 500, body: "upstream exploded" }]);
      const client = chaosClient(chaos);
      const error = await capture(client.call("FrontDoors_List"));
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(500);
        expect(error.body).toBe("upstream exploded");
      }
      expect(chaos.hits).toBe(1);
    } finally {
      chaos.stop();
    }
  });

  test("empty 204 and empty 200 responses resolve to undefined", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "empty", status: 204 }, { kind: "empty", status: 200 }]);
      const client = chaosClient(chaos);
      await expect(client.call("FrontDoors_Delete", { params: { resourceGroupName: RG, frontDoorName: FD } })).resolves.toBeUndefined();
      await expect(client.call("Endpoints_PurgeContent", { params: { resourceGroupName: RG, frontDoorName: FD } })).resolves.toBeUndefined();
      expect(chaos.hits).toBe(2);
    } finally {
      chaos.stop();
    }
  });

  test("4xx responses are never retried", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "json", status: 400, body: { code: "BadRequest" } }]);
      const client = chaosClient(chaos, { maxRetries: 3 });
      const error = await capture(client.call("FrontDoors_List"));
      expect(error instanceof ApiError).toBe(true);
      expect(chaos.hits).toBe(1);
    } finally {
      chaos.stop();
    }
  });

  test("network failures are retried and can recover", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return new Response(JSON.stringify({ value: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new FrontDoorClient({ fetch: fetchImpl, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.call("FrontDoors_List")).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("the mock server sees the expanded resource path", async () => {
    const chaos = startChaos();
    try {
      chaos.script([{ kind: "json", status: 200, body: {} }]);
      const client = chaosClient(chaos);
      await client.call("RulesEngines_Get", {
        params: { resourceGroupName: RG, frontDoorName: FD, rulesEngineName: "re1" },
      });
      expect(chaos.paths[0]).toBe(
        `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}/rulesEngines/re1`
      );
    } finally {
      chaos.stop();
    }
  });
});
