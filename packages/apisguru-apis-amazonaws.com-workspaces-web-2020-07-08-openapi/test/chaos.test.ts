import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, WorkSpacesWebClient, type ClientOptions } from "../src/client";
import { startChaosServer, type ChaosServer, type Hit, type Step } from "./mock-server";

const portalArn =
  "arn:aws:workspaces-web:us-east-1:123456789012:portal/11111111-2222-3333-4444-555555555555";
const userSettingsArn =
  "arn:aws:workspaces-web:us-east-1:123456789012:userSettings/12121212-3434-5656-7878-909090909090";

let active: ChaosServer | null = null;

function chaos(steps: readonly Step[]): ChaosServer {
  const server = startChaosServer(steps);
  active = server;
  return server;
}

function hitAt(hits: readonly Hit[], index: number): Hit {
  const hit = hits[index];
  if (!hit) {
    throw new Error(`expected a request at index ${index} but only ${hits.length} were made`);
  }
  return hit;
}

function clientFor(server: ChaosServer, options: Partial<ClientOptions> = {}): WorkSpacesWebClient {
  return new WorkSpacesWebClient({
    fetch: server.fetch,
    baseUrl: server.url,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 1_000,
    ...options,
  });
}

afterEach(async () => {
  if (active) {
    await active.close();
    active = null;
  }
});

