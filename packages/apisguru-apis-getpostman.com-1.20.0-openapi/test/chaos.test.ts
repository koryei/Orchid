import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseRetryAfter, type FetchLike } from "../src/client";
import { emptyReply, jsonReply, sleep, startChaosServer, type ChaosServer } from "./chaos-helpers";

const servers: ChaosServer[] = [];

function server(responder: Parameters<typeof startChaosServer>[0]): ChaosServer {
  const created = startChaosServer(responder);
  servers.push(created);
  return created;
}

function clientFor(chaos: ChaosServer, overrides: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: chaos.baseUrl, baseDelayMs: 1, maxRetries: 2, ...overrides });
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("429 rate limiting", () => {
  test("retries after Retry-After and then succeeds", async () => {
    const chaos = server((_request, index) =>
      index === 1
        ? jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.01" })
        : jsonReply({ mocks: [{ id: "m1" }] })
    );
    const client = clientFor(chaos);
    const started = performance.now();
    const result = await client.allMocks();
    const elapsed = performance.now() - started;
    expect(result).toEqual({ mocks: [{ id: "m1" }] });
    expect(chaos.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(8);
  });

  test("retries every 429 until the retry budget is exhausted", async () => {
    const chaos = server(() => jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.005" }));
    const client = clientFor(chaos, { maxRetries: 2 });
    const error = await client.allMonitors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { name: "rateLimitError" } });
    }
    expect(chaos.requests).toHaveLength(3);
  });

  test("falls back to exponential delay when Retry-After is absent", async () => {
    const chaos = server((_request, index) =>
      index <= 3 ? jsonReply({ error: { name: "rateLimitError" } }, 429) : jsonReply({ workspaces: [] })
    );
    const client = clientFor(chaos, { baseDelayMs: 2, maxRetries: 3 });
    await expect(client.allWorkspaces()).resolves.toEqual({ workspaces: [] });
    expect(chaos.requests).toHaveLength(4);
  });

  test("parseRetryAfter understands seconds, HTTP dates and garbage", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("0")).toBeNull();
    expect(parseRetryAfter("0.05")).toBe(50);
    expect(parseRetryAfter("3600")).toBe(2000);
    expect(parseRetryAfter("not-a-date")).toBeNull();
    const future = new Date(Date.now() + 60_000).toUTCString();
    expect(parseRetryAfter(future)).toBe(2000);
    const past = new Date(Date.now() - 60_000).toUTCString();
    expect(parseRetryAfter(past)).toBeNull();
  });
});

describe("transient upstream outages", () => {
  test("retries a 502 and returns the recovered payload", async () => {
    const chaos = server((_request, index) =>
      index === 1 ? jsonReply({ error: { name: "badGateway" } }, 502) : jsonReply({ environments: [{ uid: "e1" }] })
    );
    const client = clientFor(chaos);
    await expect(client.allEnvironments()).resolves.toEqual({ environments: [{ uid: "e1" }] });
    expect(chaos.requests).toHaveLength(2);
  });

  test("retries a 503 and returns the recovered payload", async () => {
    const chaos = server((_request, index) =>
      index === 1 ? jsonReply({ error: { name: "serviceUnavailable" } }, 503) : jsonReply({ monitors: [] })
    );
    const client = clientFor(chaos);
    await expect(client.allMonitors()).resolves.toEqual({ monitors: [] });
    expect(chaos.requests).toHaveLength(2);
  });

  test("retries a 504 and returns the recovered payload", async () => {
    const chaos = server((_request, index) =>
      index === 1 ? jsonReply({ error: { name: "gatewayTimeout" } }, 504) : jsonReply({ collections: [] })
    );
    const client = clientFor(chaos);
    await expect(client.allCollections()).resolves.toEqual({ collections: [] });
    expect(chaos.requests).toHaveLength(2);
  });

  test("surfaces the last status when every retry fails", async () => {
    const statuses = [502, 503, 504];
    const chaos = server((_request, index) =>
      jsonReply({ error: { name: "outage" } }, statuses[Math.min(index - 1, statuses.length - 1)] ?? 504)
    );
    const client = clientFor(chaos, { maxRetries: 2 });
    const error = await client.allMocks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(chaos.requests).toHaveLength(3);
  });

  test("retries a network failure and then succeeds", async () => {
    const chaos = server(() => jsonReply({ webhooks: [{ id: "w1" }] }));
    let failures = 0;
    const flaky: FetchLike = async (input, init) => {
      if (failures === 0) {
        failures += 1;
        throw new Error("ECONNRESET");
      }
      return fetch(input, init);
    };
    const client = clientFor(chaos, { fetch: flaky });
    await expect(client.allMocks()).resolves.toEqual({ webhooks: [{ id: "w1" }] });
    expect(failures).toBe(1);
    expect(chaos.requests).toHaveLength(1);
  });

  test("does not retry deterministic client errors", async () => {
    const chaos = server(() => jsonReply({ error: { name: "instanceNotFoundError" } }, 404));
    const client = clientFor(chaos, { maxRetries: 3 });
    await expect(client.singleMock({ mock_uid: "m1" })).rejects.toThrow("HTTP 404");
    expect(chaos.requests).toHaveLength(1);
  });

  test("does not retry a 500 server error", async () => {
    const chaos = server(() => jsonReply({ error: { name: "serverError" } }, 500));
    const client = clientFor(chaos, { maxRetries: 3 });
    await expect(client.runAMonitor({ monitor_uid: "m1" })).rejects.toThrow("HTTP 500");
    expect(chaos.requests).toHaveLength(1);
  });
});

