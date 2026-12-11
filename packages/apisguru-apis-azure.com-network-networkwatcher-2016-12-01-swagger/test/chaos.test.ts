import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, NetworkWatcherClient, type FetchLike } from "../src/client";
import { emptyResponse, jsonResponse, startServer, stopAllServers, textResponse } from "./chaos-mock";

afterAll(async () => {
  await stopAllServers();
});

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-network";
const WATCHER = "watcher-eastus";
const CAPTURE = "capture-1";
const WATCHER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers/${WATCHER}`;
const CAPTURE_PATH = `${WATCHER_PATH}/packetCaptures/${CAPTURE}`;

/** A fetch that hangs until its abort signal fires, like a stalled backend. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
  });

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds then succeeds", async () => {
    const server = await startServer((_request, index) =>
      index === 0 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "1" }) : jsonResponse({ value: [] })
    );
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(result).toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(server.seen).toHaveLength(2);
  });

  test("caps a hostile Retry-After at two seconds", async () => {
    const server = await startServer((_request, index) =>
      index === 0 ? jsonResponse({}, 429, { "Retry-After": "86400" }) : jsonResponse({ value: [] })
    );
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(Date.now() - started).toBeLessThan(4_000);
    expect(server.seen).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is absent or junk", async () => {
    const server = await startServer((_request, index) =>
      index < 2 ? jsonResponse({}, 429, { "Retry-After": "soon" }) : jsonResponse({ id: "topology-id" })
    );
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 5 });
    const result = await client.getTopology(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, {
      targetResourceGroupName: RESOURCE_GROUP,
    });
    expect(result.id).toBe("topology-id");
    expect(server.seen).toHaveLength(3);
  });

  test("surfaces ApiError with the parsed body once 429 retries are exhausted", async () => {
    const server = await startServer(() => jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.seen).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then returns the payload`, async () => {
      const server = await startServer((_request, index) =>
        index === 0 ? jsonResponse({ message: `upstream ${status}` }, status) : jsonResponse({ name: WATCHER })
      );
      const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
      const watcher = await client.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, WATCHER);
      expect(watcher).toEqual({ name: WATCHER });
      expect(server.seen).toHaveLength(2);
      expect(server.seen[1]?.path).toBe(WATCHER_PATH);
    });
  }

  test("does not retry a 400 client error", async () => {
    const server = await startServer(() => jsonResponse({ message: "bad request" }, 400));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.seen).toHaveLength(1);
  });

  test("retries a network failure and succeeds on the next attempt", async () => {
    let calls = 0;
    const flaky: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("connection reset");
      }
      return jsonResponse({ value: [{ name: WATCHER }] });
    };
    const client = new NetworkWatcherClient({ fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listNetworkWatchers(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result.value?.[0]?.name).toBe(WATCHER);
    expect(calls).toBe(2);
  });

  test("wraps the final network failure in a descriptive error", async () => {
    const alwaysDown: FetchLike = async () => {
      throw new TypeError("socket hang up");
    };
    const client = new NetworkWatcherClient({ fetch: alwaysDown, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow(
      "Request failed: GET /subscriptions/"
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const client = new NetworkWatcherClient({ fetch: hangingFetch, timeoutMs: 10, maxRetries: 0 });
    await expect(client.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Request failed");
  });

  test("retries a hanging request and gives up after maxRetries", async () => {
    let calls = 0;
    const counting: FetchLike = (input, init) => {
      calls += 1;
      return hangingFetch(input, init);
    };
    const client = new NetworkWatcherClient({ fetch: counting, timeoutMs: 10, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Request failed");
    expect(calls).toBe(3);
  });

  test("a caller AbortController cancels an in-flight request", async () => {
    const client = new NetworkWatcherClient({ fetch: hangingFetch, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client
      .getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 5);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = await startServer(() => textResponse('{"value": ['));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.listAllNetworkWatchers(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body of a malformed JSON error response", async () => {
    const server = await startServer(() => textResponse("<html>gateway</html>", 500));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listAllNetworkWatchers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("treats an empty 204 as an undefined payload", async () => {
    const server = await startServer(() => emptyResponse());
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl });
    await expect(client.deleteNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, WATCHER)).resolves.toBeUndefined();
    await expect(client.deletePacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).resolves.toBeUndefined();
    await expect(client.stopPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).resolves.toBeUndefined();
    expect(server.seen.map((entry) => entry.method)).toEqual(["DELETE", "DELETE", "POST"]);
  });

  test("treats an empty 200 body as an undefined payload", async () => {
    const server = await startServer(() => new Response(null, { status: 200 }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl });
    const result = await client.getPacketCaptureStatus(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE);
    expect(result).toBeUndefined();
    expect(server.seen[0]?.path).toBe(`${CAPTURE_PATH}/queryStatus`);
  });

  test("decodes a truncated JSON body as malformed instead of crashing", async () => {
    const server = await startServer(() => textResponse('{"value":[{"name":"watcher'));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.listNetworkWatchers(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow("Malformed JSON response");
  });

  test("strips prototype-polluting keys from a hostile response", async () => {
    const server = await startServer(() =>
      textResponse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"name":"w1"}')
    );
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const watcher = await client.getNetworkWatcher(SUBSCRIPTION, RESOURCE_GROUP, WATCHER);
    const record = watcher as unknown as Record<string, unknown>;
    expect(record.name).toBe("w1");
    expect(Object.getPrototypeOf(record)).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("chaos: stateful session sequences", () => {
  test("a capture lifecycle drifts through create, status, stop and delete", async () => {
    const statuses = ["NotStarted", "Running", "Stopped"];
    const server = await startServer((request) => {
      if (request.method === "PUT") {
        return jsonResponse({ name: CAPTURE, properties: { provisioningState: "Updating" } }, 201);
      }
      if (request.path.endsWith("/queryStatus")) {
        const status = statuses.shift() ?? "Stopped";
        return jsonResponse({ name: CAPTURE, packetCaptureStatus: status });
      }
      if (request.path.endsWith("/stop")) {
        return emptyResponse(202);
      }
      return emptyResponse(204);
    });
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl });
    const created = await client.createPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE, {
      properties: { target: "vm-id", storageLocation: { storageId: "storage-id" } },
    });
    expect(created.properties?.provisioningState).toBe("Updating");
    const first = await client.getPacketCaptureStatus(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE);
    const second = await client.getPacketCaptureStatus(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE);
    expect(first.packetCaptureStatus).toBe("NotStarted");
    expect(second.packetCaptureStatus).toBe("Running");
    await expect(client.stopPacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).resolves.toBeUndefined();
    await expect(client.deletePacketCapture(SUBSCRIPTION, RESOURCE_GROUP, WATCHER, CAPTURE)).resolves.toBeUndefined();
    expect(server.seen.map((entry) => entry.method)).toEqual(["PUT", "POST", "POST", "POST", "DELETE"]);
  });

  test("every request carries the api-version query parameter", async () => {
    const server = await startServer(() => jsonResponse({ value: [] }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, apiVersion: "2077-01-01" });
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    await client.listNetworkWatchers(SUBSCRIPTION, RESOURCE_GROUP);
    expect(server.seen.map((entry) => entry.apiVersion)).toEqual(["2077-01-01", "2077-01-01"]);
  });

  test("a token rotated mid-flight is used by the next request", async () => {
    const server = await startServer(() => jsonResponse({ value: [] }));
    const client = new NetworkWatcherClient({ baseUrl: server.baseUrl, token: "token-a" });
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    client.setToken("token-b");
    await client.listAllNetworkWatchers(SUBSCRIPTION);
    expect(server.seen.map((entry) => entry.authorization)).toEqual(["Bearer token-a", "Bearer token-b"]);
  });
});
