import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import {
  clientFor,
  emptyResponse,
  jsonResponse,
  passThroughFetch,
  startChaosServer,
  truncatedJson,
  type ChaosServer,
} from "./chaos-mock";

let server: ChaosServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

function serve(handler: Parameters<typeof startChaosServer>[0]): ChaosServer {
  server?.stop();
  server = startChaosServer(handler);
  return server;
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const mock = serve((_request, index) =>
      index < 2
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "1" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    const result = await clientFor(mock).operationsList();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(mock.calls).toHaveLength(3);
    expect(elapsed).toBeGreaterThanOrEqual(1_800);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const mock = serve((_request, index) =>
      index === 0
        ? jsonResponse({ message: "throttled" }, 429)
        : jsonResponse({ value: [{ name: `attempt-${index}` }] })
    );
    const result = await clientFor(mock, { baseDelayMs: 5 }).operationsList();
    expect(result.value?.[0]?.name).toBe("attempt-1");
    expect(mock.calls).toHaveLength(2);
  });

  test("caps an absurd Retry-After so a hostile header cannot stall the client", async () => {
    const mock = serve((_request, index) =>
      index === 0
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "99999" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    await clientFor(mock).operationsList();
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces the 429 as ApiError once retries are exhausted", async () => {
    const mock = serve(() => jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" }));
    const error = await clientFor(mock, { maxRetries: 2 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(mock.calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      const mock = serve((_request, index) =>
        index < 2 ? jsonResponse({ code: String(status) }, status) : jsonResponse({ value: [] })
      );
      await expect(clientFor(mock).operationsList()).resolves.toEqual({ value: [] });
      expect(mock.calls).toHaveLength(3);
    });
  }

  test("gives up after maxRetries with the last 503 payload", async () => {
    const mock = serve((_request, index) => jsonResponse({ code: "503", attempt: index }, 503));
    const error = await clientFor(mock, { maxRetries: 3 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", attempt: 3 });
    }
    expect(mock.calls).toHaveLength(4);
  });

  test("does not retry a 500", async () => {
    const mock = serve(() => jsonResponse({ code: "500" }, 500));
    await expect(clientFor(mock).operationsList()).rejects.toThrow("HTTP 500");
    expect(mock.calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const mock = serve(() => jsonResponse({ value: [{ name: "ok" }] }));
    let failures = 1;
    const flaky = (async (input: string | URL | Request, init?: RequestInit) => {
      if (failures > 0) {
        failures -= 1;
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return fetch(input, init);
    }) as typeof passThroughFetch;
    const client = new OrchidClient({
      baseUrl: mock.url,
      fetch: flaky,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("ok");
    expect(mock.calls).toHaveLength(1);
  });

  test("rethrows the network failure when retries are exhausted", async () => {
    const alwaysFails = (async () => {
      throw new TypeError("fetch failed: ENOTFOUND");
    }) as typeof passThroughFetch;
    const client = new OrchidClient({ fetch: alwaysFails, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).rejects.toThrow("ENOTFOUND");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request with AbortController after timeoutMs", async () => {
    const mock = serve(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return jsonResponse({ value: [] });
    });
    const started = Date.now();
    const error = await clientFor(mock, { timeoutMs: 20, maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(String((error as Error).name)).toMatch(/Abort|Timeout/);
  });

  test("a caller signal aborts an in-flight request", async () => {
    const mock = serve(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return jsonResponse({ value: [] });
    });
    const controller = new AbortController();
    const pending = clientFor(mock, { timeoutMs: 10_000, maxRetries: 0 }).operationsList(
      {},
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });

  test("an already aborted signal stops a retry loop instead of hammering the server", async () => {
    const mock = serve(() => jsonResponse({ message: "down" }, 503));
    const controller = new AbortController();
    controller.abort();
    const error = await clientFor(mock, { maxRetries: 3, baseDelayMs: 5 })
      .operationsList({}, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.calls.length).toBeLessThanOrEqual(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200", async () => {
    const mock = serve(() => new Response("{not-json", { status: 200 }));
    await expect(clientFor(mock, { maxRetries: 0 }).operationsList()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects a truncated ReadableStream body", async () => {
    const mock = serve(() => truncatedJson('{"value":[{"name":"a"}'));
    await expect(clientFor(mock, { maxRetries: 0 }).operationsList()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const mock = serve(() => new Response("<html>gateway</html>", { status: 400 }));
    const error = await clientFor(mock, { maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("treats an empty 200 body as undefined", async () => {
    const mock = serve(() => new Response("", { status: 200 }));
    await expect(clientFor(mock).operationsList()).resolves.toBeUndefined();
  });

  test("tolerates empty 204 responses for DELETE and PUT", async () => {
    const mock = serve(() => emptyResponse(204));
    const client = clientFor(mock);
    const scope = { subscriptionId: "s", resourceGroupName: "rg", resourceName: "hub" };
    await expect(client.iotHubResourceDelete(scope)).resolves.toBeUndefined();
    await expect(
      client.iotHubResourceDeleteEventHubConsumerGroup({
        ...scope,
        eventHubEndpointName: "events",
        name: "cg",
      })
    ).resolves.toBeUndefined();
    expect(mock.calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("propagates a JSON error body from a 404", async () => {
    const mock = serve(() =>
      jsonResponse({ code: "ResourceNotFound", message: "hub not found" }, 404)
    );
    const error = await clientFor(mock)
      .iotHubResourceGet({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "hub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "ResourceNotFound", message: "hub not found" });
    }
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: request shaping under load", () => {
  test("sends the api-version, bearer token and body on every attempt", async () => {
    const mock = serve((_request, index) =>
      index === 0 ? jsonResponse({ message: "retry" }, 503) : jsonResponse({ name: "hub" })
    );
    const client = clientFor(mock, { accessToken: "abc123" });
    await client.iotHubResourceCreateOrUpdate({
      subscriptionId: "s",
      resourceGroupName: "rg",
      resourceName: "hub",
      ifMatch: "etag-1",
      body: { location: "westus" },
    });
    expect(mock.calls).toHaveLength(2);
    for (const call of mock.calls) {
      expect(call.method).toBe("PUT");
      expect(call.url.searchParams.get("api-version")).toBe("2018-12-01-preview");
      expect(call.headers.get("Authorization")).toBe("Bearer abc123");
      expect(call.headers.get("If-Match")).toBe("etag-1");
      expect(call.body).toBe(JSON.stringify({ location: "westus" }));
    }
  });

  test("rejects header values containing CRLF before sending", async () => {
    const mock = serve(() => jsonResponse({ value: [] }));
    const client = clientFor(mock, { headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });

  test("keeps concurrent requests isolated from each other", async () => {
    const mock = serve(async (request) => {
      const id = request.path.split("/").pop() ?? "none";
      await new Promise((resolve) => setTimeout(resolve, id === "slow" ? 25 : 1));
      return jsonResponse({ name: id });
    });
    const client = clientFor(mock);
    const scope = { subscriptionId: "s", resourceGroupName: "rg" };
    const [slow, fast] = await Promise.all([
      client.iotHubResourceGet({ ...scope, resourceName: "slow" }),
      client.iotHubResourceGet({ ...scope, resourceName: "fast" }),
    ]);
    expect(slow.name).toBe("slow");
    expect(fast.name).toBe("fast");
    expect(mock.calls).toHaveLength(2);
  });
});