describe("AbortController timeouts", () => {
  test("aborts a hanging request and reports the timeout", async () => {
    const chaos = server(() => ({ ...jsonReply({ slow: true }), delayMs: 250 }));
    const client = clientFor(chaos, { timeoutMs: 40, maxRetries: 0 });
    await expect(client.apiKeyOwner()).rejects.toThrow(/timed out after 40ms/);
  });

  test("retries after a timeout and succeeds on the second attempt", async () => {
    const chaos = server((_request, index) =>
      index === 1 ? { ...jsonReply({ slow: true }), delayMs: 250 } : jsonReply({ user: { id: "1" } })
    );
    const client = clientFor(chaos, { timeoutMs: 40, maxRetries: 1 });
    await expect(client.apiKeyOwner()).resolves.toEqual({ user: { id: "1" } });
    expect(chaos.requests).toHaveLength(2);
  });

  test("honours a caller AbortSignal while the request is in flight", async () => {
    const chaos = server(() => ({ ...jsonReply({ slow: true }), delayMs: 250 }));
    const controller = new AbortController();
    const client = clientFor(chaos, { timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.allWorkspaces({ signal: controller.signal });
    await sleep(20);
    controller.abort();
    await expect(pending).rejects.toThrow(/abort/i);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const chaos = server(() => jsonReply({ mocks: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(chaos);
    await expect(client.allMocks({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(chaos.requests).toHaveLength(0);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a successful response", async () => {
    const chaos = server(() => ({ status: 200, text: "{\"broken\": " }));
    const client = clientFor(chaos, { maxRetries: 0 });
    const error = await client.allCollections().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    const chaos = server(() => ({ status: 500, text: "<html>gateway exploded</html>" }));
    const client = clientFor(chaos, { maxRetries: 0 });
    const error = await client.allMonitors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway exploded</html>");
    }
  });

  test("resolves an empty 204 response to undefined", async () => {
    const chaos = server(() => emptyReply(204));
    const client = clientFor(chaos);
    await expect(client.deleteMock({ mock_uid: "m1" })).resolves.toBeUndefined();
    expect(chaos.requests).toHaveLength(1);
    expect(chaos.requests[0]?.method).toBe("DELETE");
    expect(chaos.requests[0]?.url.pathname).toBe("/mocks/m1");
  });

  test("resolves an empty 200 body to undefined", async () => {
    const chaos = server(() => emptyReply(200));
    const client = clientFor(chaos);
    await expect(client.publishMock({ mock_uid: "m2" })).resolves.toBeUndefined();
  });

  test("keeps stateful behaviour across different endpoints", async () => {
    const chaos = server((request, index) =>
      index === 1 ? jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.005" }) : jsonReply({ path: request.url.pathname })
    );
    const client = clientFor(chaos);
    await expect(client.allMocks()).resolves.toEqual({ path: "/mocks" });
    await expect(client.allMonitors()).resolves.toEqual({ path: "/monitors" });
    expect(chaos.requests.map((entry) => entry.url.pathname)).toEqual(["/mocks", "/mocks", "/monitors"]);
  });

  test("sends the JSON body and content type exactly once per attempt", async () => {
    const chaos = server((_request, index) =>
      index === 1 ? jsonReply({ error: { name: "rateLimitError" } }, 429, { "Retry-After": "0.005" }) : jsonReply({ workspace: { id: "w1" } })
    );
    const client = clientFor(chaos);
    await client.createWorkspace({ workspace: { name: "Chaos" } });
    expect(chaos.requests).toHaveLength(2);
    for (const request of chaos.requests) {
      expect(request.method).toBe("POST");
      expect(request.headers.get("Content-Type")).toBe("application/json");
      expect(JSON.parse(request.body ?? "{}")).toEqual({ workspace: { name: "Chaos" } });
    }
  });
});
