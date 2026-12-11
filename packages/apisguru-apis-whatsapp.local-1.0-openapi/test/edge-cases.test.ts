import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { WhatsAppClient } from "../src/client";
import { callMcpTool } from "../src/mcp";
import { startMockServer } from "./support/mock-server";

const mock = startMockServer();

function makeClient(extra: Record<string, unknown> = {}): WhatsAppClient {
  return new WhatsAppClient({
    baseUrl: mock.baseUrl,
    token: "edge-token",
    maxRetries: 1,
    baseDelayMs: 5,
    timeoutMs: 2000,
    ...extra,
  });
}

beforeEach(() => {
  mock.reset();
});

afterAll(() => {
  mock.stop();
});

describe("edge cases: Retry-After parsing", () => {
  test("accepts a seconds value", async () => {
    mock.state.scripts.set("/health", ["429"]);
    const err = await makeClient({ maxRetries: 0 })
      .checkHealth({ retryAfter: "0.05" })
      .catch((caught: unknown) => caught);
    expect((err as { retryAfterMs?: number }).retryAfterMs).toBe(50);
  });

  test("accepts an HTTP-date value in the past as zero", async () => {
    mock.state.scripts.set("/health", ["429"]);
    const err = await makeClient({ maxRetries: 0 })
      .checkHealth({ retryAfter: "date" })
      .catch((caught: unknown) => caught);
    expect((err as { retryAfterMs?: number }).retryAfterMs).toBe(0);
  });

  test("ignores a non numeric Retry-After", async () => {
    mock.state.scripts.set("/health", ["429"]);
    const err = await makeClient({ maxRetries: 0 })
      .checkHealth({ retryAfter: "soon" })
      .catch((caught: unknown) => caught);
    expect((err as { retryAfterMs?: number }).retryAfterMs).toBeUndefined();
  });

  test("a huge Retry-After is capped by maxRetryDelayMs", async () => {
    mock.state.scripts.set("/health", ["429"]);
    const started = Date.now();
    const health = await makeClient({ maxRetries: 1, maxRetryDelayMs: 20 }).checkHealth({ retryAfter: "3600" });
    expect(health.ok).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("edge cases: payload decoding", () => {
  test("an empty 204 body decodes to undefined", async () => {
    mock.state.scripts.set("/users/logout", ["empty"]);
    const result = await makeClient().logoutUser();
    expect(result).toBeUndefined();
  });

  test("a JSON content type with an empty body decodes to undefined", async () => {
    mock.state.scripts.set("/support", ["emptyJson"]);
    const result = await makeClient().getSupportInfo();
    expect(result).toBeUndefined();
  });

  test("JSON is parsed when the content type is text/plain", async () => {
    mock.state.scripts.set("/stats/db", ["jsonText"]);
    const stats = await makeClient().getDbStats();
    expect(stats).toEqual({ db: "ok" });
  });

  test("a text response is returned verbatim for a text responseType", async () => {
    mock.state.scripts.set("/certificates/webhooks/ca", ["text"]);
    const pem = await makeClient().downloadWebhookCaCertificate();
    expect(pem).toBe("plain text body");
  });

  test("an error response with a non JSON body keeps the raw text", async () => {
    mock.state.scripts.set("/support", ["errorText"]);
    const err = await makeClient({ maxRetries: 0 })
      .getSupportInfo()
      .catch((caught: unknown) => caught);
    expect((err as { body?: unknown }).body).toBe("gateway exploded");
  });
});

describe("edge cases: request shaping", () => {
  test("a string body is sent verbatim with its declared content type", async () => {
    await makeClient().uploadCertificate("-----BEGIN CERTIFICATE-----");
    expect(mock.state.bodies.at(-1)).toBe("-----BEGIN CERTIFICATE-----");
  });

  test("URLSearchParams bodies are forwarded untouched", async () => {
    await makeClient()
      .request("POST", "/account", { body: new URLSearchParams({ cc: "1", phone_number: "555" }) })
      .catch(() => undefined);
    expect(mock.state.bodies.at(-1)).toBe("cc=1&phone_number=555");
  });

  test("query parameters are dropped when undefined", async () => {
    await makeClient().getAppStats();
    expect(mock.state.hits["GET /stats/app"]).toBe(1);
  });

  test("an MCP tool wraps a binary payload", async () => {
    mock.state.scripts.set("/groups/g-2/icon", ["binary"]);
    const result = await callMcpTool("get_group_icon_binary", { GroupId: "g-2" }, makeClient());
    expect(new Uint8Array(result as ArrayBuffer)).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("an MCP tool dispatches a form upload", async () => {
    const result = await callMcpTool(
      "set_group_icon",
      { GroupId: "g-3", file: new Blob(["icon"], { type: "image/png" }) },
      makeClient()
    );
    expect(result).toBeDefined();
    expect(mock.state.hits["POST /groups/g-3/icon"]).toBe(1);
  });

  test("a JSON body is sanitised before it reaches the wire", async () => {
    const body = JSON.parse('{"to":"1555","__proto__":{"polluted":true}}');
    await makeClient().sendMessage(body);
    expect(mock.state.bodies.at(-1)).toBe('{"to":"1555"}');
  });
});
