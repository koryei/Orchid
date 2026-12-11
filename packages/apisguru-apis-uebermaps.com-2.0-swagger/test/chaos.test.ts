import { describe, expect, test } from "bun:test";
import { ApiError, UebermapsClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  callAt,
  emptyResponse,
  hang,
  jsonResponse,
  withServer,
  type ChaosHandler,
} from "./support/chaos";

const FAST = { baseDelayMs: 1, timeoutMs: 2_000 } as const;

describe("chaos: rate limiting", () => {
  test("429 with Retry-After waits the advertised delay before retrying", async () => {
    const handler: ChaosHandler = (_req, call) =>
      call === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" })
        : jsonResponse({ id: 1, title: "Berlin" });
    await withServer(handler, async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 2 });
      const started = Date.now();
      const map = await client.getMap(1);
      expect(map).toEqual({ id: 1, title: "Berlin" });
      expect(calls).toHaveLength(2);
      expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    });
  });

  test("429 exhaustion surfaces ApiError with the parsed error body", async () => {
    await withServer(() => jsonResponse({ message: "quota" }, 429), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, ...FAST, maxRetries: 1 });
      const error = await client.listMyMaps().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ message: "quota" });
      }
      expect(calls).toHaveLength(2);
    });
  });

  test("an oversized Retry-After is capped instead of stalling the caller", async () => {
    const handler: ChaosHandler = (_req, call) =>
      call === 1
        ? jsonResponse({}, 429, { "Retry-After": "3600" })
        : jsonResponse({ id: 3 });
    await withServer(handler, async ({ baseUrl }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 1 });
      const started = Date.now();
      await expect(client.getUser(3)).resolves.toEqual({ id: 3 });
      expect(Date.now() - started).toBeLessThan(2_500);
    });
  });

  test("a non-numeric Retry-After falls back to exponential backoff", async () => {
    const handler: ChaosHandler = (_req, call) =>
      call === 1
        ? jsonResponse({}, 429, { "Retry-After": "later" })
        : jsonResponse({ id: 5 });
    await withServer(handler, async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, ...FAST, maxRetries: 1 });
      await expect(client.getMap(5)).resolves.toEqual({ id: 5 });
      expect(calls).toHaveLength(2);
    });
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 are retried until the server recovers", async () => {
    const statuses = [502, 503, 504];
    const handler: ChaosHandler = (_req, call) => {
      const status = statuses[call - 1];
      return status === undefined ? jsonResponse({ id: 9 }) : jsonResponse({}, status);
    };
    await withServer(handler, async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, ...FAST, maxRetries: 3 });
      await expect(client.getSpot(1, 9)).resolves.toEqual({ id: 9 });
      expect(calls.map((entry) => entry.method)).toEqual(["GET", "GET", "GET", "GET"]);
      expect(calls).toHaveLength(4);
    });
  });

  test("503 beyond the retry budget rejects with the upstream status", async () => {
    await withServer(() => jsonResponse({ message: "maintenance" }, 503), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, ...FAST, maxRetries: 2 });
      const error = await client.getUser(1).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
      }
      expect(calls).toHaveLength(3);
    });
  });

  test("a dropped connection is retried and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return jsonResponse({ id: 2 });
    };
    const client = new UebermapsClient({
      baseUrl: "http://127.0.0.1:9/api/v2",
      fetch: fetchImpl,
      ...FAST,
      maxRetries: 1,
    });
    await expect(client.getMap(2)).resolves.toEqual({ id: 2 });
    expect(attempts).toBe(2);
  });

  test("a persistent connection failure rejects with the original error", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error("econnrefused"));
    const client = new UebermapsClient({
      baseUrl: "http://127.0.0.1:9/api/v2",
      fetch: fetchImpl,
      ...FAST,
      maxRetries: 1,
    });
    await expect(client.getMap(5)).rejects.toThrow("econnrefused");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    await withServer(() => hang(), async ({ baseUrl }) => {
      const client = new UebermapsClient({ baseUrl, timeoutMs: 25, maxRetries: 0 });
      await expect(client.getMap(1)).rejects.toThrow("Request timed out after 25ms");
    });
  });

  test("a hanging response times out per attempt and the retry can succeed", async () => {
    const handler: ChaosHandler = (_req, call) => (call === 1 ? hang() : jsonResponse({ id: 4 }));
    await withServer(handler, async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, timeoutMs: 25, maxRetries: 1, baseDelayMs: 1 });
      await expect(client.getUser(4)).resolves.toEqual({ id: 4 });
      expect(calls).toHaveLength(2);
    });
  });

  test("the caller signal aborts an in-flight request", async () => {
    await withServer(() => hang(), async ({ baseUrl }) => {
      const controller = new AbortController();
      const client = new UebermapsClient({ baseUrl, timeoutMs: 5_000, maxRetries: 0 });
      setTimeout(() => controller.abort(), 10);
      await expect(
        client.request("GET", "/maps", { signal: controller.signal })
      ).rejects.toThrow("Request aborted");
    });
  });

  test("an already aborted signal fails before any request is issued", async () => {
    await withServer(() => jsonResponse({}), async ({ baseUrl, calls }) => {
      const controller = new AbortController();
      controller.abort();
      const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
      await expect(
        client.request("GET", "/maps", { signal: controller.signal })
      ).rejects.toThrow("Request aborted");
      expect(calls).toHaveLength(0);
    });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 2xx response is rejected as ApiError", async () => {
    await withServer(
      () => new Response("{not-json", { status: 200 }),
      async ({ baseUrl }) => {
        const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
        const error = await client.listMyMaps().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
          expect(error.body).toBe("{not-json");
        }
      }
    );
  });

  test("malformed JSON on an error response keeps the raw text and status", async () => {
    await withServer(
      () => new Response("<html>bad gateway</html>", { status: 500 }),
      async ({ baseUrl }) => {
        const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
        const error = await client.getMap(1).catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(500);
          expect(error.body).toBe("<html>bad gateway</html>");
        }
      }
    );
  });

  test("an empty 204 response resolves to null and sends no request body", async () => {
    await withServer(() => emptyResponse(204), async ({ baseUrl, calls }) => {
      const client = createClient({ baseUrl, maxRetries: 0 });
      await expect(client.deleteMap(8)).resolves.toBeNull();
      const recorded = callAt(calls, 0);
      expect(recorded.method).toBe("DELETE");
      expect(recorded.path).toBe("/api/v2/maps/8");
      expect(recorded.headers.get("Content-Type")).toBeNull();
      expect(recorded.body).toBe("");
    });
  });

  test("an empty 200 body resolves to null instead of throwing", async () => {
    await withServer(() => new Response("", { status: 200 }), async ({ baseUrl }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
      await expect(client.getMap(3)).resolves.toBeNull();
    });
  });
});

