import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { GATEWAY_BODY, GATEWAY_PARAMS, SUB, json, startServer } from "./helpers";

describe("chaos: stateful Bun.serve mock", () => {
  test("429 then 200 with Retry-After recovers over the wire", async () => {
    const server = startServer((_request, hit) =>
      hit === 1
        ? json({ message: "throttled" }, 429, { "Retry-After": "0" })
        : json(GATEWAY_BODY)
    );
    try {
      const client = new OrchidClient({ fetch: globalThis.fetch, baseUrl: server.baseUrl, baseDelayMs: 1 });
      expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
      expect(server.hits()).toBe(2);
    } finally {
      server.stop();
    }
  });

  test("502 then 503 then 504 then success rides out a four-step outage", async () => {
    const statuses = [502, 503, 504];
    const server = startServer((_request, hit) => {
      const status = statuses[hit - 1];
      return status === undefined ? json(GATEWAY_BODY) : json({ code: "Transient" }, status);
    });
    try {
      const client = new OrchidClient({
        baseUrl: server.baseUrl,
        baseDelayMs: 1,
        maxRetries: 4,
      });
      expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
      expect(server.hits()).toBe(4);
    } finally {
      server.stop();
    }
  });

  test("a hanging endpoint is cut off by the per-attempt timeout", async () => {
    const server = startServer(() => new Promise<Response>(() => undefined));
    try {
      const client = new OrchidClient({
        baseUrl: server.baseUrl,
        timeoutMs: 30,
        maxRetries: 0,
      });
      const started = performance.now();
      await expect(client.get(GATEWAY_PARAMS)).rejects.toBeDefined();
      expect(performance.now() - started).toBeLessThan(2_000);
    } finally {
      server.stop();
    }
  });

  test("malformed JSON over the wire raises a Malformed JSON response", async () => {
    const server = startServer(() => new Response('{"value": [', { status: 200 }));
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
      const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.message).toBe("Malformed JSON response");
      }
    } finally {
      server.stop();
    }
  });

  test("empty 204 over the wire resolves to undefined", async () => {
    const server = startServer(() => new Response(null, { status: 204 }));
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl });
      expect(await client.delete(GATEWAY_PARAMS)).toBeUndefined();
    } finally {
      server.stop();
    }
  });

  test("the mock sees the api-version and the bearer token", async () => {
    let seenVersion = "";
    let seenAuth = "";
    const server = startServer((request) => {
      seenVersion = new URL(request.url).searchParams.get("api-version") ?? "";
      seenAuth = request.headers.get("Authorization") ?? "";
      return json(GATEWAY_BODY);
    });
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "wire-token" });
      await client.get(GATEWAY_PARAMS);
      expect(seenVersion).toBe("2019-02-01");
      expect(seenAuth).toBe("Bearer wire-token");
    } finally {
      server.stop();
    }
  });

  test("stateful mock echoes the PUT body back on GET", async () => {
    let stored: unknown = undefined;
    const server = startServer(async (request) => {
      if (request.method === "PUT") {
        stored = await request.json();
        return json(stored, 201);
      }
      return json(stored ?? {});
    });
    try {
      const client = new OrchidClient({ baseUrl: server.baseUrl });
      const body = { location: "westus", tags: { env: "chaos" } };
      const created = await client.createOrUpdate({ ...GATEWAY_PARAMS, body });
      const fetched = await client.get(GATEWAY_PARAMS);
      expect(created).toEqual(body);
      expect(fetched).toEqual(body);
    } finally {
      server.stop();
    }
  });
});