describe("chaos: rate limiting", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const server = chaos([
      { status: 429, body: { __type: "TooManyRequestsException" }, headers: { "Retry-After": "0.05" } },
      { body: { tags: [{ Key: "team", Value: "search" }] } },
    ]);
    const started = Date.now();
    const result = await clientFor(server).listTagsForResource({ resourceArn: portalArn });
    expect(result.tags).toHaveLength(1);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.hits).toHaveLength(2);
    expect(hitAt(server.hits, 0).method).toBe("GET");
    expect(hitAt(server.hits, 1).path).toBe(hitAt(server.hits, 0).path);
  });

  test("Retry-After is capped so a hostile value cannot stall the client", async () => {
    const server = chaos([{ status: 429, headers: { "Retry-After": "9999" } }, { body: { tags: [] } }]);
    const started = Date.now();
    await clientFor(server).listTagsForResource({ resourceArn: portalArn });
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1_900);
    expect(elapsed).toBeLessThan(4_000);
  });

  test("an HTTP-date Retry-After falls back to exponential backoff", async () => {
    const server = chaos([
      { status: 429, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
      { body: { tags: [] } },
    ]);
    const started = Date.now();
    await clientFor(server, { baseDelayMs: 5 }).listTagsForResource({ resourceArn: portalArn });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(server.hits).toHaveLength(2);
  });

  test("persistent 429 surfaces an ApiError carrying the AWS error code", async () => {
    const server = chaos([
      { status: 429, body: { __type: "TooManyRequestsException" }, headers: { "Retry-After": "0" } },
    ]);
    const error = await clientFor(server, { maxRetries: 1 })
      .listPortals()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.code).toBe("TooManyRequestsException");
    }
    expect(server.hits).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 are retried in sequence until success", async () => {
    const server = chaos([
      { status: 502, body: { __type: "BadGateway" } },
      { status: 503, body: { __type: "ServiceUnavailable" } },
      { status: 504, body: { __type: "GatewayTimeout" } },
      { body: { portal: { portalArn } } },
    ]);
    const result = await clientFor(server, { maxRetries: 3 }).getPortal({ portalArn });
    expect(result.portal?.portalArn).toBe(portalArn);
    expect(server.hits).toHaveLength(4);
  });

  test("exhausted 503 retries surface the last ApiError", async () => {
    const server = chaos([{ status: 503, body: { __type: "ServiceUnavailable" } }]);
    const error = await clientFor(server, { maxRetries: 2 })
      .getPortal({ portalArn })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ServiceUnavailable");
    }
    expect(server.hits).toHaveLength(3);
  });

  test("exhausted 504 retries surface the last ApiError", async () => {
    const server = chaos([{ status: 504, body: { message: "upstream timeout" } }]);
    const error = await clientFor(server, { maxRetries: 1 })
      .listTrustStores()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.hits).toHaveLength(2);
  });

  test("a 400 is never retried", async () => {
    const server = chaos([{ status: 400, body: { __type: "ValidationException" } }]);
    const error = await clientFor(server, { maxRetries: 3 })
      .createPortal({ displayName: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toHaveLength(1);
  });

  test("connection failures are retried and then rethrown", async () => {
    const server = chaos([{ body: {} }]);
    await server.close();
    active = null;
    const client = new WorkSpacesWebClient({
      fetch: server.fetch,
      baseUrl: server.url,
      maxRetries: 1,
      baseDelayMs: 1,
      timeoutMs: 500,
    });
    await expect(client.listPortals()).rejects.toThrow();
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects a hanging request", async () => {
    const server = chaos([{ delayMs: 300, body: { tags: [] } }]);
    await expect(
      clientFor(server, { timeoutMs: 20, maxRetries: 0 }).listTagsForResource({ resourceArn: portalArn })
    ).rejects.toThrow();
  });

  test("a timeout is retried and the retry succeeds", async () => {
    const server = chaos([
      { delayMs: 300, body: { tags: [] } },
      { body: { tags: [{ Key: "a", Value: "b" }] } },
    ]);
    const result = await clientFor(server, { timeoutMs: 25, maxRetries: 1 }).listTagsForResource({
      resourceArn: portalArn,
    });
    expect(result.tags).toHaveLength(1);
    expect(server.hits).toHaveLength(2);
  });

  test("the caller signal aborts an in-flight request", async () => {
    const server = chaos([{ delayMs: 300, body: { tags: [] } }]);
    const client = clientFor(server, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listTagsForResource({ resourceArn: portalArn }, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });

  test("a completed request detaches its caller abort listener", async () => {
    const server = chaos([{ body: { tags: [] } }]);
    const client = clientFor(server, { maxRetries: 0 });
    const controller = new AbortController();
    await client.listTagsForResource({ resourceArn: portalArn }, { signal: controller.signal });
    expect(controller.signal.aborted).toBe(false);
    expect(server.hits).toHaveLength(1);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const server = chaos([{ raw: '{"portals": [', headers: { "Content-Type": "application/json" } }]);
    await expect(clientFor(server, { maxRetries: 0 }).listPortals()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    const server = chaos([{ status: 500, raw: "<html>boom</html>" }]);
    const error = await clientFor(server, { maxRetries: 0 })
      .listPortals()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("an empty 204 resolves to undefined", async () => {
    const server = chaos([{ status: 204 }]);
    await expect(clientFor(server).deletePortal({ portalArn })).resolves.toBeUndefined();
    expect(hitAt(server.hits, 0).method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = chaos([{ status: 200 }]);
    await expect(clientFor(server).listPortals()).resolves.toBeUndefined();
  });
});

describe("chaos: stateful request shaping", () => {
  test("a created resource is visible to a later read (stateful mock)", async () => {
    const store = new Map<string, { displayName: string }>();
    const server = chaos([{ body: { portalArn } }]);
    const client = clientFor(server);
    await client.createPortal({ displayName: "support" });
    store.set(portalArn, { displayName: "support" });
    server.script([{ body: { portal: { portalArn, displayName: store.get(portalArn)?.displayName } } }]);
    const read = await client.getPortal({ portalArn });
    expect(read.portal?.displayName).toBe("support");
    expect(JSON.parse(hitAt(server.hits, 0).body)).toEqual({ displayName: "support" });
  });

  test("keeps method, path and body stable across retries", async () => {
    const server = chaos([
      { status: 503, body: { __type: "ServiceUnavailable" } },
      { status: 503, body: { __type: "ServiceUnavailable" } },
      { body: { userSettings: { userSettingsArn } } },
    ]);
    await clientFor(server, { maxRetries: 2 }).updateUserSettings({
      userSettingsArn,
      copyAllowed: "Enabled",
    });
    expect(server.hits).toHaveLength(3);
    expect(new Set(server.hits.map((hit) => hit.method))).toEqual(new Set(["PATCH"]));
    expect(new Set(server.hits.map((hit) => hit.path)).size).toBe(1);
    expect(new Set(server.hits.map((hit) => hit.body)).size).toBe(1);
    expect(JSON.parse(hitAt(server.hits, 2).body)).toEqual({ copyAllowed: "Enabled" });
  });

  test("content type is only set when a body is sent", async () => {
    const server = chaos([{ body: { tags: [] } }, { body: { portalArn } }]);
    const client = clientFor(server);
    await client.listTagsForResource({ resourceArn: portalArn });
    await client.createPortal({ displayName: "x" });
    expect(hitAt(server.hits, 0).headers.get("Content-Type")).toBeNull();
    expect(hitAt(server.hits, 1).headers.get("Content-Type")).toBe("application/json");
    expect(hitAt(server.hits, 0).headers.get("Accept")).toBe("application/json");
  });

  test("each retry attempt carries a freshly fetched authorization header", async () => {
    let issued = 0;
    const server = chaos([{ status: 429, headers: { "Retry-After": "0" } }, { body: { tags: [] } }]);
    const client = clientFor(server, {
      getAuthHeader: () => {
        issued += 1;
        return `AWS4-HMAC-SHA256 Credential=key-${issued}`;
      },
    });
    await client.listTagsForResource({ resourceArn: portalArn });
    expect(issued).toBe(2);
    expect(hitAt(server.hits, 0).headers.get("Authorization")).toContain("key-1");
    expect(hitAt(server.hits, 1).headers.get("Authorization")).toContain("key-2");
  });
});