describe("chaos: stateful request sequences", () => {
  test("each request sees fresh server state and the client mirrors it", async () => {
    let title = "first";
    const handler: ChaosHandler = () => {
      const payload = { id: 1, title };
      title = title === "first" ? "second" : "first";
      return jsonResponse(payload);
    };
    await withServer(handler, async ({ baseUrl }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
      const one = await client.getMap(1);
      const two = await client.getMap(1);
      expect(one).toEqual({ id: 1, title: "first" });
      expect(two).toEqual({ id: 1, title: "second" });
    });
  });

  test("write requests carry the wrapped JSON body and content type", async () => {
    await withServer(() => jsonResponse({ id: 1 }), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
      await client.updateMap(1, { title: "Renamed", visibility: "private" });
      const recorded = callAt(calls, 0);
      expect(recorded.method).toBe("PATCH");
      expect(recorded.headers.get("Content-Type")).toBe("application/json");
      expect(JSON.parse(recorded.body)).toEqual({
        map: { title: "Renamed", visibility: "private" },
      });
    });
  });

  test("GET requests never send a body even when one is supplied", async () => {
    await withServer(() => jsonResponse([]), async ({ baseUrl, calls }) => {
      const client = new UebermapsClient({ baseUrl, maxRetries: 0 });
      await client.request("GET", "/maps", { body: { ignored: true } });
      const recorded = callAt(calls, 0);
      expect(recorded.body).toBe("");
      expect(recorded.headers.get("Content-Type")).toBeNull();
    });
  });

  test("MCP tools surface chaos failures as redacted error results", async () => {
    await withServer(
      () => jsonResponse({ message: "Token token=leaked-token" }, 500),
      async ({ baseUrl }) => {
        const server = createMcpServer(new UebermapsClient({ baseUrl, maxRetries: 0 }));
        const result = await server.callTool("get_map", { id: 1 });
        expect(result.isError).toBe(true);
        const text = result.content[0]?.text ?? "";
        expect(text.startsWith("500:")).toBe(true);
        expect(text).not.toContain("leaked-token");
        expect(text).toContain("[REDACTED]");
      }
    );
  });

  test("MCP tools resolve on an empty 204 payload", async () => {
    await withServer(() => emptyResponse(204), async ({ baseUrl }) => {
      const server = createMcpServer(new UebermapsClient({ baseUrl, maxRetries: 0 }));
      const result = await server.callTool("delete_spot", { id: 2 });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    });
  });
});
