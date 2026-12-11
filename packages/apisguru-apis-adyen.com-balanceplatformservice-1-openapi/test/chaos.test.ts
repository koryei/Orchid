import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  BalancePlatformApiError,
  BalancePlatformClient,
  backoffDelay,
  parseBody,
  parseRetryAfter,
} from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { createChaosServer, jsonResponse, textResponse, type ChaosServer } from "./chaos-mock";

let server: ChaosServer;

beforeAll(() => {
  server = createChaosServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(maxRetries = 2, timeoutMs = 1000): BalancePlatformClient {
  return new BalancePlatformClient({
    baseUrl: `${server.url}/bcl/v1`,
    maxRetries,
    timeoutMs,
  });
}

describe("rate limiting (429)", () => {
  test("retries after Retry-After and then succeeds", async () => {
    server.script([
      textResponse("slow down", 429, { "Retry-After": "0" }),
      jsonResponse({ id: "BP1", status: "Active" }),
    ]);

    const res = await client().getBalancePlatform("BP1");

    expect(res.id).toBe("BP1");
    expect(server.hits).toEqual([
      "GET /bcl/v1/balancePlatforms/BP1",
      "GET /bcl/v1/balancePlatforms/BP1",
    ]);
  });

  test("honors an HTTP-date Retry-After header", async () => {
    const justNow = new Date(Date.now() - 1000).toUTCString();
    server.script([textResponse("slow down", 429, { "Retry-After": justNow }), jsonResponse({ id: "BP2" })]);

    const res = await client().getBalancePlatform("BP2");

    expect(res.id).toBe("BP2");
    expect(server.hits).toHaveLength(2);
  });

  test("gives up after maxRetries with a 429 error", async () => {
    server.script([
      textResponse("slow down", 429, { "Retry-After": "0" }),
      textResponse("slow down", 429, { "Retry-After": "0" }),
    ]);

    const error = await client(1)
      .getBalancePlatform("BP3")
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(BalancePlatformApiError);
    expect((error as BalancePlatformApiError).status).toBe(429);
    expect(server.hits).toHaveLength(2);
  });

  test("a 429 with an unusable Retry-After falls back to exponential backoff", async () => {
    server.script([textResponse("slow down", 429, { "Retry-After": "not-a-date" }), jsonResponse({ id: "BP4" })]);

    const res = await client().getBalancePlatform("BP4");

    expect(res.id).toBe("BP4");
  });
});

describe("transient outages (502/503/504)", () => {
  test("retries a 502 and recovers", async () => {
    server.script([textResponse("bad gateway", 502), jsonResponse({ id: "LE1" })]);

    expect((await client().getLegalEntity("LE1")).id).toBe("LE1");
    expect(server.hits).toHaveLength(2);
  });

  test("retries a 503 and recovers", async () => {
    server.script([textResponse("unavailable", 503), jsonResponse({ id: "LE2" })]);

    expect((await client().getLegalEntity("LE2")).id).toBe("LE2");
    expect(server.hits).toHaveLength(2);
  });

  test("retries a 504 and recovers", async () => {
    server.script([textResponse("gateway timeout", 504), jsonResponse({ id: "LE3" })]);

    expect((await client().getLegalEntity("LE3")).id).toBe("LE3");
    expect(server.hits).toHaveLength(2);
  });

  test("survives a 502 -> 503 -> 200 sequence", async () => {
    server.script([
      textResponse("bad gateway", 502),
      textResponse("unavailable", 503),
      jsonResponse({ id: "LE4" }),
    ]);

    expect((await client(2).getLegalEntity("LE4")).id).toBe("LE4");
    expect(server.hits).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    server.script([jsonResponse({ errorCode: "30_100", status: 400 }, 400)]);

    const error = await client()
      .getLegalEntity("LE5")
      .catch((err: unknown) => err);

    expect((error as BalancePlatformApiError).status).toBe(400);
    expect(server.hits).toHaveLength(1);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request once the timeout elapses", async () => {
    server.script([{ status: 200, hang: true }]);

    const started = Date.now();
    const error = await client(0, 30)
      .getDocument("DOC1")
      .catch((err: unknown) => err);

    expect(error).toBeDefined();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("handles a slow response that fits inside the timeout", async () => {
    server.script([{ ...jsonResponse({ id: "DOC2" }), delayMs: 10 }]);

    expect((await client(0, 1000).getDocument("DOC2")).id).toBe("DOC2");
  });

  test("propagates an external abort signal", async () => {
    server.script([{ status: 200, hang: true }]);
    const controller = new AbortController();
    const pending = client(0, 5000)
      .getDocument("DOC3", { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 10);

    expect(await pending).toBeDefined();
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(client(0, 5000).getDocument("DOC4", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("malformed and empty payloads", () => {
  test("returns raw text when the body is not JSON", async () => {
    server.script([textResponse("<html>oops</html>", 200)]);

    const res: unknown = await client().getDocument("DOC5");

    expect(res).toBe("<html>oops</html>");
  });

  test("surfaces malformed JSON in an error body without a parse crash", async () => {
    server.script([textResponse("{ not json", 422)]);

    const error = await client()
      .getPaymentInstrument("PI1")
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(BalancePlatformApiError);
    expect((error as BalancePlatformApiError).body).toBe("{ not json");
  });

  test("resolves an empty 204 to undefined", async () => {
    server.script([{ status: 204 }]);

    expect(await client().deleteTransferInstrument("TI1")).toBeUndefined();
  });

  test("resolves an empty 200 body to undefined", async () => {
    server.script([{ status: 200, body: "" }]);

    expect(await client().deleteDocument("DOC6")).toBeUndefined();
  });

  test("truncated JSON body is returned verbatim", async () => {
    server.script([textResponse('{"id": "trunc', 200)]);

    const res: unknown = await client().getDocument("DOC7");

    expect(res).toBe('{"id": "trunc');
  });
});

describe("MCP dispatch under chaos", () => {
  test("tool handler retries a 503 transparently", async () => {
    server.script([textResponse("unavailable", 503), jsonResponse({ id: "AH1" })]);

    const res = await callTool("getAccountHolder", { id: "AH1" }, client());

    expect((res as { id: string }).id).toBe("AH1");
    expect(server.hits).toHaveLength(2);
  });

  test("tool handler rejects with the API error after exhausting retries", async () => {
    server.script([textResponse("bad gateway", 502), textResponse("bad gateway", 502)]);

    await expect(callTool("getDocument", { id: "DOC8" }, client(1))).rejects.toBeInstanceOf(
      BalancePlatformApiError
    );
  });

  test("every MCP tool declares a schema, a handler and a path", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.path.startsWith("/")).toBe(true);
    }
  });
});

describe("retry helpers", () => {
  test("parseRetryAfter understands seconds, dates and garbage", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("garbage")).toBeNull();
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:05 GMT", now)).toBe(5000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBe(0);
  });

  test("backoffDelay honors Retry-After and is capped", () => {
    expect(backoffDelay(0, 123)).toBe(123);
    expect(backoffDelay(0, null)).toBeLessThanOrEqual(100);
    expect(backoffDelay(10, null)).toBeLessThanOrEqual(2000);
  });

  test("parseBody handles empty, JSON and text bodies", () => {
    expect(parseBody("")).toBeUndefined();
    expect(parseBody("   ")).toBeUndefined();
    expect(parseBody('{"a":1}')).toEqual({ a: 1 });
    expect(parseBody("plain")).toBe("plain");
  });
});
