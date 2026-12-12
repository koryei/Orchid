import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { FmsApiError, FmsClient } from "../src/client";
import {
  delay,
  jsonResponse,
  startMockServer,
  statusResponse,
  type MockServer,
} from "./mock-server";

const POLICY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

let server: MockServer;

beforeAll(() => {
  server = startMockServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(config: { maxRetries?: number; timeoutMs?: number } = {}): FmsClient {
  return new FmsClient({
    baseUrl: server.url,
    maxRetries: config.maxRetries,
    timeoutMs: config.timeoutMs,
  });
}

describe("chaos: rate limiting and transient outages", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    server.enqueue(
      () => statusResponse(429, { "Retry-After": "0" }),
      () => jsonResponse({ Policy: { PolicyName: "p1" } })
    );
    const res = await client({ maxRetries: 2 }).getPolicy({ PolicyId: POLICY_ID });
    expect(res.Policy?.PolicyName).toBe("p1");
    expect(server.hits()).toBe(2);
  });

  test("surfaces the 429 after exhausting retries", async () => {
    server.enqueue(
      () => statusResponse(429, { "Retry-After": "0" }),
      () => statusResponse(429, { "Retry-After": "0" }),
      () => statusResponse(429, { "Retry-After": "0" })
    );
    const err = await client({ maxRetries: 2 })
      .getAdminAccount()
      .then(() => null)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FmsApiError);
    expect((err as FmsApiError).status).toBe(429);
    expect(server.hits()).toBe(3);
  });

  test("waits for the Retry-After delay before retrying", async () => {
    server.enqueue(
      () => statusResponse(429, { "Retry-After": "0.25" }),
      () => jsonResponse({ AdminAccount: "123456789012" })
    );
    const started = performance.now();
    const res = await client({ maxRetries: 1 }).getAdminAccount();
    const elapsed = performance.now() - started;
    expect(res.AdminAccount).toBe("123456789012");
    expect(elapsed).toBeGreaterThanOrEqual(200);
  });

  test("retries a 502 then succeeds", async () => {
    server.enqueue(() => statusResponse(502), () => jsonResponse({ ok: true }));
    const res = await client({ maxRetries: 1 }).deleteNotificationChannel();
    expect((res as { ok?: boolean }).ok).toBe(true);
    expect(server.hits()).toBe(2);
  });

  test("retries 503 then 504 then succeeds", async () => {
    server.enqueue(
      () => statusResponse(503),
      () => statusResponse(504),
      () => jsonResponse({ ok: true })
    );
    const res = await client({ maxRetries: 2 }).deleteNotificationChannel();
    expect((res as { ok?: boolean }).ok).toBe(true);
    expect(server.hits()).toBe(3);
  });

  test("retries a 500 as well", async () => {
    server.enqueue(() => statusResponse(500), () => jsonResponse({ ok: true }));
    await client({ maxRetries: 1 }).deleteNotificationChannel();
    expect(server.hits()).toBe(2);
  });

  test("surfaces a 504 outage as FmsApiError", async () => {
    server.enqueue(() => statusResponse(504), () => statusResponse(504));
    await expect(client({ maxRetries: 1 }).getAdminAccount()).rejects.toBeInstanceOf(FmsApiError);
    expect(server.hits()).toBe(2);
  });

  test("does not retry a non-retryable 403", async () => {
    server.enqueue(() => jsonResponse({ message: "denied" }, 403));
    const err = await client({ maxRetries: 3 })
      .getAdminAccount()
      .then(() => null)
      .catch((e: unknown) => e);
    expect((err as FmsApiError).status).toBe(403);
    expect(server.hits()).toBe(1);
  });

  test("uses two retries by default", async () => {
    server.enqueue(() => statusResponse(503), () => statusResponse(503), () => statusResponse(503));
    await expect(client().getAdminAccount()).rejects.toBeInstanceOf(FmsApiError);
    expect(server.hits()).toBe(3);
  });

  test("retries an outage then reports a terminal 400", async () => {
    server.enqueue(
      () => statusResponse(503),
      () => jsonResponse({ message: "bad request" }, 400)
    );
    const err = await client({ maxRetries: 2 })
      .getAdminAccount()
      .then(() => null)
      .catch((e: unknown) => e);
    expect((err as FmsApiError).status).toBe(400);
    expect(server.hits()).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a request that exceeds the timeout", async () => {
    server.enqueue(async () => {
      await delay(250);
      return jsonResponse({ ok: true });
    });
    await expect(client({ timeoutMs: 10, maxRetries: 0 }).getAdminAccount()).rejects.toThrow();
  });

  test("retries after a timeout and succeeds", async () => {
    server.enqueue(
      async () => {
        await delay(250);
        return jsonResponse({ ok: true });
      },
      () => jsonResponse({ AdminAccount: "123456789012" })
    );
    const res = await client({ timeoutMs: 20, maxRetries: 1 }).getAdminAccount();
    expect(res.AdminAccount).toBe("123456789012");
    expect(server.hits()).toBe(2);
  });

  test("an already aborted external signal rejects the request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client({ maxRetries: 0 }).getAdminAccount({}, { signal: controller.signal })
    ).rejects.toThrow();
  });

  test("aborting mid-flight rejects the request", async () => {
    const controller = new AbortController();
    server.enqueue(async () => {
      await delay(250);
      return jsonResponse({ ok: true });
    });
    const pending = client({ maxRetries: 0 }).getAdminAccount({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns the raw text when a 200 body is not JSON", async () => {
    server.enqueue(() => new Response("<html>gateway</html>", { status: 200 }));
    const res = await client({ maxRetries: 0 }).getAdminAccount();
    expect(res as unknown).toBe("<html>gateway</html>");
  });

  test("returns undefined for an empty 204", async () => {
    server.enqueue(() => new Response(null, { status: 204 }));
    const res = await client({ maxRetries: 0 }).deleteNotificationChannel();
    expect(res).toBeUndefined();
  });

  test("keeps an empty body undefined on an error response", async () => {
    server.enqueue(() => new Response("", { status: 404 }));
    const err = await client({ maxRetries: 0 })
      .getPolicy({ PolicyId: POLICY_ID })
      .then(() => null)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FmsApiError);
    expect((err as FmsApiError).body).toBeUndefined();
  });

  test("keeps a truncated JSON body as text", async () => {
    server.enqueue(() => new Response('{"Policy":', { status: 200 }));
    const res = await client({ maxRetries: 0 }).getPolicy({ PolicyId: POLICY_ID });
    expect(res as unknown).toBe('{"Policy":');
  });
});

