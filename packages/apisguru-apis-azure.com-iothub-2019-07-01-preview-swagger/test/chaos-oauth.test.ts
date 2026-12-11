import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { HUB, HUB_PARAMS } from "./fixtures";
import { empty, json, withServer } from "./mock-server";

const BASE_DELAY = 1;

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share one in-flight refresh", async () => {
    let refreshes = 0;
    await withServer(
      () => json(HUB),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: async () => {
            refreshes += 1;
            await Bun.sleep(15);
            return `token-${refreshes}`;
          },
        });
        const results = await Promise.all([
          client.iotHubResourceGet(HUB_PARAMS),
          client.iotHubResourceGet(HUB_PARAMS),
          client.operationsList(),
          client.iotHubResourceListKeys(HUB_PARAMS),
          client.iotHubResourceGetStats(HUB_PARAMS),
          client.iotHubResourceGetQuotaMetrics(HUB_PARAMS),
        ]);
        expect(results).toHaveLength(6);
        expect(refreshes).toBe(1);
        expect(server.requests).toHaveLength(6);
        for (const request of server.requests) {
          expect(request.headers.get("Authorization")).toBe("Bearer token-1");
        }
      }
    );
  });

  test("refreshes again after the in-flight refresh settles", async () => {
    let refreshes = 0;
    await withServer(
      () => json(HUB),
      async (server) => {
        const client = createClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: async () => {
            refreshes += 1;
            return `token-${refreshes}`;
          },
        });
        await client.iotHubResourceGet(HUB_PARAMS);
        await client.iotHubResourceGet(HUB_PARAMS);
        expect(refreshes).toBe(2);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
        expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
      }
    );
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    let attempts = 0;
    await withServer(
      () => json(HUB),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: async () => {
            attempts += 1;
            if (attempts === 1) {
              throw new Error("refresh failed");
            }
            return "recovered-token";
          },
        });
        await expect(client.iotHubResourceGet(HUB_PARAMS)).rejects.toThrow("refresh failed");
        await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
        expect(attempts).toBe(2);
        expect(server.requests).toHaveLength(1);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
      }
    );
  });

  test("one failed refresh does not poison concurrent waiters", async () => {
    let attempts = 0;
    await withServer(
      () => json(HUB),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: async () => {
            attempts += 1;
            await Bun.sleep(5);
            if (attempts === 1) {
              throw new Error("refresh failed once");
            }
            return "second-token";
          },
        });
        const settled = await Promise.allSettled([
          client.iotHubResourceGet(HUB_PARAMS),
          client.iotHubResourceGet(HUB_PARAMS),
          client.iotHubResourceGet(HUB_PARAMS),
        ]);
        expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
        expect(attempts).toBe(1);
        await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
        expect(attempts).toBe(2);
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("a refresh during a 429 retry reuses the same single-flight promise", async () => {
    let refreshes = 0;
    await withServer(
      (_request, index) => (index === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(HUB)),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          baseDelayMs: BASE_DELAY,
          maxRetries: 1,
          accessToken: async () => {
            refreshes += 1;
            await Bun.sleep(5);
            return "retry-token";
          },
        });
        await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
        expect(server.requests).toHaveLength(2);
        expect(refreshes).toBe(2);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer retry-token");
        expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer retry-token");
      }
    );
  });

  test("concurrent callers racing a 401 all observe the redacted ApiError", async () => {
    const secret = "race-secret-token";
    await withServer(
      () => json({ code: "Unauthorized" }, 401),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: secret,
        });
        const settled = await Promise.all([
          client.iotHubResourceGet(HUB_PARAMS).catch((err: unknown) => err),
          client.iotHubResourceGet(HUB_PARAMS).catch((err: unknown) => err),
        ]);
        for (const entry of settled) {
          expect(entry instanceof ApiError).toBe(true);
          if (entry instanceof ApiError) {
            expect(entry.status).toBe(401);
            expect(entry.message).not.toContain(secret);
          }
        }
        expect(server.requests).toHaveLength(2);
      }
    );
  });

  test("a hanging refresh does not leak into a later request once aborted", async () => {
    let refreshes = 0;
    await withServer(
      () => json(HUB),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          maxRetries: 0,
          accessToken: async () => {
            refreshes += 1;
            if (refreshes === 1) {
              await Bun.sleep(40);
              throw new Error("slow refresh failed");
            }
            return "fast-token";
          },
        });
        const first = client.iotHubResourceGet(HUB_PARAMS).catch((err: unknown) => err);
        const second = client.iotHubResourceGet(HUB_PARAMS).catch((err: unknown) => err);
        const errors = await Promise.all([first, second]);
        for (const entry of errors) {
          expect(entry instanceof Error).toBe(true);
        }
        expect(refreshes).toBe(1);
        await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
        expect(refreshes).toBe(2);
        expect(server.requests).toHaveLength(1);
      }
    );
  });

  test("static string tokens skip the refresh path entirely", async () => {
    await withServer(
      () => empty(204),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: "static-token" });
        await client.iotHubResourceDelete(HUB_PARAMS);
        expect(server.requests).toHaveLength(1);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer static-token");
      }
    );
  });
});
