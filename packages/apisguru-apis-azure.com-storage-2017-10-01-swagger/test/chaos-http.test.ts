import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type StorageAccount } from "../src/client";

type Handler = (req: Request, call: number) => Response | Promise<Response>;

interface LoggedRequest {
  pathname: string;
  method: string;
  authorization: string | null;
  apiVersion: string | null;
  body: string | undefined;
}

interface MockServer {
  baseUrl: string;
  requests: LoggedRequest[];
  route(pathname: string, handler: Handler): void;
  hits(pathname: string): number;
  stop(): void;
}

function startMockServer(): MockServer {
  const routes = new Map<string, Handler>();
  const counters = new Map<string, number>();
  const requests: LoggedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const url = new URL(req.url);
      const count = (counters.get(url.pathname) ?? 0) + 1;
      counters.set(url.pathname, count);
      const hasBody = req.method !== "GET" && req.method !== "DELETE" && req.method !== "HEAD";
      requests.push({
        pathname: url.pathname,
        method: req.method,
        authorization: req.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
        body: hasBody ? await req.clone().text() : undefined,
      });
      const handler = routes.get(url.pathname);
      if (!handler) {
        return new Response(JSON.stringify({ error: "unrouted" }), { status: 404 });
      }
      return handler(req, count);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    route(pathname, handler) {
      routes.set(pathname, handler);
    },
    hits(pathname) {
      return counters.get(pathname) ?? 0;
    },
    stop() {
      server.stop(true);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles: models a server that stops responding.
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const OPERATIONS = "/providers/Microsoft.Storage/operations";
const ACCOUNT_PATH = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto8596";

const ACCOUNT: StorageAccount = {
  id: ACCOUNT_PATH,
  kind: "Storage",
  location: "eastus",
  name: "sto8596",
  sku: { name: "Standard_GRS" },
};

let active: MockServer | null = null;

afterEach(() => {
  active?.stop();
  active = null;
});

function mock(): MockServer {
  const server = startMockServer();
  active = server;
  return server;
}

describe("chaos HTTP: 429 rate limiting", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const server = mock();
    server.route(OPERATIONS, (_req, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.02" }) : json({ value: [] })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.operationsList();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(15);
  });

  test("429 exhausted surfaces the parsed error body", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ code: "TooManyRequests", message: "quota" }, 429));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("429 retries are bounded by maxRetries", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ message: "slow down" }, 429, { "Retry-After": "0.01" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 429");
    expect(server.hits(OPERATIONS)).toBe(4);
  });
});

describe("chaos HTTP: transient gateway outages", () => {
  test("502 is retried and the next attempt succeeds", async () => {
    const server = mock();
    server.route(OPERATIONS, (_req, call) => (call === 1 ? json({ message: "bad gateway" }, 502) : json({ value: [] })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    expect(await client.operationsList()).toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("503 then 504 then success retries twice", async () => {
    const server = mock();
    server.route(OPERATIONS, (_req, call) => {
      if (call === 1) return json({ message: "unavailable" }, 503);
      if (call === 2) return json({ message: "timeout" }, 504);
      return json({ value: [{ name: "Microsoft.Storage/operations/read" }] });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Storage/operations/read");
    expect(server.hits(OPERATIONS)).toBe(3);
  });

  test("504 exhausted surfaces ApiError with status 504", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ message: "gateway timeout" }, 504));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 504).toBe(true);
    expect(server.hits(OPERATIONS)).toBe(3);
  });

  test("503 honours its Retry-After header", async () => {
    const server = mock();
    server.route(OPERATIONS, (_req, call) =>
      call === 1 ? json({ message: "unavailable" }, 503, { "Retry-After": "0.02" }) : json({ value: [] })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    await client.operationsList();
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("500 is not retried", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ message: "boom" }, 500));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 500");
    expect(server.hits(OPERATIONS)).toBe(1);
  });
});

