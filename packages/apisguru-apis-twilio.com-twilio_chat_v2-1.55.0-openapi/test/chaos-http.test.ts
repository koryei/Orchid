import { describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { chaosClient, outcome, withServer } from "./chaos-harness";

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000002";
const messageSid = "IM00000000000000000000000000000004";

describe("chaos: 429 rate limiting", () => {
  test("honours a fractional Retry-After before retrying", async () => {
    await withServer(
      [
        { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
        { kind: "json", body: { services: [] } },
      ],
      async (server) => {
        const client = chaosClient(server);
        const started = Date.now();
        const result = await client.listService();
        const elapsed = Date.now() - started;
        expect(result).toEqual({ services: [] });
        expect(server.hits()).toBe(2);
        expect(elapsed).toBeGreaterThanOrEqual(40);
      }
    );
  });

  test("surfaces ApiError with the parsed body once 429 retries are exhausted", async () => {
    await withServer([{ kind: "json", status: 429, body: { code: 20429 }, headers: { "Retry-After": "0" } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 2 });
      const { error } = await outcome(client.listService());
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(429);
      expect((error as ApiError).body).toEqual({ code: 20429 });
      expect(server.hits()).toBe(3);
    });
  });

  test("ignores an unusable Retry-After header and falls back to backoff", async () => {
    await withServer(
      [
        { kind: "json", status: 429, body: {}, headers: { "Retry-After": "soon" } },
        { kind: "json", body: { services: [] } },
      ],
      async (server) => {
        const client = chaosClient(server, { baseDelayMs: 1 });
        await expect(client.listService()).resolves.toEqual({ services: [] });
        expect(server.hits()).toBe(2);
      }
    );
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502, 503 and 504 in order and then succeeds", async () => {
    await withServer(
      [
        { kind: "json", status: 502, body: { message: "bad gateway" } },
        { kind: "json", status: 503, body: { message: "unavailable" } },
        { kind: "json", status: 504, body: { message: "gateway timeout" } },
        { kind: "json", body: { services: [{ sid: serviceSid }] } },
      ],
      async (server) => {
        const client = chaosClient(server, { maxRetries: 3 });
        const result = await client.listService();
        expect(result.services).toEqual([{ sid: serviceSid }]);
        expect(server.hits()).toBe(4);
      }
    );
  });

  test("reports the last transient status when the outage never clears", async () => {
    await withServer([{ kind: "json", status: 503, body: { message: "down" } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 1 });
      const { error } = await outcome(client.fetchService(serviceSid));
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(503);
      expect(server.hits()).toBe(2);
    });
  });

  test("does not retry a 400 client error", async () => {
    await withServer([{ kind: "json", status: 400, body: { message: "bad request" } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 3 });
      await expect(client.createService({ FriendlyName: "" })).rejects.toThrow("HTTP 400");
      expect(server.hits()).toBe(1);
    });
  });

  test("retries a POST with the identical form body", async () => {
    await withServer(
      [
        { kind: "json", status: 502, body: {} },
        { kind: "json", status: 201, body: { sid: serviceSid } },
      ],
      async (server) => {
        const client = chaosClient(server);
        await client.createService({ FriendlyName: "Acme Chat" });
        const bodies = server.requests().map((entry) => entry.body);
        expect(bodies).toHaveLength(2);
        expect(new URLSearchParams(bodies[0] ?? "").get("FriendlyName")).toBe("Acme Chat");
        expect(bodies[0]).toBe(bodies[1]);
      }
    );
  });
});

