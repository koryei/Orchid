import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { SecurityError } from "../src/security";

interface Step {
  status: number;
  headers?: Record<string, string>;
  body?: string;
  delayMs?: number;
  echo?: boolean;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let script: Step[] = [];
let calls = 0;
let lastUrl = "";

function defaultStep(): Step {
  return { status: 200, body: JSON.stringify({ ok: true }) };
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      calls += 1;
      lastUrl = req.url;
      const step = script.shift() ?? defaultStep();
      const text = await req.text();
      if (step.delayMs) {
        await Bun.sleep(step.delayMs);
      }
      if (step.echo) {
        return new Response(JSON.stringify({ method: req.method, body: text, url: req.url }), {
          status: step.status,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(step.body ?? null, { status: step.status, headers: step.headers });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  script = [];
  calls = 0;
  lastUrl = "";
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    fetch: globalThis.fetch as FetchLike,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 2_000,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

describe("stateful chaos mock: rate limits and outages", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    script = [
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "slow down" }) },
      { status: 200, body: JSON.stringify({ creditBalance: 9 }) },
    ];
    await expect(client().getBalance()).resolves.toEqual({ creditBalance: 9 });
    expect(calls).toBe(2);
  });

  test("429 exhaustion surfaces ApiError with the parsed body", async () => {
    script = [
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "slow" }) },
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ message: "slow" }) },
    ];
    const error = await client({ maxRetries: 1 }).getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(429);
    expect(error instanceof ApiError ? error.body : null).toEqual({ message: "slow" });
    expect(calls).toBe(2);
  });

  test("502, 503 and 504 are retried in order before success", async () => {
    script = [
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { status: 504, body: "gateway timeout" },
      { status: 200, body: JSON.stringify({ groups: [] }) },
    ];
    await expect(client({ maxRetries: 3 }).listGroups()).resolves.toEqual({ groups: [] });
    expect(calls).toBe(4);
  });

  test("504 exhaustion surfaces ApiError with the text body", async () => {
    script = [{ status: 504, body: "gateway timeout" }, { status: 504, body: "gateway timeout" }];
    const error = await client({ maxRetries: 1 }).listGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(504);
    expect(error instanceof ApiError ? error.body : null).toBe("gateway timeout");
    expect(calls).toBe(2);
  });

  test("500 is not retried", async () => {
    script = [{ status: 500, body: JSON.stringify({ message: "boom" }) }];
    const error = await client({ maxRetries: 3 }).getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toBe(1);
  });

  test("a hanging server is aborted by the timeout", async () => {
    script = [{ status: 200, delayMs: 400, body: JSON.stringify({ late: true }) }];
    const started = Date.now();
    const error = await client({ timeoutMs: 30, maxRetries: 0 }).getBalance().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("network failures are retried and then reported as SecurityError", async () => {
    let attempts = 0;
    const failing: FetchLike = () => {
      attempts += 1;
      return Promise.reject(new Error("connect ECONNREFUSED"));
    };
    const error = await new OrchidClient({ baseUrl, fetch: failing, maxRetries: 2, baseDelayMs: 1 })
      .getBalance()
      .catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    expect(attempts).toBe(3);
  });
});

describe("stateful chaos mock: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    script = [{ status: 200, body: "{not-json" }];
    const error = await client({ maxRetries: 0 }).listTemplates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.message : "").toBe("Malformed JSON response");
  });

  test("malformed JSON on a retryable 503 is retried and then succeeds", async () => {
    script = [
      { status: 503, body: "<html>upstream</html>" },
      { status: 200, body: JSON.stringify({ templates: [1] }) },
    ];
    await expect(client({ maxRetries: 1 }).listTemplates()).resolves.toEqual({ templates: [1] });
    expect(calls).toBe(2);
  });

  test("empty 204 responses resolve to undefined", async () => {
    script = [{ status: 204 }];
    await expect(client().deleteContact("c-1")).resolves.toBeUndefined();
    expect(calls).toBe(1);
  });

  test("empty 204 responses on PUT mark-read resolve to undefined", async () => {
    script = [{ status: 204 }, { status: 204 }];
    const api = client();
    await expect(api.markMessageReadPut("m-1")).resolves.toBeUndefined();
    await expect(api.markMessageUnreadPost("m-1")).resolves.toBeUndefined();
    expect(calls).toBe(2);
  });

  test("an empty 200 body resolves to undefined", async () => {
    script = [{ status: 200, body: "" }];
    await expect(client().getBalance()).resolves.toBeUndefined();
  });
});

describe("stateful chaos mock: concurrency", () => {
  test("eight concurrent requests all succeed against the same mock", async () => {
    const api = client();
    const results = await Promise.all(Array.from({ length: 8 }, (_value, index) => api.getContact(`c-${index}`)));
    expect(results).toHaveLength(8);
    expect(results.every((entry) => entry !== null)).toBe(true);
    expect(calls).toBe(8);
  });

  test("concurrent requests each retry their own 429", async () => {
    script = [
      { status: 429, headers: { "Retry-After": "0" }, body: "{}" },
      { status: 429, headers: { "Retry-After": "0" }, body: "{}" },
      { status: 200, body: JSON.stringify({ ok: 1 }) },
      { status: 200, body: JSON.stringify({ ok: 2 }) },
    ];
    const api = client({ maxRetries: 1 });
    const results = await Promise.all([api.getBalance(), api.getBalance()]);
    expect(results).toHaveLength(2);
    expect(calls).toBe(4);
  });

  test("POST bodies round-trip through the mock unchanged", async () => {
    script = [{ status: 200, echo: true }];
    const payload = { recipientNumber: "+27820000000", message: "hello" };
    const result = (await client().sendSms(payload)) as { method: string; body: string };
    expect(result.method).toBe("POST");
    expect(JSON.parse(result.body)).toEqual(payload);
    expect(lastUrl).toBe(`${baseUrl}/api/rest/v1/sms/send`);
  });
});

describe("stateful chaos mock: MCP tool dispatch", () => {
  test("MCP tools recover from a 503 outage", async () => {
    script = [{ status: 503, body: "down" }, { status: 200, body: JSON.stringify({ creditBalance: 3 }) }];
    const mcp = createMcpServer(client({ maxRetries: 1 }));
    const result = await mcp.callTool("get_balance", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ creditBalance: 3 }));
    expect(calls).toBe(2);
  });

  test("MCP tools report exhausted 429 attempts as errors", async () => {
    script = [
      { status: 429, headers: { "Retry-After": "0" }, body: "{}" },
      { status: 429, headers: { "Retry-After": "0" }, body: "{}" },
    ];
    const mcp = createMcpServer(client({ maxRetries: 1 }));
    const result = await mcp.callTool("list_groups", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tools report malformed JSON as errors", async () => {
    script = [{ status: 200, body: "{broken" }];
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("get_balance", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("ten concurrent MCP dispatches all complete", async () => {
    const mcp = createMcpServer(client());
    const results = await Promise.all(
      Array.from({ length: 10 }, (_value, index) => mcp.callTool("get_contact", { contactId: `c-${index}` }))
    );
    expect(results).toHaveLength(10);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
    expect(calls).toBe(10);
  });
});
