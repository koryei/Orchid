/**
 * Chaos part 2: timeouts, caller aborts, malformed payloads, empty 204
 * responses and the MCP edge cases they expose.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import type { ScriptStep } from "./chaos-1.test";

interface MockRequest {
  readonly method: string;
  readonly path: string;
}

interface LocalMock {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  script(steps: readonly ScriptStep[]): void;
}

const steps: ScriptStep[] = [];
let cursor = 0;
const requests: MockRequest[] = [];

function nextStep(): ScriptStep {
  const index = Math.min(cursor, Math.max(steps.length - 1, 0));
  cursor += 1;
  return steps[index] ?? { status: 200, body: { ok: true } };
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const step = nextStep();
    requests.push({ method: req.method, path: url.pathname });
    if (step.hangMs !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, step.hangMs));
    }
    const headers: Record<string, string> = { "Content-Type": "application/json", ...step.headers };
    if (step.status === 204) {
      return new Response(null, { status: 204, headers });
    }
    const text =
      step.raw ?? (step.malformed === true ? '{"broken":' : JSON.stringify(step.body ?? { ok: true }));
    return new Response(text, { status: step.status, headers });
  },
});

const mock: LocalMock = {
  baseUrl: `http://127.0.0.1:${server.port}`,
  requests,
  script(next: readonly ScriptStep[]): void {
    steps.length = 0;
    steps.push(...next);
    cursor = 0;
    requests.length = 0;
  },
};

afterAll(() => {
  void server.stop(true);
});

function client(maxRetries = 0, timeoutMs = 200): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, maxRetries, baseDelayMs: 1, timeoutMs });
}

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via AbortController timeout", async () => {
    mock.script([{ status: 200, body: { marketId: "de_DE" }, hangMs: 3_000 }]);
    const started = Date.now();
    const error = await client(0, 150).marketsGet().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("honours a caller signal aborted before the request starts", async () => {
    mock.script([{ status: 200, body: [] }]);
    const controller = new AbortController();
    controller.abort();
    await expect(client(0).marketsGet({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(mock.requests).toHaveLength(0);
  });

  test("honours a caller signal aborted while the request hangs", async () => {
    mock.script([{ status: 200, body: [], hangMs: 3_000 }]);
    const controller = new AbortController();
    const pending = client(0, 5_000).marketsGet({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 30);
    await expect(pending).rejects.toThrow("aborted");
  });

  test("retries after a timeout and then succeeds", async () => {
    mock.script([
      { status: 200, body: [], hangMs: 3_000 },
      { status: 200, body: [{ marketId: "de_DE" }] },
    ]);
    const markets = await client(1, 120).marketsGet();
    expect(markets).toEqual([{ marketId: "de_DE" }]);
    expect(mock.requests).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    mock.script([{ status: 200, malformed: true }]);
    await expect(client(0).marketsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a malformed error body as raw text instead of throwing early", async () => {
    mock.script([{ status: 500, malformed: true }]);
    const error = await client(0).marketsGet().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 500");
      expect((error as { body?: unknown }).body).toBe('{"broken":');
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    mock.script([{ status: 204 }]);
    const result: unknown = await client(0).marketsGet();
    expect(result).toBeUndefined();
    expect(mock.requests).toHaveLength(1);
  });

  test("returns undefined for an empty 200 body", async () => {
    mock.script([{ status: 200, raw: "" }]);
    const result: unknown = await client(0).marketsGet();
    expect(result).toBeUndefined();
  });

  test("decodes a JSON primitives payload without losing its type", async () => {
    mock.script([{ status: 200, body: 42 }]);
    const result: unknown = await client(0).marketsGet();
    expect(result).toBe(42);
  });
});

describe("chaos: MCP tools under hostile upstream responses", () => {
  test("an empty 204 upstream body yields a string text block", async () => {
    mock.script([{ status: 204 }]);
    const server204 = createMcpServer(client(0));
    const result = await server204.callTool("markets_get", {});
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(typeof result.content[0]?.text).toBe("string");
  });

  test("a malformed upstream body is reported as a tool error", async () => {
    mock.script([{ status: 200, malformed: true }]);
    const result = await createMcpServer(client(0)).callTool("markets_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("a retryable outage surfaces as a status prefixed tool error", async () => {
    mock.script([{ status: 503, body: { message: "down" } }]);
    const result = await createMcpServer(client(1)).callTool("market_get", { marketId: "de_DE" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("the strict schema rejects unknown fields before any request", async () => {
    mock.script([{ status: 200, body: [] }]);
    const result = await createMcpServer(client(0)).callTool("markets_get", { unexpected: true });
    expect(result.isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });
});