describe("chaos: aborts and timeouts", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    await withServer([{ kind: "hang", ms: 400 }], async (server) => {
      const client = chaosClient(server, { maxRetries: 0, timeoutMs: 40 });
      const started = Date.now();
      const { error } = await outcome(client.listService());
      expect(error instanceof ApiError).toBe(false);
      expect(error instanceof Error).toBe(true);
      expect(Date.now() - started).toBeLessThan(350);
    });
  });

  test("recovers when the retry after a timeout succeeds", async () => {
    await withServer([{ kind: "hang", ms: 300 }, { kind: "json", body: { services: [] } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 1, timeoutMs: 40 });
      await expect(client.listService()).resolves.toEqual({ services: [] });
      expect(server.hits()).toBe(2);
    });
  });

  test("honours a caller AbortController mid-flight", async () => {
    await withServer([{ kind: "hang", ms: 300 }], async (server) => {
      const controller = new AbortController();
      const client = chaosClient(server, { maxRetries: 0, timeoutMs: 5000 });
      const pending = client.listService({}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 20);
      const { error } = await outcome(pending);
      expect(error instanceof Error).toBe(true);
    });
  });

  test("refuses to send when the caller signal is already aborted", async () => {
    await withServer([{ kind: "json", body: { services: [] } }], async (server) => {
      const controller = new AbortController();
      controller.abort();
      const client = chaosClient(server, { maxRetries: 0 });
      const { error } = await outcome(client.listService({}, { signal: controller.signal }));
      expect(error instanceof Error).toBe(true);
      expect(server.hits()).toBe(0);
    });
  });

  test("does not retry after the caller aborted", async () => {
    await withServer([{ kind: "hang", ms: 300 }], async (server) => {
      const controller = new AbortController();
      const client = chaosClient(server, { maxRetries: 3, timeoutMs: 5000 });
      const pending = client.listService({}, { signal: controller.signal });
      setTimeout(() => controller.abort(), 20);
      await outcome(pending);
      expect(server.hits()).toBe(1);
    });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    await withServer([{ kind: "text", body: '{"services": [', status: 200 }], async (server) => {
      const client = chaosClient(server, { maxRetries: 0 });
      await expect(client.listService()).rejects.toThrow("Malformed JSON response");
    });
  });

  test("keeps the raw text body of a malformed error response", async () => {
    await withServer([{ kind: "text", body: "<html>oops", status: 500 }], async (server) => {
      const client = chaosClient(server, { maxRetries: 0 });
      const { error } = await outcome(client.listService());
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(500);
      expect((error as ApiError).body).toBe("<html>oops");
    });
  });

  test("returns undefined for an empty 204 delete", async () => {
    await withServer([{ kind: "empty", status: 204 }], async (server) => {
      const client = chaosClient(server);
      await expect(client.deleteService(serviceSid)).resolves.toBeUndefined();
      expect(server.requests()[0]?.method).toBe("DELETE");
    });
  });

  test("returns undefined for a 204 on a POST update", async () => {
    await withServer([{ kind: "empty", status: 204 }], async (server) => {
      const client = chaosClient(server);
      const result = await client.updateChannel(serviceSid, channelSid, { FriendlyName: "renamed" });
      expect(result).toBeUndefined();
      expect(server.requests()[0]?.method).toBe("POST");
    });
  });

  test("treats an empty 200 body as undefined instead of failing", async () => {
    await withServer([{ kind: "text", body: "", status: 200 }], async (server) => {
      const client = chaosClient(server);
      await expect(client.fetchMessage(serviceSid, channelSid, messageSid)).resolves.toBeUndefined();
    });
  });

  test("handles a JSON null body without throwing", async () => {
    await withServer([{ kind: "text", body: "null", status: 200 }], async (server) => {
      const client = chaosClient(server);
      await expect(client.listService()).resolves.toBeNull();
    });
  });
});

describe("chaos: stateful interleaving", () => {
  test("keeps independent retry counters across concurrent requests", async () => {
    await withServer(
      [
        { kind: "json", status: 503, body: {} },
        { kind: "json", body: { services: [] } },
        { kind: "json", body: { channels: [] } },
      ],
      async (server) => {
        const client = chaosClient(server, { maxRetries: 1 });
        const [first, second] = await Promise.all([client.listService(), client.listChannel(serviceSid)]);
        expect(server.hits()).toBe(3);
        expect(JSON.stringify([first, second].sort())).toBe(
          JSON.stringify([{ channels: [] }, { services: [] }].sort())
        );
      }
    );
  });

  test("reports the failing method and endpoint template in the error message", async () => {
    await withServer([{ kind: "json", status: 404, body: { message: "not found" } }], async (server) => {
      const client = chaosClient(server, { maxRetries: 0 });
      const { error } = await outcome(client.deleteInvite(serviceSid, channelSid, "IN0001"));
      const message = error instanceof Error ? error.message : "";
      expect(message).toContain("HTTP 404");
      expect(message).toContain("DELETE");
      expect(message).toContain("/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}");
    });
  });
});
