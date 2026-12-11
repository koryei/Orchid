import { describe, expect, test } from "bun:test";
import { TranscribeClient, backoffMs, isAborted, parseBody } from "../src/client";

const fetchImpl = (async (): Promise<Response> =>
  new Response('{"Vocabularies":[]}', { status: 200 })) as unknown as typeof fetch;

const hanging = (async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
  });
}) as unknown as typeof fetch;

describe("timeout bookkeeping", () => {
  test("a timed-out request reports the timeout message", async () => {
    const client = new TranscribeClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getVocabulary({ VocabularyName: "v" })).rejects.toThrow(/timed out/);
  });

  test("a fast response clears its timer and resolves", async () => {
    const client = new TranscribeClient({ fetch: fetchImpl, timeoutMs: 1000 });
    const res = await client.listVocabularies();
    expect(res.Vocabularies).toEqual([]);
  });

  test("an aborted signal is detected before dispatch", () => {
    const controller = new AbortController();
    expect(isAborted(undefined)).toBe(false);
    expect(isAborted(controller.signal)).toBe(false);
    controller.abort();
    expect(isAborted(controller.signal)).toBe(true);
  });
});

describe("backoff", () => {
  test("honours Retry-After seconds below the cap", () => {
    expect(backoffMs(0, 100, "2")).toBe(2000);
  });

  test("caps a hostile Retry-After", () => {
    expect(backoffMs(0, 50, "86400")).toBe(1000);
  });

  test("falls back to linear backoff", () => {
    expect(backoffMs(0, 50, null)).toBe(50);
    expect(backoffMs(1, 50, "oops")).toBe(100);
  });
});

describe("parseBody", () => {
  test("handles empty, JSON and text bodies", () => {
    expect(parseBody("")).toBeUndefined();
    expect(parseBody("[1,2]")).toEqual([1, 2]);
    expect(parseBody("<html>")).toBe("<html>");
  });
});
