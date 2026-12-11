import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, ServiceFabricMeshClient, type OperationListResult } from "../src/client";
import { MAX_BACKOFF_MS, pause, retryDelay } from "../src/retry";
import { startChaosServer, timed, timedError, type ChaosServer } from "./chaos";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";
const OK: OperationListResult = { value: [{ name: "Microsoft.ServiceFabricMesh/applications/write" }] };

const servers: ChaosServer[] = [];

function serve(steps: Parameters<typeof startChaosServer>[0]): ChaosServer {
  const server = startChaosServer(steps);
  servers.push(server);
  return server;
}

function clientFor(server: ChaosServer, extra: Record<string, unknown> = {}): ServiceFabricMeshClient {
  return new ServiceFabricMeshClient({
    baseUrl: server.url,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...extra,
  });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("chaos: 429 rate limiting", () => {
  test("backs off on Retry-After then succeeds", async () => {
    const server = serve([
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", body: OK },
    ]);
    const result = await clientFor(server).operationsList();
    expect(result).toEqual(OK);
    expect(server.hits).toHaveLength(2);
  });

  test("surfaces ApiError when 429 persists past the retry budget", async () => {
    const server = serve([
      { kind: "json", status: 429, body: { message: "throttled" }, headers: { "Retry-After": "0" } },
    ]);
    const { error } = await timedError(() => clientFor(server, { maxRetries: 2 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(server.hits).toHaveLength(3);
  });

  test("honours a fractional Retry-After without spinning", async () => {
    const server = serve([
      { kind: "json", status: 429, headers: { "Retry-After": "0.02" } },
      { kind: "json", body: OK },
    ]);
    const { value, ms } = await timed(() => clientFor(server).operationsList());
    expect(value).toEqual(OK);
    expect(ms).toBeGreaterThanOrEqual(10);
    expect(server.hits).toHaveLength(2);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", () => {
    expect(retryDelay("3600", 5, 0)).toBe(MAX_BACKOFF_MS);
    expect(retryDelay("1", 5, 0)).toBe(1_000);
    expect(retryDelay(null, 5, 2)).toBe(15);
    expect(retryDelay("not-a-date", 5, 1)).toBe(10);
  });

  test("parses an HTTP-date Retry-After", () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    expect(retryDelay(past, 5, 0)).toBe(0);
    const future = new Date(Date.now() + 1_000).toUTCString();
    const delay = retryDelay(future, 5, 0);
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(MAX_BACKOFF_MS);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502, 503 and 504 in order before succeeding", async () => {
    const server = serve([
      { kind: "text", status: 502, text: "bad gateway" },
      { kind: "text", status: 503, text: "unavailable" },
      { kind: "text", status: 504, text: "gateway timeout" },
      { kind: "json", body: OK },
    ]);
    const result = await clientFor(server, { maxRetries: 3 }).operationsList();
    expect(result).toEqual(OK);
    expect(server.hits).toHaveLength(4);
  });

  test("keeps the same method, path and api-version across every retry", async () => {
    const server = serve([
      { kind: "text", status: 503, text: "unavailable" },
      { kind: "text", status: 502, text: "bad gateway" },
      { kind: "json", body: OK },
    ]);
    await clientFor(server, { maxRetries: 2 }).applicationListByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(server.hits).toHaveLength(3);
    for (const hit of server.hits) {
      expect(hit.method).toBe("GET");
      expect(hit.path).toBe(
        `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabricMesh/applications`
      );
      expect(hit.apiVersion).toBe("2018-09-01-preview");
    }
  });

  test("does not retry a terminal 500", async () => {
    const server = serve([{ kind: "json", status: 500, body: { code: "InternalError" } }]);
    const { error } = await timedError(() => clientFor(server).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ code: "InternalError" });
    }
    expect(server.hits).toHaveLength(1);
  });

  test("does not retry 404 and preserves the parsed error body", async () => {
    const server = serve([{ kind: "json", status: 404, body: { error: { code: "NotFound" } } }]);
    const { error } = await timedError(() => clientFor(server).applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "app"));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(server.hits).toHaveLength(1);
  });

  test("does not retry an unauthorized response", async () => {
    const server = serve([{ kind: "json", status: 401, body: { message: "expired" } }]);
    const { error } = await timedError(() => clientFor(server).operationsList());
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toHaveLength(1);
  });

  test("maxRetries zero means exactly one attempt", async () => {
    const server = serve([{ kind: "text", status: 503, text: "unavailable" }]);
    await timedError(() => clientFor(server, { maxRetries: 0 }).operationsList());
    expect(server.hits).toHaveLength(1);
  });

  test("retries a transport failure and then succeeds", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    let attempts = 0;
    const flaky = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return fetch(input, init);
    };
    const client = new ServiceFabricMeshClient({ baseUrl: server.url, fetch: flaky, baseDelayMs: 1, maxRetries: 1 });
    expect(await client.operationsList()).toEqual(OK);
    expect(attempts).toBe(2);
  });

  test("wraps a persistent transport failure with the method and path", async () => {
    const client = new ServiceFabricMeshClient({
      fetch: async () => {
        throw new TypeError("socket hang up");
      },
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const { error } = await timedError(() => client.operationsList());
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toContain(
      "Request failed: GET /providers/Microsoft.ServiceFabricMesh/operations"
    );
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request on the per-attempt timeout", async () => {
    const server = serve([{ kind: "hang", ms: 5_000 }]);
    const { error } = await timedError(() =>
      clientFor(server, { timeoutMs: 25, maxRetries: 0 }).operationsList()
    );
    expect(error instanceof Error).toBe(true);
    expect(server.hits).toHaveLength(1);
  });

  test("aborts on an external signal while the upstream hangs", async () => {
    const server = serve([{ kind: "hang", ms: 5_000 }]);
    const controller = new AbortController();
    const pending = clientFor(server, { timeoutMs: 10_000 }).operationsList({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const { error } = await timedError(() => pending);
    expect(error instanceof Error).toBe(true);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const server = serve([{ kind: "json", body: OK }]);
    const controller = new AbortController();
    controller.abort();
    const { error } = await timedError(() => clientFor(server).operationsList({ signal: controller.signal }));
    expect(error instanceof Error ? error.message : "").toContain("Request aborted");
    expect(server.hits).toHaveLength(0);
  });

  test("aborting during backoff stops the retry loop promptly", async () => {
    const server = serve([{ kind: "json", status: 429, headers: { "Retry-After": "5" } }]);
    const controller = new AbortController();
    const pending = clientFor(server, { maxRetries: 3 }).operationsList({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const { ms } = await timedError(() => pending);
    expect(ms).toBeLessThan(1_000);
    expect(server.hits).toHaveLength(1);
  });

  test("pause rejects immediately for an aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(pause(1_000, controller.signal)).rejects.toThrow("Request aborted");
    await pause(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200", async () => {
    const server = serve([{ kind: "text", status: 200, text: '{"value":[{"name":"trunc' }]);
    const { error } = await timedError(() => clientFor(server).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw text of a malformed error body", async () => {
    const server = serve([{ kind: "text", status: 400, text: "<html>bad request</html>" }]);
    const { error } = await timedError(() => clientFor(server).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("resolves an empty 204 delete to undefined", async () => {
    const server = serve([{ kind: "empty", status: 204 }]);
    const result = await clientFor(server).applicationDelete(SUBSCRIPTION, RESOURCE_GROUP, "app");
    expect(result).toBeUndefined();
    expect(server.hits[0]?.method).toBe("DELETE");
  });

  test("resolves an empty 200 body to undefined", async () => {
    const server = serve([{ kind: "text", status: 200, text: "" }]);
    const result = await clientFor(server).volumeGet(SUBSCRIPTION, RESOURCE_GROUP, "volume");
    expect(result).toBeUndefined();
  });

  test("decodes a 201 create response body", async () => {
    const server = serve([{ kind: "json", status: 201, body: { name: "sampleVolume" } }]);
    const result = await clientFor(server).volumeCreate(SUBSCRIPTION, RESOURCE_GROUP, "sampleVolume", {
      location: "EastUS",
      properties: { provider: "SFAzureFile" },
    });
    expect(result).toEqual({ name: "sampleVolume" });
    expect(server.hits[0]?.method).toBe("PUT");
  });

  test("strips a polluting key from a live server response", async () => {
    const server = serve([{ kind: "text", status: 200, text: '{"value":[],"__proto__":{"polluted":"yes"}}' }]);
    const result = (await clientFor(server).operationsList()) as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(["value"]);
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("advances state across sequential calls to the same server", async () => {
    const server = serve([
      { kind: "json", body: { value: [{ name: "first" }] } },
      { kind: "json", body: { value: [{ name: "second" }] } },
    ]);
    const client = clientFor(server);
    const first = (await client.operationsList()) as OperationListResult;
    const second = (await client.operationsList()) as OperationListResult;
    expect(first.value?.[0]?.name).toBe("first");
    expect(second.value?.[0]?.name).toBe("second");
    expect(server.hits).toHaveLength(2);
  });
});
