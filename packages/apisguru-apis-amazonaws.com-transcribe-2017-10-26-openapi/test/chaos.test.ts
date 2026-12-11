import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  RETRYABLE_STATUS,
  TranscribeApiError,
  TranscribeClient,
  backoffMs,
  parseBody,
  splitQuery,
  type JsonObject,
} from "../src/client";
import { MockTranscribeServer } from "./mock-server";

let server: MockTranscribeServer;

beforeEach(() => {
  server = new MockTranscribeServer().start();
});

afterEach(() => {
  server.stop();
});

function client(
  overrides: Partial<ConstructorParameters<typeof TranscribeClient>[0]> = {}
): TranscribeClient {
  return new TranscribeClient({
    baseUrl: server.url,
    retryBaseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

const VOCAB = { VocabularyName: "vocab-1" };

describe("stateful chaos: rate limits", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    server.push(
      { type: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { type: "json", status: 200, body: { Vocabularies: [{ VocabularyName: "v1" }] } }
    );
    const res = await client().listVocabularies();
    expect(res.Vocabularies).toEqual([{ VocabularyName: "v1" }]);
    expect(server.requests).toHaveLength(2);
  });

  test("429 without Retry-After still backs off and retries", async () => {
    server.push(
      { type: "text", status: 429, body: "too many requests" },
      { type: "json", status: 200, body: { ok: true } }
    );
    const res = await client().getVocabulary(VOCAB);
    expect(res.ok).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("persistent 429 exhausts the retry budget and surfaces the status", async () => {
    server.repeat(5, { type: "text", status: 429, body: "busy", headers: { "Retry-After": "0" } });
    let caught: unknown;
    try {
      await client({ maxRetries: 2 }).getVocabulary(VOCAB);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TranscribeApiError);
    expect((caught as TranscribeApiError).status).toBe(429);
    expect(server.requests).toHaveLength(3);
  });

  test("Retry-After is capped so a hostile header cannot park the request", () => {
    expect(backoffMs(0, 50, "1")).toBe(1000);
    expect(backoffMs(0, 10, "3600")).toBe(200);
    expect(backoffMs(0, 50, "not-a-number")).toBe(50);
    expect(backoffMs(2, 50, null)).toBe(150);
    expect(backoffMs(9, 50, null)).toBe(500);
  });
});

describe("stateful chaos: transient outages", () => {
  for (const status of [500, 502, 503, 504]) {
    test(`${status} is retried once and then succeeds`, async () => {
      server.push(
        { type: "text", status, body: "upstream unavailable" },
        { type: "json", status: 200, body: { recovered: status } }
      );
      const res = await client().getTranscriptionJob({ TranscriptionJobName: "job-1" });
      expect(res.recovered).toBe(status);
      expect(server.requests).toHaveLength(2);
    });
  }

  test("a 503 outage that never recovers stops after maxRetries", async () => {
    server.repeat(4, { type: "text", status: 503, body: "down" });
    await expect(client({ maxRetries: 1 }).listVocabularies()).rejects.toBeInstanceOf(
      TranscribeApiError
    );
    expect(server.requests).toHaveLength(2);
  });

  test("non-retryable 400 fails on the first attempt", async () => {
    server.push({
      type: "json",
      status: 400,
      body: { __type: "BadRequestException", message: "bad" },
    });
    await expect(client().getVocabulary(VOCAB)).rejects.toBeInstanceOf(TranscribeApiError);
    expect(server.requests).toHaveLength(1);
  });

  test("retries replay the same target, body and query string", async () => {
    server.push(
      { type: "text", status: 502, body: "bad gateway" },
      { type: "json", status: 200, body: {} }
    );
    await client().listTranscriptionJobs({
      MaxResults: 5,
      NextToken: "n-1",
      Status: "COMPLETED",
    });
    expect(server.requests).toHaveLength(2);
    const [first, second] = server.requests;
    expect(first?.target).toBe("Transcribe.ListTranscriptionJobs");
    expect(second?.target).toBe(first?.target);
    expect(second?.body).toBe(first?.body);
    expect(second?.url.search).toBe(first?.url.search);
    expect(second?.url.searchParams.get("MaxResults")).toBe("5");
    expect(second?.url.searchParams.get("NextToken")).toBe("n-1");
    expect(JSON.parse(second?.body ?? "{}") as JsonObject).toEqual({ Status: "COMPLETED" });
  });

  test("a client recovers from an outage and keeps serving later calls", async () => {
    server.push(
      { type: "text", status: 503, body: "down" },
      { type: "json", status: 200, body: { first: true } },
      { type: "json", status: 200, body: { second: true } }
    );
    const c = client();
    const a = await c.getVocabulary(VOCAB);
    const b = await c.getVocabularyFilter({ VocabularyFilterName: "filter-1" });
    expect(a.first).toBe(true);
    expect(b.second).toBe(true);
    expect(server.targets()).toEqual([
      "Transcribe.GetVocabulary",
      "Transcribe.GetVocabulary",
      "Transcribe.GetVocabularyFilter",
    ]);
  });

  test("the retryable status set matches the documented transient codes", () => {
    expect([...RETRYABLE_STATUS].sort()).toEqual([429, 500, 502, 503, 504]);
    expect(RETRYABLE_STATUS.has(400)).toBe(false);
    expect(RETRYABLE_STATUS.has(404)).toBe(false);
  });
});

describe("stateful chaos: timeouts and aborts", () => {
  test("a hanging server trips the AbortController timeout", async () => {
    server.push({ type: "hang", ms: 400 });
    const started = Date.now();
    await expect(client({ timeoutMs: 25, maxRetries: 2 }).getVocabulary(VOCAB)).rejects.toThrow(
      /timed out after 25ms/
    );
    expect(Date.now() - started).toBeLessThan(350);
  });

  test("a timeout is not retried even when retries remain", async () => {
    server.repeat(3, { type: "hang", ms: 200 });
    await expect(client({ timeoutMs: 20 }).getVocabulary(VOCAB)).rejects.toThrow(/timed out/);
    expect(server.requests).toHaveLength(1);
  });

  test("an already-aborted external signal sends nothing", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client({ signal: controller.signal }).getVocabulary(VOCAB)).rejects.toThrow(
      /aborted/
    );
    expect(server.requests).toHaveLength(0);
  });

  test("an external abort during flight rejects the pending request", async () => {
    server.push({ type: "hang", ms: 400 });
    const controller = new AbortController();
    const pending = client({ signal: controller.signal, timeoutMs: 5000 }).getVocabulary(VOCAB);
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });

  test("a per-request signal is honoured over the client signal", async () => {
    server.push({ type: "hang", ms: 400 });
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5000 }).getVocabulary(VOCAB, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });
});