describe("chaos: request shape under load", () => {
  test("sends the operation target, JSON body and pagination query", async () => {
    let seenUrl = "";
    let seenTarget = "";
    let seenBody = "";
    server.enqueue(async (request) => {
      seenUrl = request.url;
      seenTarget = request.headers.get("X-Amz-Target") ?? "";
      seenBody = await request.text();
      return jsonResponse({ PolicyList: [] });
    });
    await client({ maxRetries: 0 }).listPolicies({ MaxResults: 5, NextToken: "t1" });
    expect(seenTarget).toBe("AWSFMS_20180101.ListPolicies");
    expect(seenUrl).toContain("MaxResults=5");
    expect(seenUrl).toContain("NextToken=t1");
    expect(JSON.parse(seenBody) as Record<string, unknown>).toEqual({
      MaxResults: 5,
      NextToken: "t1",
    });
  });

  test("keeps concurrent requests independent against a stateful server", async () => {
    server.enqueue(
      () => jsonResponse({ AdminAccount: "1" }),
      () => jsonResponse({ AdminAccount: "2" }),
      () => jsonResponse({ AdminAccount: "3" }),
      () => jsonResponse({ AdminAccount: "4" }),
      () => jsonResponse({ AdminAccount: "5" })
    );
    const shared = client({ maxRetries: 0 });
    const results = await Promise.all([
      shared.getAdminAccount(),
      shared.getAdminAccount(),
      shared.getAdminAccount(),
      shared.getAdminAccount(),
      shared.getAdminAccount(),
    ]);
    const accounts = results.map((r) => r.AdminAccount).sort();
    expect(accounts).toEqual(["1", "2", "3", "4", "5"]);
    expect(server.hits()).toBe(5);
  });
});