describe("chaos HTTP: timeouts and aborts", () => {
  test("a hung request is aborted after the per-attempt timeout", async () => {
    const server = mock();
    server.route(OPERATIONS, () => hang());
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, timeoutMs: 25, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("Request failed");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("a timeout is retried and the second attempt succeeds", async () => {
    const server = mock();
    server.route(OPERATIONS, (_req, call) => (call === 1 ? hang() : json({ value: [] })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, timeoutMs: 30, maxRetries: 1, baseDelayMs: 1 });
    expect(await client.operationsList()).toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("caller abort stops retries immediately", async () => {
    const server = mock();
    server.route(OPERATIONS, () => hang());
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, timeoutMs: 5_000, maxRetries: 3 });
    setTimeout(() => controller.abort(), 10);
    const error = await client.operationsList({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(String((error as Error).message).toLowerCase()).toContain("abort");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("caller abort during a retry backoff stops the loop", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ message: "down" }, 503));
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 3, baseDelayMs: 200 });
    setTimeout(() => controller.abort(), 20);
    const error = await client.operationsList({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(String((error as Error).message).toLowerCase()).toContain("abort");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("connection refused surfaces a redacted transport error", async () => {
    const probe = startMockServer();
    const deadUrl = probe.baseUrl;
    probe.stop();
    const client = new OrchidClient({ baseUrl: deadUrl, fetch: fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("Request failed");
  });
});

describe("chaos HTTP: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const server = mock();
    server.route(OPERATIONS, () => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on a 500 keeps the raw text body", async () => {
    const server = mock();
    server.route(OPERATIONS, () => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 resolves to undefined for DELETE", async () => {
    const server = mock();
    server.route(ACCOUNT_PATH, () => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch });
    const result = await client.storageAccountsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(result).toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("empty 204 resolves to undefined for a GET", async () => {
    const server = mock();
    server.route(OPERATIONS, () => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch });
    expect(await client.operationsList()).toBeUndefined();
  });

  test("200 with an empty body resolves to undefined", async () => {
    const server = mock();
    server.route(OPERATIONS, () => new Response("", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch });
    expect(await client.operationsList()).toBeUndefined();
  });
});

describe("chaos HTTP: stateful mock behaviour", () => {
  test("sends the bearer token and api-version to the server", async () => {
    const server = mock();
    server.route(OPERATIONS, () => json({ value: [] }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, accessToken: "chaos-token" });
    await client.operationsList({ apiVersion: "2017-10-01" });
    expect(server.requests[0]?.authorization).toBe("Bearer chaos-token");
    expect(server.requests[0]?.apiVersion).toBe("2017-10-01");
  });

  test("create then get returns the state stored by the server", async () => {
    const server = mock();
    let stored: StorageAccount | undefined;
    server.route(ACCOUNT_PATH, async (req) => {
      if (req.method === "PUT") {
        stored = (await req.json()) as StorageAccount;
        return json(stored, 201);
      }
      return stored === undefined ? json({ message: "missing" }, 404) : json(stored);
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" };
    const created = await client.storageAccountsCreate({
      ...params,
      body: {
        sku: { name: "Standard_GRS" },
        kind: "Storage",
        location: "westus",
        tags: { wave: "chaos" },
      },
    });
    expect(created.tags).toEqual({ wave: "chaos" });
    const fetched = await client.storageAccountsGetProperties(params);
    expect(fetched.location).toBe("westus");
    expect(server.hits(ACCOUNT_PATH)).toBe(2);
  });

  test("concurrent requests against a stateful counter all resolve", async () => {
    const server = mock();
    let counter = 0;
    server.route(ACCOUNT_PATH, async () => {
      counter += 1;
      const seen = counter;
      await delay(5);
      return json({ ...ACCOUNT, name: `sto${seen}` });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch });
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        client.storageAccountsGetProperties({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" })
      )
    );
    expect(results.map((entry) => entry.name)).toEqual(
      Array.from({ length: 8 }, (_unused, index) => `sto${index + 1}`)
    );
    expect(server.hits(ACCOUNT_PATH)).toBe(8);
  });

  test("a 429 during a stateful write is retried exactly once", async () => {
    const server = mock();
    let writes = 0;
    server.route(ACCOUNT_PATH, (req, call) => {
      if (req.method === "PATCH" && call === 1) {
        return json({ message: "throttled" }, 429, { "Retry-After": "0.01" });
      }
      writes += 1;
      return json({ ...ACCOUNT, location: "updated" });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetch, maxRetries: 2, baseDelayMs: 1 });
    const updated = await client.storageAccountsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
      body: { tags: { attempt: "two" } },
    });
    expect(updated.location).toBe("updated");
    expect(writes).toBe(1);
    expect(server.hits(ACCOUNT_PATH)).toBe(2);
  });
});
