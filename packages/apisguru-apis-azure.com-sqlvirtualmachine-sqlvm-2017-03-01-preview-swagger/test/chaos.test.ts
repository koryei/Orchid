import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type SqlVirtualMachineGroup } from "../src/client";
import { createMockServer, empty, json, text, type MockServer, type Responder } from "./support/mock";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function server(fallback?: Responder): MockServer {
  const created = createMockServer(fallback);
  servers.push(created);
  return created;
}

function clientFor(
  mock: MockServer,
  overrides: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}
): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 2_000,
    baseDelayMs: overrides.baseDelayMs ?? 1,
  });
}

const GROUP_RESOURCE: SqlVirtualMachineGroup = {
  id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/g",
  location: "northeurope",
  name: "g",
  properties: { provisioningState: "Succeeded" },
};

const GROUP_PARAMS = { subscriptionId: "s", resourceGroupName: "rg", sqlVirtualMachineGroupName: "g" };

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

describe("stateful chaos mock: retry and backoff", () => {
  test("429 with Retry-After backs off before succeeding", async () => {
    const mock = server(() => json(GROUP_RESOURCE));
    mock.script(() => json({ message: "slow down" }, 429, { "Retry-After": "0.4" }));
    const client = clientFor(mock);
    const started = performance.now();
    const result = await client.sqlVirtualMachineGroupsGet(GROUP_PARAMS);
    const elapsed = performance.now() - started;
    expect(result.name).toBe("g");
    expect(mock.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(350);
    expect(mock.requests[1]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("429 without Retry-After falls back to the exponential base delay", async () => {
    const mock = server();
    mock.script(() => json({ message: "slow down" }, 429));
    const client = clientFor(mock, { baseDelayMs: 20 });
    const started = performance.now();
    await client.operationsList();
    expect(performance.now() - started).toBeGreaterThanOrEqual(15);
    expect(mock.requests).toHaveLength(2);
  });

  test("exhausted 429 surfaces ApiError with the parsed body", async () => {
    const mock = server();
    mock.script(
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })
    );
    const error = await capture(clientFor(mock).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(mock.requests).toHaveLength(3);
  });

  test("502 transient outage is retried then succeeds", async () => {
    const mock = server(() => json({ value: [GROUP_RESOURCE] }));
    mock.script(() => text("bad gateway", 502));
    const result = await clientFor(mock).sqlVirtualMachinesList({ subscriptionId: "s" });
    expect(result.value).toHaveLength(1);
    expect(mock.requests).toHaveLength(2);
  });

  test("503 twice is retried until the retry budget is spent", async () => {
    const mock = server(() => json({ value: [GROUP_RESOURCE] }));
    mock.script(
      () => text("unavailable", 503),
      () => text("unavailable", 503)
    );
    const result = await clientFor(mock).sqlVirtualMachineGroupsList({ subscriptionId: "s" });
    expect(result.value?.[0]?.name).toBe("g");
    expect(mock.requests).toHaveLength(3);
  });

  test("exhausted 504 keeps the raw text body", async () => {
    const mock = server(() => text("gateway timeout", 504));
    const error = await capture(clientFor(mock, { maxRetries: 1 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
    }
    expect(mock.requests).toHaveLength(2);
  });

  test("no retry happens when maxRetries is zero", async () => {
    const mock = server();
    mock.script(() => json({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const error = await capture(clientFor(mock, { maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    expect(mock.requests).toHaveLength(1);
  });

  test("a stateful 503, 429, 200 sequence ends in success", async () => {
    const mock = server(() => json(GROUP_RESOURCE));
    mock.script(
      () => text("unavailable", 503),
      () => json({ message: "slow down" }, 429, { "Retry-After": "0" })
    );
    const result = await clientFor(mock).sqlVirtualMachineGroupsGet(GROUP_PARAMS);
    expect(result.name).toBe("g");
    expect(mock.requests.map((request) => request.method)).toEqual(["GET", "GET", "GET"]);
  });
});

describe("stateful chaos mock: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const mock = server();
    mock.script(mock.hang());
    const error = await capture(clientFor(mock, { maxRetries: 0, timeoutMs: 40 }).operationsList());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      const aborted =
        error.name === "AbortError" || error.name === "TimeoutError" || /abort/i.test(error.message);
      expect(aborted).toBe(true);
    }
    expect(mock.requests).toHaveLength(1);
  });

  test("a timed out attempt is retried and can recover", async () => {
    const mock = server();
    mock.script(mock.hang(), () => json({ value: [{ name: "op" }] }));
    const result = await clientFor(mock, { maxRetries: 1, timeoutMs: 40 }).operationsList();
    expect(result.value?.[0]?.name).toBe("op");
    expect(mock.requests).toHaveLength(2);
  });

  test("the caller signal cancels an in-flight request", async () => {
    const mock = server();
    mock.script(mock.hang());
    const controller = new AbortController();
    const pending = clientFor(mock, { maxRetries: 0 }).operationsList({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await capture(pending);
    expect(error instanceof Error).toBe(true);
  });
});

describe("stateful chaos mock: payload edge cases", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const mock = server();
    mock.script(() => text("{not-json", 200));
    const error = await capture(clientFor(mock, { maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text", async () => {
    const mock = server();
    mock.script(() => text("<html>boom</html>", 500));
    const error = await capture(clientFor(mock, { maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
    expect(mock.requests).toHaveLength(1);
  });

  test("an empty 204 delete resolves to undefined", async () => {
    const mock = server();
    mock.script(() => empty(204));
    const result = await clientFor(mock).sqlVirtualMachinesDelete({
      subscriptionId: "s",
      resourceGroupName: "rg",
      sqlVirtualMachineName: "vm",
    });
    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const mock = server();
    mock.script(() => empty(200));
    const result = await clientFor(mock).sqlVirtualMachineGroupsListByResourceGroup({
      subscriptionId: "s",
      resourceGroupName: "rg",
    });
    expect(result).toBeUndefined();
  });

  test("a retried PUT re-sends an identical body", async () => {
    const mock = server();
    mock.script(() => text("unavailable", 503));
    await clientFor(mock).sqlVirtualMachineGroupsUpdate(GROUP_PARAMS, { tags: { env: "chaos" } });
    expect(mock.requests).toHaveLength(2);
    const bodies = mock.requests.map((request) => request.body);
    expect(bodies[0]).toBe(JSON.stringify({ tags: { env: "chaos" } }));
    expect(bodies[1]).toBe(bodies[0]);
    expect(mock.requests[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("non-retryable 401 is surfaced immediately", async () => {
    const mock = server();
    mock.script(() => json({ message: "expired" }, 401));
    const error = await capture(clientFor(mock, { maxRetries: 3 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(mock.requests).toHaveLength(1);
  });

  test("concurrent calls each resolve against a stateful server", async () => {
    const mock = server();
    mock.script(() => text("unavailable", 503));
    const client = clientFor(mock);
    const results = await Promise.all([
      client.operationsList(),
      client.sqlVirtualMachineGroupsList({ subscriptionId: "s" }),
      client.sqlVirtualMachinesList({ subscriptionId: "s" }),
    ]);
    expect(results).toHaveLength(3);
    expect(mock.requests).toHaveLength(4);
    expect(mock.requests.every((request) => request.url.pathname.startsWith("/"))).toBe(true);
  });
});
