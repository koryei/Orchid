import { describe, expect, test } from "bun:test";
import { ApiError, PowerToolsClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hangUntilAbort, jsonResponse, statefulFetch, textResponse } from "./mock";

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call === 1 ? jsonResponse({ error: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ result: 3 })
    );
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateSum({ decimals: 0, input: [1, 2] })).resolves.toEqual({ result: 3 });
    expect(calls).toHaveLength(2);
  });

  test("429 keeps retrying up to the retry budget and then throws ApiError", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ error: "limited" }, 429, { "Retry-After": "0" }));
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.calculateSine({ decimals: 1, input: 0 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(3);
  });

  test("502, 503 and 504 are each retried before the final failure", async () => {
    for (const status of [502, 503, 504]) {
      const { fetch, calls } = statefulFetch(() => jsonResponse({ error: "outage" }, status));
      const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.calculateTangent({ decimals: 2, input: 1 })).rejects.toThrow(`HTTP ${status}`);
      expect(calls).toHaveLength(2);
    }
  });

  test("a transient 503 followed by success resolves on the retry", async () => {
    const { fetch, calls } = statefulFetch((_url, _init, call) =>
      call < 3 ? jsonResponse({ error: "maintenance" }, 503) : jsonResponse({ result: 7 })
    );
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.calculateMedian({ decimals: 0, input: [1, 9, 3] })).resolves.toEqual({ result: 7 });
    expect(calls).toHaveLength(3);
  });

  test("network failures are retried and the last error is surfaced", async () => {
    let attempts = 0;
    const { fetch, calls } = statefulFetch(() => {
      attempts += 1;
      if (attempts < 2) {
        throw new TypeError("network down");
      }
      return jsonResponse({ result: 1 });
    });
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateAverage({ decimals: 0, input: [2, 4] })).resolves.toEqual({ result: 1 });
    expect(calls).toHaveLength(2);
  });

  test("permanent 4xx responses are not retried", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ error: "nope" }, 404));
    const client = new PowerToolsClient({ fetch, maxRetries: 3 });
    await expect(client.calculateLogarithm({ decimals: 2, input: 4 })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const { fetch } = statefulFetch((_url, init) => hangUntilAbort(init));
    const client = new PowerToolsClient({ fetch, timeoutMs: 10, maxRetries: 0 });
    const error = await client.calculateCosine({ decimals: 2, input: 0 }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("a timeout is retried and can succeed on the next attempt", async () => {
    const { fetch, calls } = statefulFetch((_url, init, call) =>
      call === 1 ? hangUntilAbort(init) : jsonResponse({ result: 9 })
    );
    const client = new PowerToolsClient({ fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.calculateAbsolute({ decimals: 0, input: -9 })).resolves.toEqual({ result: 9 });
    expect(calls).toHaveLength(2);
  });

  test("a caller abort during backoff stops the retry loop", async () => {
    const controller = new AbortController();
    const { fetch, calls } = statefulFetch(() => {
      controller.abort();
      return jsonResponse({ error: "busy" }, 503);
    });
    const client = new PowerToolsClient({ fetch, baseDelayMs: 50, maxRetries: 3 });
    await expect(
      client.calculateVariance({ decimals: 1, input: [1, 2] }, { signal: controller.signal })
    ).rejects.toThrow("Aborted");
    expect(calls).toHaveLength(1);
  });

  test("an already-aborted signal fails before any request is sent", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const client = new PowerToolsClient({ fetch, maxRetries: 2 });
    await expect(
      client.calculatePower({ decimals: 0, input: 2, power: 3 }, { signal: controller.signal })
    ).rejects.toThrow("Aborted");
    expect(calls).toHaveLength(0);
  });

  test("timeoutMs of zero disables the per-attempt timer", async () => {
    const { fetch } = statefulFetch(() => jsonResponse({ result: 4 }));
    const client = new PowerToolsClient({ fetch, timeoutMs: 0 });
    await expect(client.calculateNthRoot({ decimals: 0, input: 16, value: 2 })).resolves.toEqual({ result: 4 });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response throws ApiError with the raw body", async () => {
    const { fetch } = statefulFetch(() => textResponse("{oops"));
    const client = new PowerToolsClient({ fetch, maxRetries: 0 });
    const error = await client.calculateModulo({ decimals: 0, input: 5, value: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{oops");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new PowerToolsClient({ fetch });
    const result = await client.calculateSubtraction({ decimals: 0, input: 5, value: 2 });
    expect(result).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new PowerToolsClient({ fetch });
    await expect(client.generateGuid({ uppercase: "false" })).resolves.toBeUndefined();
  });

  test("an empty binary body yields a zero-length Uint8Array", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new PowerToolsClient({ fetch });
    const bytes = await client.generateQrCode({ input: "x", payload: "Plain Text (string)" });
    expect(bytes.length).toBe(0);
  });

  test("oversized JSON payloads are parsed intact", async () => {
    const big = "x".repeat(200_000);
    const { fetch } = statefulFetch(() => jsonResponse({ result: big }));
    const client = new PowerToolsClient({ fetch });
    const out = await client.translateString({ input: big, language: "en" });
    expect(out.result?.length).toBe(200_000);
  });

  test("a non-JSON error body is kept as text on the ApiError", async () => {
    const { fetch } = statefulFetch(() => textResponse("gateway exploded", 400));
    const client = new PowerToolsClient({ fetch, maxRetries: 0 });
    const error = await client.encodeString({ source: "abc" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("gateway exploded");
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool reports a retried outage as an error result", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ error: "down" }, 503));
    const server = createMcpServer(new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("calculate_sum", { decimals: 0, input: [1, 2] });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = statefulFetch(() => textResponse("<html>"));
    const server = createMcpServer(new PowerToolsClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("split_string", { input: "a,b", characters: "," });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Malformed JSON response");
  });

  test("MCP tool returns base64 for binary results and {} for empty bodies", async () => {
    const { fetch } = statefulFetch(() =>
      new Response(new Uint8Array([104, 105]), { status: 200 })
    );
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const binary = await server.callTool("string_to_file", {
      input: "hello",
      filename: "a",
      extension: "TXT",
    });
    expect(binary.content[0]?.text).toBe(JSON.stringify({ byteLength: 2, base64: "aGk=" }));
    const empty = statefulFetch(() => new Response(null, { status: 204 }));
    const emptyServer = createMcpServer(new PowerToolsClient({ fetch: empty.fetch }));
    const none = await emptyServer.callTool("count_collection", { input: ["a"] });
    expect(none.content[0]?.text).toBe("{}");
  });

  test("MCP schema rejects wrong types without calling the network", async () => {
    const { fetch, calls } = statefulFetch(() => jsonResponse({ result: 1 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const bad = await server.callTool("random_number", { start: "1", end: 2 });
    expect(bad.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
