import { afterEach, describe, expect, test } from "bun:test";
import { WorklinkApiError, WorklinkClient } from "../src/client";
import { startChaosServer, type ChaosHandle, type ChaosStep } from "./chaos-server";

const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

const handles: ChaosHandle[] = [];

function serve(steps: ChaosStep[], fallback: ChaosStep = {}): ChaosHandle {
  const handle = startChaosServer(steps, fallback);
  handles.push(handle);
  return handle;
}

function clientFor(
  handle: ChaosHandle,
  overrides: Partial<{ maxRetries: number; timeoutMs: number }> = {}
): WorklinkClient {
  return new WorklinkClient({
    baseUrl: handle.baseUrl,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 2000,
  });
}

function capturedError(error: unknown): WorklinkApiError {
  expect(error).toBeInstanceOf(WorklinkApiError);
  return error as WorklinkApiError;
}

afterEach(() => {
  while (handles.length > 0) {
    handles.pop()?.stop();
  }
});

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    const server = serve([
      {
        status: 429,
        body: '{"__type":"TooManyRequestsException"}',
        headers: { "Retry-After": "0" },
      },
      { body: JSON.stringify({ FleetArn: FLEET_ARN }) },
    ]);
    const res = await clientFor(server).createFleet({ FleetName: "acme-fleet" });
    expect(res.FleetArn).toBe(FLEET_ARN);
    expect(server.calls).toHaveLength(2);
  });

  test("honours a numeric Retry-After delay before the next attempt", async () => {
    const server = serve([
      { status: 429, body: "{}", headers: { "Retry-After": "1" } },
      { body: "{}" },
    ]);
    const started = Date.now();
    await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(server.calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After at two seconds", async () => {
    const server = serve([
      { status: 429, body: "{}", headers: { "Retry-After": "86400" } },
      { body: "{}" },
    ]);
    const started = Date.now();
    await clientFor(server, { maxRetries: 1 }).deleteFleet({ FleetArn: FLEET_ARN });
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(6000);
  });

  test("falls back to linear backoff when Retry-After is not a number", async () => {
    const server = serve([
      { status: 429, body: "{}", headers: { "Retry-After": "not-a-date" } },
      { body: "{}" },
    ]);
    await clientFor(server, { maxRetries: 1 }).deleteFleet({ FleetArn: FLEET_ARN });
    expect(server.calls).toHaveLength(2);
  });

  test("gives up with a redacted WorklinkApiError after exhausting retries", async () => {
    const server = serve([], {
      status: 429,
      body: '{"message":"slow down Bearer abcdefghijklmnop"}',
    });
    let caught: unknown;
    try {
      await clientFor(server, { maxRetries: 2 }).createFleet({ FleetName: "acme-fleet" });
    } catch (error) {
      caught = error;
    }
    const apiError = capturedError(caught);
    expect(apiError.status).toBe(429);
    expect(JSON.stringify(apiError.body)).not.toContain("abcdefghijklmnop");
    expect(server.calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers from a 502 then 503 sequence", async () => {
    const server = serve([
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ NextToken: "tok-2" }) },
    ]);
    const res = await clientFor(server, { maxRetries: 2 }).listDomains({ FleetArn: FLEET_ARN });
    expect(res.NextToken).toBe("tok-2");
    expect(server.calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const server = serve([{ status: 504, body: "timeout" }, { body: "{}" }]);
    await clientFor(server, { maxRetries: 1 }).signOutUser({
      FleetArn: FLEET_ARN,
      Username: "alice",
    });
    expect(server.calls).toHaveLength(2);
  });

  test("retries a 500 with an empty body", async () => {
    const server = serve([{ status: 500, body: "" }, { body: "{}" }]);
    await clientFor(server, { maxRetries: 1 }).deleteFleet({ FleetArn: FLEET_ARN });
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry a 501", async () => {
    const server = serve([], { status: 501, body: "{}" });
    await expect(clientFor(server).deleteFleet({ FleetArn: FLEET_ARN })).rejects.toBeInstanceOf(
      WorklinkApiError
    );
    expect(server.calls).toHaveLength(1);
  });

  test("does not retry a 404 but keeps the parsed error code", async () => {
    const server = serve([], { status: 404, body: '{"__type":"ResourceNotFoundException"}' });
    let caught: unknown;
    try {
      await clientFor(server).describeDomain({ FleetArn: FLEET_ARN, DomainName: "a.example.com" });
    } catch (error) {
      caught = error;
    }
    const apiError = capturedError(caught);
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect(server.calls).toHaveLength(1);
  });

  test("retries a dropped connection and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl = (async (): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    }) as unknown as typeof globalThis.fetch;
    await new WorklinkClient({ fetch: fetchImpl, maxRetries: 2 }).deleteFleet({
      FleetArn: FLEET_ARN,
    });
    expect(attempts).toBe(2);
  });

  test("reports a network failure once retries are exhausted", async () => {
    const fetchImpl = (async (): Promise<Response> => {
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof globalThis.fetch;
    const client = new WorklinkClient({ fetch: fetchImpl, maxRetries: 1 });
    await expect(client.deleteFleet({ FleetArn: FLEET_ARN })).rejects.toThrow(/Request failed/);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request when the timeout elapses", async () => {
    const server = serve([{ delayMs: 2000, body: "{}" }]);
    const client = clientFor(server, { timeoutMs: 40, maxRetries: 0 });
    const started = Date.now();
    await expect(client.deleteFleet({ FleetArn: FLEET_ARN })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1500);
  });

  test("retries after a timeout and can then succeed", async () => {
    const server = serve([
      { delayMs: 1500, body: "{}" },
      { body: JSON.stringify({ Tags: { a: "b" } }) },
    ]);
    const client = clientFor(server, { timeoutMs: 50, maxRetries: 1 });
    const res = await client.listTagsForResource(FLEET_ARN);
    expect(res.Tags?.a).toBe("b");
  });

  test("stops immediately when the caller aborts mid-flight", async () => {
    const server = serve([{ delayMs: 1500, body: "{}" }]);
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 3 });
    const pending = client.deleteFleet({ FleetArn: FLEET_ARN }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(server.calls).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const server = serve([{ body: "{}" }]);
    const controller = new AbortController();
    controller.abort();
    await expect(
      clientFor(server).deleteFleet({ FleetArn: FLEET_ARN }, { signal: controller.signal })
    ).rejects.toThrow();
    expect(server.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns a string body when the service sends malformed JSON", async () => {
    const server = serve([{ body: "{not json" }]);
    const res = (await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN })) as unknown as string;
    expect(res).toBe("{not json");
  });

  test("does not leak a token embedded in malformed JSON", async () => {
    const server = serve([{ body: '{"token":"Bearer abcdefghijklmnop"' }]);
    const res = (await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN })) as unknown as string;
    expect(String(res)).not.toContain("abcdefghijklmnop");
    expect(String(res)).toContain("[REDACTED]");
  });

  test("keeps a malformed error body out of the message", async () => {
    const server = serve([], { status: 400, body: "<html>boom</html>" });
    let caught: unknown;
    try {
      await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN });
    } catch (error) {
      caught = error;
    }
    const apiError = capturedError(caught);
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBeUndefined();
    expect(apiError.body).toBe("<html>boom</html>");
  });

  test("treats an empty 204 as an empty result", async () => {
    const server = serve([{ status: 204, body: null }]);
    expect(await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN })).toEqual({});
  });

  test("treats an empty 200 body as an empty result", async () => {
    const server = serve([{ status: 200, body: "" }]);
    expect(await clientFor(server).updateFleetMetadata({ FleetArn: FLEET_ARN })).toEqual({});
  });

  test("reads AWS __type prefixed error codes", async () => {
    const server = serve([], {
      status: 403,
      body: '{"__type":"com.amazon#AccessDeniedException"}',
    });
    let caught: unknown;
    try {
      await clientFor(server).deleteFleet({ FleetArn: FLEET_ARN });
    } catch (error) {
      caught = error;
    }
    expect(capturedError(caught).code).toBe("AccessDeniedException");
  });
});