describe("stateful chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 is returned as raw text", async () => {
    server.push({ type: "text", status: 200, body: "{not json" });
    const res: unknown = await client().getVocabulary(VOCAB);
    expect(res).toBe("{not json");
  });

  test("malformed JSON on an error keeps the raw body", async () => {
    server.push({ type: "text", status: 480, body: "<html>broken</html>" });
    let caught: unknown;
    try {
      await client().getVocabulary(VOCAB);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TranscribeApiError);
    expect((caught as TranscribeApiError).body).toBe("<html>broken</html>");
  });

  test("an empty 204 resolves to undefined", async () => {
    server.push({ type: "text", status: 204, body: "" });
    const res: unknown = await client().deleteVocabulary(VOCAB);
    expect(res).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    server.push({ type: "text", status: 200, body: "" });
    const res: unknown = await client().untagResource({ ResourceArn: "arn", TagKeys: ["k"] });
    expect(res).toBeUndefined();
  });

  test("parseBody distinguishes empty, JSON and text bodies", () => {
    expect(parseBody("")).toBeUndefined();
    expect(parseBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseBody("plain")).toBe("plain");
    expect(parseBody("null")).toBeNull();
  });

  test("JSON null and JSON scalars survive the round trip", async () => {
    server.push({ type: "json", status: 200, body: null }, { type: "text", status: 200, body: "42" });
    const c = client();
    expect(await c.getVocabulary(VOCAB)).toBeNull();
    const scalar: unknown = await c.getVocabulary(VOCAB);
    expect(scalar).toBe(42);
  });

  test("a truncated stream body is still consumed without hanging", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"Vocabularies":['));
        controller.close();
      },
    });
    const fetchImpl = (async (): Promise<Response> =>
      new Response(stream)) as unknown as typeof fetch;
    const res: unknown = await client({ fetch: fetchImpl }).listVocabularies();
    expect(res).toBe('{"Vocabularies":[');
  });

  test("splitQuery keeps pagination in the body for non-paginated operations", () => {
    expect(splitQuery("GetVocabulary", { ...VOCAB, MaxResults: 3 })).toEqual({
      query: {},
      body: { ...VOCAB, MaxResults: 3 },
    });
    expect(
      splitQuery("ListVocabularies", { MaxResults: 3, NextToken: "t", NameContains: "x" })
    ).toEqual({
      query: { MaxResults: 3, NextToken: "t" },
      body: { NameContains: "x" },
    });
  });
});
