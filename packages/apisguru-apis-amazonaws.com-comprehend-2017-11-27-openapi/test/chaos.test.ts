/**
 * Stateful chaos mock HTTP tests: transient outages, throttling with
 * `Retry-After`, timeouts, aborts and hostile response bodies.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ComprehendApiError,
  ComprehendClient,
  MAX_BACKOFF_MS,
  type ComprehendApi,
  type ComprehendClientConfig,
  type JsonObject,
} from "../src/client";
import { callTool } from "../src/mcp";
import { type ChaosServer, delay, jsonResponse, startChaosServer } from "./chaos-harness";

const server: ChaosServer = startChaosServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(extra: Partial<ComprehendClientConfig> = {}): ComprehendApi {
  return new ComprehendClient({
    baseUrl: server.baseUrl,
    maxRetries: 0,
    ...extra,
  }) as ComprehendApi;
}

function hang(ms: number): () => Promise<Response> {
  return async () => {
    await delay(ms);
    return jsonResponse({ Sentiment: "NEUTRAL" });
  };
}

describe("chaos: throttling and transient outages", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    server.script(
      "DetectSentiment",
      new Response("slow down", { status: 429, headers: { "Retry-After": "0.05" } }),
      jsonResponse({ Sentiment: "POSITIVE" })
    );
    const started = Date.now();
    const res = await client({ maxRetries: 1 }).detectSentiment({ Text: "x", LanguageCode: "en" });
    const elapsed = Date.now() - started;

    expect(res.Sentiment).toBe("POSITIVE");
    expect(server.hits("DetectSentiment")).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
    expect(elapsed).toBeLessThan(MAX_BACKOFF_MS + 1000);
  });

  test("429 without Retry-After still retries with exponential backoff", async () => {
    server.script(
      "DetectEntities",
      new Response("throttled", { status: 429 }),
      new Response("throttled", { status: 429 }),
      jsonResponse({ Entities: [] })
    );
    const res = await client({ maxRetries: 2 }).detectEntities({ Text: "x", LanguageCode: "en" });

    expect(res.Entities).toEqual([]);
    expect(server.hits("DetectEntities")).toBe(3);
  });

  test("429 that never clears surfaces ComprehendApiError with the status", async () => {
    server.script(
      "DetectKeyPhrases",
      new Response("throttled", { status: 429 }),
      new Response("throttled", { status: 429 })
    );
    let caught: unknown;
    try {
      await client({ maxRetries: 1 }).detectKeyPhrases({ Text: "x", LanguageCode: "en" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ComprehendApiError);
    expect((caught as ComprehendApiError).status).toBe(429);
    expect(server.hits("DetectKeyPhrases")).toBe(2);
  });

  test("502 is retried and then succeeds", async () => {
    server.script(
      "DetectSyntax",
      new Response("bad gateway", { status: 502 }),
      jsonResponse({ SyntaxTokens: [] })
    );
    const res = await client({ maxRetries: 1 }).detectSyntax({ Text: "x", LanguageCode: "en" });

    expect(res.SyntaxTokens).toEqual([]);
    expect(server.hits("DetectSyntax")).toBe(2);
  });

  test("503 is retried and then succeeds", async () => {
    server.script(
      "DetectDominantLanguage",
      new Response("unavailable", { status: 503 }),
      jsonResponse({ Languages: [] })
    );
    const res = await client({ maxRetries: 1 }).detectDominantLanguage({ Text: "x" });

    expect(res.Languages).toEqual([]);
    expect(server.hits("DetectDominantLanguage")).toBe(2);
  });

  test("504 is retried and then succeeds", async () => {
    server.script(
      "DetectPiiEntities",
      new Response("timeout", { status: 504 }),
      jsonResponse({ Entities: [] })
    );
    const res = await client({ maxRetries: 1 }).detectPiiEntities({ Text: "x", LanguageCode: "en" });

    expect(res.Entities).toEqual([]);
    expect(server.hits("DetectPiiEntities")).toBe(2);
  });

  test("a flap of 502, 503 and 504 is survived within the retry budget", async () => {
    server.script(
      "DetectTargetedSentiment",
      new Response("bad gateway", { status: 502 }),
      new Response("unavailable", { status: 503 }),
      new Response("timeout", { status: 504 }),
      jsonResponse({ Entities: [{ Text: "ok" }] })
    );
    const res = await client({ maxRetries: 3 }).detectTargetedSentiment({
      Text: "x",
      LanguageCode: "en",
    });

    const entities = res.Entities as Array<{ Text?: string }>;
    expect(entities[0]?.Text).toBe("ok");
    expect(server.hits("DetectTargetedSentiment")).toBe(4);
  });

  test("500 is retried while 400 is not", async () => {
    server.script(
      "ContainsPiiEntities",
      new Response("boom", { status: 500 }),
      jsonResponse({ Labels: [] })
    );
    const ok = await client({ maxRetries: 1 }).containsPiiEntities({
      Text: "x",
      LanguageCode: "en",
    });
    expect(ok.Labels).toEqual([]);
    expect(server.hits("ContainsPiiEntities")).toBe(2);

    server.script("ClassifyDocument", jsonResponse({ Classes: [] }, 400));
    await expect(client({ maxRetries: 3 }).classifyDocument({ Text: "x" })).rejects.toBeInstanceOf(
      ComprehendApiError
    );
    expect(server.hits("ClassifyDocument")).toBe(1);
  });

  test("each call gets its own retry budget", async () => {
    server.script(
      "DetectSentiment",
      new Response("throttled", { status: 429 }),
      jsonResponse({ Sentiment: "NEUTRAL" }),
      new Response("throttled", { status: 429 }),
      jsonResponse({ Sentiment: "MIXED" })
    );
    const sdk = client({ maxRetries: 1 });

    expect((await sdk.detectSentiment({ Text: "a", LanguageCode: "en" })).Sentiment).toBe("NEUTRAL");
    expect((await sdk.detectSentiment({ Text: "b", LanguageCode: "en" })).Sentiment).toBe("MIXED");
    expect(server.hits("DetectSentiment")).toBe(4);
  });

  test("concurrent operations keep separate scripted state", async () => {
    server.script(
      "DetectSentiment",
      new Response("busy", { status: 503 }),
      jsonResponse({ Sentiment: "POSITIVE" })
    );
    server.script("DetectEntities", jsonResponse({ Entities: [{ Text: "Seattle" }] }));
    const sdk = client({ maxRetries: 1 });

    const [sentiment, entities] = await Promise.all([
      sdk.detectSentiment({ Text: "x", LanguageCode: "en" }),
      sdk.detectEntities({ Text: "x", LanguageCode: "en" }),
    ]);

    expect(sentiment.Sentiment).toBe("POSITIVE");
    expect(entities.Entities?.[0]?.Text).toBe("Seattle");
    expect(server.hits("DetectSentiment")).toBe(2);
    expect(server.hits("DetectEntities")).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the timeout", async () => {
    server.script("DetectSentiment", hang(200));
    await expect(
      client({ timeoutMs: 20 }).detectSentiment({ Text: "x", LanguageCode: "en" })
    ).rejects.toThrow();
  });

  test("an external abort signal cancels an in-flight request", async () => {
    server.script("DetectEntities", hang(200));
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5000 }).detectEntities(
      { Text: "x", LanguageCode: "en" },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  test("a request already aborted never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().detectSentiment({ Text: "x", LanguageCode: "en" }, { signal: controller.signal })
    ).rejects.toThrow();
    expect(server.hits("DetectSentiment")).toBe(0);
  });
});

describe("chaos: hostile and empty response bodies", () => {
  test("malformed JSON is returned as bounded text instead of crashing", async () => {
    server.script(
      "DetectSentiment",
      new Response("{not json", { status: 200, headers: { "content-type": "application/json" } })
    );
    const res: unknown = await client().detectSentiment({ Text: "x", LanguageCode: "en" });
    expect(res).toBe("{not json");
  });

  test("a truncated stream chunk resolves to the partial text", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"Sentiment":'));
        controller.close();
      },
    });
    server.script(
      "DetectSentiment",
      new Response(stream, { status: 200, headers: { "content-type": "application/json" } })
    );
    const res: unknown = await client().detectSentiment({ Text: "x", LanguageCode: "en" });
    expect(res).toBe('{"Sentiment":');
  });

  test("an empty 204 resolves to undefined", async () => {
    server.script("StopEntitiesDetectionJob", new Response(null, { status: 204 }));
    const res = await client().stopEntitiesDetectionJob({ JobId: "j-1" });
    expect(res).toBeUndefined();
  });

  test("a response larger than the configured ceiling is rejected", async () => {
    server.script(
      "DetectSentiment",
      jsonResponse({ Sentiment: "POSITIVE", padding: "x".repeat(200) })
    );
    await expect(
      client({ maxResponseBytes: 32 }).detectSentiment({ Text: "x", LanguageCode: "en" })
    ).rejects.toThrow(/exceeds the maximum allowed size/);
  });

  test("an error body is decoded and attached to the thrown error", async () => {
    server.script(
      "DetectSentiment",
      jsonResponse({ __type: "InvalidRequestException", message: "bad text" }, 400)
    );
    let caught: unknown;
    try {
      await client().detectSentiment({ Text: "x", LanguageCode: "en" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ComprehendApiError);
    const body = (caught as ComprehendApiError).body as JsonObject;
    expect(body.message).toBe("bad text");
    expect((caught as Error).message).not.toContain("bad text");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("an MCP tool rides through a 503 retry", async () => {
    server.script(
      "DetectSentiment",
      new Response("busy", { status: 503 }),
      jsonResponse({ Sentiment: "MIXED" })
    );
    const sdk = client({ maxRetries: 2 });

    const res = await callTool("DetectSentiment", { Text: "hello", LanguageCode: "en" }, sdk);

    expect((res as { Sentiment?: string }).Sentiment).toBe("MIXED");
    expect(server.hits("DetectSentiment")).toBe(2);
  });

  test("an MCP tool rejects invalid input without touching the network", async () => {
    await expect(callTool("DetectSentiment", { Text: 42 }, client())).rejects.toThrow(
      /Invalid input/
    );
    expect(server.hits("DetectSentiment")).toBe(0);
  });
});
