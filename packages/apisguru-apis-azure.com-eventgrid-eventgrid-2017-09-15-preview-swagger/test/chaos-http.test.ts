import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type Topic } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { emptyResponse, jsonResponse, rejection, scripted, StatefulMock } from "./mock-server";

const TOPIC: Topic = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/topic1",
  name: "topic1",
  type: "Microsoft.EventGrid/topics",
  location: "westus2",
  properties: { provisioningState: "Succeeded" },
};

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", topicName: "topic1" };

function client(mock: StatefulMock, overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3, ...overrides });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries after a 429 that carries Retry-After and then succeeds", async () => {
    const mock = new StatefulMock(
      scripted([jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }), jsonResponse(TOPIC)])
    );
    const result = await client(mock).topicsGet(PARAMS);
    expect(result).toEqual(TOPIC);
    expect(mock.count).toBe(2);
  });

  test("gives up with ApiError 429 once retries are exhausted", async () => {
    const mock = new StatefulMock(() => jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const error = await rejection(client(mock, { maxRetries: 2 }).topicsGet(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(429);
    expect(mock.count).toBe(3);
  });

  test("a hostile Retry-After header cannot stall the client for long", async () => {
    const mock = new StatefulMock(
      scripted([jsonResponse({}, 429, { "Retry-After": "999999" }), jsonResponse(TOPIC)])
    );
    const started = performance.now();
    await expect(client(mock, { maxRetries: 1 }).topicsGet(PARAMS)).resolves.toEqual(TOPIC);
    expect(performance.now() - started).toBeLessThan(5_000);
  });

  test("a non-numeric Retry-After falls back to the exponential base delay", async () => {
    const mock = new StatefulMock(
      scripted([jsonResponse({}, 429, { "Retry-After": "not-a-number" }), jsonResponse(TOPIC)])
    );
    await expect(client(mock, { baseDelayMs: 1 }).topicsGet(PARAMS)).resolves.toEqual(TOPIC);
    expect(mock.count).toBe(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers from 502, 503 and 504 in sequence", async () => {
    const mock = new StatefulMock(
      scripted([
        jsonResponse({ message: "bad gateway" }, 502),
        jsonResponse({ message: "unavailable" }, 503),
        jsonResponse({ message: "timeout" }, 504),
        jsonResponse(TOPIC),
      ])
    );
    await expect(client(mock, { maxRetries: 3 }).topicsGet(PARAMS)).resolves.toEqual(TOPIC);
    expect(mock.count).toBe(4);
  });

  test("surfaces the last status when the outage never clears", async () => {
    const mock = new StatefulMock(() => jsonResponse({ message: "unavailable" }, 503));
    const error = await rejection(client(mock, { maxRetries: 1 }).topicsGet(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(503);
    expect(mock.count).toBe(2);
  });

  test("does not retry a 500 that is not in the retryable set", async () => {
    const mock = new StatefulMock(() => jsonResponse({ message: "boom" }, 500));
    const error = await rejection(client(mock, { maxRetries: 3 }).topicsGet(PARAMS));
    expect((error as ApiError).status).toBe(500);
    expect(mock.count).toBe(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const mock = new StatefulMock(
      scripted([Promise.reject(new TypeError("fetch failed")), jsonResponse({ value: [TOPIC] })])
    );
    const result = await client(mock, { maxRetries: 2 }).topicsListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(result.value).toEqual([TOPIC]);
    expect(mock.count).toBe(2);
  });

  test("rethrows the network error after the retry budget is spent", async () => {
    const mock = new StatefulMock(() => Promise.reject(new TypeError("fetch failed")));
    const error = await rejection(client(mock, { maxRetries: 1 }).topicsGet(PARAMS));
    expect(error.message).toBe("fetch failed");
    expect(mock.count).toBe(2);
  });
});

describe("chaos: timeouts via AbortController", () => {
  test("aborts a hanging request when the per-attempt timeout elapses", async () => {
    const mock = new StatefulMock(() => new Promise<Response>(() => undefined));
    const error = await rejection(client(mock, { timeoutMs: 10, maxRetries: 0 }).topicsGet(PARAMS));
    expect(error.name).toBe("AbortError");
    expect(mock.count).toBe(1);
  });

  test("forwarded caller abort rejects the in-flight request", async () => {
    const controller = new AbortController();
    const mock = new StatefulMock(() => new Promise<Response>(() => undefined));
    const pending = client(mock, { timeoutMs: 5_000, maxRetries: 0 }).topicsGet(PARAMS, {
      signal: controller.signal,
    });
    controller.abort();
    const error = await rejection(pending);
    expect(error.name).toBe("AbortError");
  });

  test("an already aborted caller signal rejects before any request is sent", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = new StatefulMock(() => jsonResponse(TOPIC));
    const error = await rejection(
      client(mock, { maxRetries: 0 }).topicsGet(PARAMS, { signal: controller.signal })
    );
    expect(error.name).toBe("AbortError");
    expect(mock.count).toBe(0);
  });

  test("a slow but successful response under the timeout is returned", async () => {
    const mock = new StatefulMock(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => resolve(jsonResponse(TOPIC)), 5);
        })
    );
    await expect(client(mock, { timeoutMs: 2_000, maxRetries: 0 }).topicsGet(PARAMS)).resolves.toEqual(TOPIC);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const mock = new StatefulMock(() => new Response("{oops", { status: 200 }));
    const error = await rejection(client(mock).topicsGet(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).toContain("Malformed JSON");
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const mock = new StatefulMock(() => new Response("<html>gateway</html>", { status: 400 }));
    const error = await rejection(client(mock).topicsGet(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).body).toBe("<html>gateway</html>");
  });

  test("a 204 No Content resolves to undefined", async () => {
    const mock = new StatefulMock(() => emptyResponse(204));
    await expect(client(mock).topicsDelete(PARAMS)).resolves.toBeUndefined();
  });

  test("a 202 Accepted with an empty body resolves to undefined", async () => {
    const mock = new StatefulMock(() => emptyResponse(202));
    await expect(
      client(mock).eventSubscriptionsDelete({
        scope: "subscriptions/sub",
        eventSubscriptionName: "es1",
      })
    ).resolves.toBeUndefined();
  });

  test("the MCP server serializes an empty 204 result as null", async () => {
    const mock = new StatefulMock(() => emptyResponse(204));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("topics_delete", PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("the MCP server reports malformed JSON as a tool error", async () => {
    const mock = new StatefulMock(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("topics_get", PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });
});
