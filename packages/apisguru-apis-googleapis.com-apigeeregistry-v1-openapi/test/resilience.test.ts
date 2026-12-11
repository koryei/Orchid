import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { backoffDelay, decideRetry, parseRetryAfter, sleepAbortable, withRetries } from "../src/resilience";
import { startChaosServer } from "./mock-server";
import type { ChaosStep } from "./mock-server";

const PARENT = "projects/p/locations/global";

describe("resilience: Retry-After parsing", () => {
  test("parses delta-seconds, fractions and rejects junk", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("soon-ish")).toBeUndefined();
  });

  test("parses an HTTP-date relative to now and never goes negative", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now + 60_000)).toBe(0);
  });

  test("backoff doubles per attempt and is always capped", () => {
    expect(backoffDelay(0, 10)).toBe(10);
    expect(backoffDelay(1, 10)).toBe(20);
    expect(backoffDelay(2, 10)).toBe(40);
    expect(backoffDelay(9, 10)).toBe(2_000);
    expect(backoffDelay(0, 10, 50_000, 100)).toBe(100);
  });

  test("decideRetry refuses non-transient statuses and caller aborts", () => {
    expect(decideRetry({ attempt: 0, maxRetries: 2, status: 400, baseDelayMs: 1 }).retry).toBe(false);
    expect(decideRetry({ attempt: 0, maxRetries: 2, status: 503, baseDelayMs: 1 }).retry).toBe(true);
    expect(decideRetry({ attempt: 0, maxRetries: 2, status: 503, baseDelayMs: 1, aborted: true }).retry).toBe(false);
    expect(decideRetry({ attempt: 2, maxRetries: 2, status: 503, baseDelayMs: 1 }).retry).toBe(false);
  });

  test("sleepAbortable rejects promptly when the signal aborts", async () => {
    const controller = new AbortController();
    const pending = sleepAbortable(5_000, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/);
  });

  test("withRetries stops on the first success and counts attempts", async () => {
    let calls = 0;
    const value = await withRetries(
      async () => {
        calls += 1;
        if (calls < 3) {
          throw new Error("flaky");
        }
        return "ok";
      },
      { maxRetries: 5, baseDelayMs: 1 }
    );
    expect(value).toBe("ok");
    expect(calls).toBe(3);
  });
});

describe("MCP chaos", () => {
  test("a transient outage inside a tool handler is retried transparently", async () => {
    const steps: ChaosStep[] = [{ status: 503, body: "{}" }, { body: JSON.stringify({ apis: [{ name: "a" }] }) }];
    const server = startChaosServer(steps);
    try {
      const client = new OrchidClient({ baseUrl: server.url, maxRetries: 1, baseDelayMs: 1 });
      const result = await createMcpServer(client).callTool("list_apis", { parent: PARENT });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify({ apis: [{ name: "a" }] }));
    } finally {
      server.close();
    }
  });

  test("a rate limit exhaustion is reported as an error result with its status", async () => {
    const server = startChaosServer([{ status: 429, headers: { "Retry-After": "0" }, body: "{}" }]);
    try {
      const client = new OrchidClient({ baseUrl: server.url, maxRetries: 0, baseDelayMs: 1 });
      const result = await createMcpServer(client).callTool("get_operation", { name: "projects/p/operations/o" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    } finally {
      server.close();
    }
  });

  test("every tool rejects schema-invalid input before touching the network", async () => {
    const server = startChaosServer([{ body: "{}" }]);
    try {
      const server_ = createMcpServer(new OrchidClient({ baseUrl: server.url }));
      const result = await server_.callTool("list_apis", { parent: "" });
      expect(result.isError).toBe(true);
      expect(server.requests.length).toBe(0);
    } finally {
      server.close();
    }
  });

  test("an empty 204 from a write tool returns the OK marker", async () => {
    const server = startChaosServer([{ status: 204, body: "" }]);
    try {
      const client = new OrchidClient({ baseUrl: server.url });
      const result = await createMcpServer(client).callTool("cancel_operation", {
        name: "projects/p/operations/o",
      });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("OK");
    } finally {
      server.close();
    }
  });
});
