import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { WhatsAppApiError, WhatsAppClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { startMockServer } from "./support/mock-server";

const mock = startMockServer();

function makeClient(extra: Record<string, unknown> = {}): WhatsAppClient {
  return new WhatsAppClient({
    baseUrl: mock.baseUrl,
    token: "chaos-token",
    maxRetries: 2,
    baseDelayMs: 5,
    maxRetryDelayMs: 5000,
    timeoutMs: 2000,
    ...extra,
  });
}

function gaps(): number[] {
  const t = mock.state.timeline;
  return t.slice(1).map((value, index) => value - (t[index] ?? value));
}

beforeEach(() => {
  mock.reset();
});

afterAll(() => {
  mock.stop();
});

describe("chaos: rate limiting and backoff", () => {
  test("recovers from a 429 that carries a fractional Retry-After", async () => {
    mock.state.scripts.set("/health", ["429"]);
    const started = Date.now();
    const health = await makeClient().checkHealth({ retryAfter: "0.05" });
    expect(health.ok).toBe(true);
    expect(mock.state.hits["GET /health"]).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("honours an HTTP-date Retry-After without stalling forever", async () => {
    mock.state.scripts.set("/support", ["429"]);
    const client = makeClient({ maxRetryDelayMs: 40 });
    const info = await client.getSupportInfo({ retryAfter: "date" });
    expect(info.ok).toBe(true);
    expect(mock.state.hits["GET /support"]).toBe(2);
  });

  test("exposes retryAfterMs on the final 429 error", async () => {
    mock.state.scripts.set("/health", ["429", "429", "429"]);
    const client = makeClient({ maxRetries: 1 });
    const err = await client.checkHealth({ retryAfter: "0.02" }).catch((caught: unknown) => caught);
    expect(err instanceof WhatsAppApiError).toBe(true);
    expect((err as WhatsAppApiError).status).toBe(429);
    expect((err as WhatsAppApiError).retryAfterMs).toBe(20);
    expect(mock.state.hits["GET /health"]).toBe(2);
  });

  test("backs off exponentially between attempts", async () => {
    mock.state.scripts.set("/stats/app", ["503", "503"]);
    await makeClient({ baseDelayMs: 25 }).getAppStats();
    const [first, second] = gaps();
    expect(first ?? 0).toBeGreaterThanOrEqual(15);
    expect(second ?? 0).toBeGreaterThanOrEqual(35);
  });

  test("gives up after maxRetries and surfaces the last status", async () => {
    mock.state.scripts.set("/stats/db", ["429", "429", "429", "429", "429"]);
    const client = makeClient({ maxRetries: 2 });
    const err = await client.getDbStats().catch((caught: unknown) => caught);
    expect((err as WhatsAppApiError).status).toBe(429);
    expect(mock.state.hits["GET /stats/db"]).toBe(3);
  });
});

describe("chaos: transient outages", () => {
  test("retries a 502 gateway error", async () => {
    mock.state.scripts.set("/users/admin", ["502"]);
    const user = await makeClient().getUser("admin");
    expect(user.ok).toBe(true);
    expect(mock.state.hits["GET /users/admin"]).toBe(2);
  });

  test("retries a 503 service unavailable", async () => {
    mock.state.scripts.set("/media/m-1", ["503"]);
    const media = await makeClient().downloadMedia("m-1");
    expect(media.ok).toBe(true);
  });

  test("retries a 504 gateway timeout", async () => {
    mock.state.scripts.set("/metrics", ["504"]);
    const metrics = await makeClient().getMetrics();
    expect(metrics as unknown).toEqual({ ok: true, path: "/metrics" });
  });

  test("does not retry a 400 client error", async () => {
    mock.state.scripts.set("/contacts", ["400"]);
    const err = await makeClient()
      .checkContact({ contacts: ["15551234567"] })
      .catch((caught: unknown) => caught);
    expect((err as WhatsAppApiError).status).toBe(400);
    expect(mock.state.hits["POST /contacts"]).toBe(1);
  });

  test("does not retry a 404 not found", async () => {
    mock.state.scripts.set("/groups/g-missing", ["404"]);
    const err = await makeClient()
      .getGroupInfo("g-missing")
      .catch((caught: unknown) => caught);
    expect((err as WhatsAppApiError).status).toBe(404);
    expect(mock.state.hits["GET /groups/g-missing"]).toBe(1);
  });

  test("retries a 500 server error", async () => {
    mock.state.scripts.set("/settings/application", ["500"]);
    const settings = await makeClient().getApplicationSettings();
    expect(settings as unknown).toEqual({ ok: true, path: "/settings/application" });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request once the timeout elapses", async () => {
    mock.state.scripts.set("/groups", ["hang"]);
    const client = makeClient({ maxRetries: 0, timeoutMs: 60 });
    const started = Date.now();
    await expect(client.getAllGroups()).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a timeout is retried and can then succeed", async () => {
    mock.state.scripts.set("/health", ["hang"]);
    const client = makeClient({ maxRetries: 1, timeoutMs: 60, baseDelayMs: 5 });
    const health = await client.checkHealth();
    expect(health.ok).toBe(true);
    expect(mock.state.hits["GET /health"]).toBe(2);
  });

  test("keeps a fast request under the timeout budget", async () => {
    const client = makeClient({ timeoutMs: 1500 });
    const support = await client.getSupportInfo();
    expect(support.path).toBe("/support");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("returns the raw text when a JSON body is malformed", async () => {
    mock.state.scripts.set("/support", ["malformed"]);
    const body = await makeClient().getSupportInfo();
    expect(body as unknown).toBe('{"broken": ');
  });

  test("accepts an empty 204 response as undefined", async () => {
    mock.state.scripts.set("/settings/profile/photo", ["empty"]);
    const photo = await makeClient().deleteProfilePhoto();
    expect(photo).toBeUndefined();
  });

  test("accepts an empty body on a DELETE", async () => {
    mock.state.scripts.set("/media/m-2", ["empty"]);
    await expect(makeClient().deleteMedia("m-2")).resolves.toBeUndefined();
  });

  test("keeps a plain text response as text", async () => {
    mock.state.scripts.set("/metrics", ["text"]);
    const metrics = await makeClient().getMetrics();
    expect(metrics as unknown).toBe("plain text body");
  });

  test("decodes a binary response into an ArrayBuffer", async () => {
    mock.state.scripts.set("/groups/g-1/icon", ["binary"]);
    const buf = await makeClient().getGroupIconBinary("g-1");
    expect(new Uint8Array(buf)).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("an empty certificate body resolves to an empty string", async () => {
    mock.state.scripts.set("/certificates/external/ca", ["empty"]);
    const pem = await makeClient().downloadCaCertificate();
    expect(pem).toBe("");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP tool surfaces the retried failure status", async () => {
    mock.state.scripts.set("/groups", ["502", "502", "502"]);
    const client = makeClient({ maxRetries: 1 });
    const err = await callMcpTool("get_all_groups", {}, client).catch((caught: unknown) => caught);
    expect((err as WhatsAppApiError).status).toBe(502);
  });

  test("an MCP tool recovers after a transient outage", async () => {
    mock.state.scripts.set("/groups", ["503"]);
    const result = await callMcpTool("get_all_groups", {}, makeClient());
    expect(result).toEqual({ ok: true, path: "/groups" });
  });

  test("an MCP tool rejects a malformed argument before any request", async () => {
    const client = makeClient();
    await expect(callMcpTool("get_user", { UserUsername: "" }, client)).rejects.toThrow();
    expect(mock.state.hits["GET /users/"]).toBeUndefined();
  });
});
