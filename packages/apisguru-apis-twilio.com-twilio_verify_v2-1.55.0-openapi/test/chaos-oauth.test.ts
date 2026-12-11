import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { createTokenSource, type TokenSource } from "../src/token-source";
import { startChaosMock, type ChaosMock } from "./chaos-server";

const SERVICE_SID = `VA${"a".repeat(32)}`;

let mock: ChaosMock;

beforeEach(() => {
  mock = startChaosMock();
});

afterAll(() => {
  mock.stop();
});

function delayedLoader(delayMs: number, source: { loads: number }): () => Promise<string> {
  return async () => {
    source.loads += 1;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return `token-${source.loads}`;
  };
}

describe("oauth refresh race: single flight", () => {
  test("twenty concurrent callers trigger exactly one refresh", async () => {
    const counter = { loads: 0 };
    const tokens: TokenSource = createTokenSource(delayedLoader(15, counter));
    const results = await Promise.all(Array.from({ length: 20 }, () => tokens.refresh()));
    expect(counter.loads).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(tokens.current()).toBe("token-1");
  });

  test("the in-flight promise is shared by identity", async () => {
    const counter = { loads: 0 };
    const tokens = createTokenSource(delayedLoader(10, counter));
    const first = tokens.refresh();
    const second = tokens.refresh();
    expect(first).toBe(second);
    await first;
    expect(counter.loads).toBe(1);
  });

  test("a later refresh after the flight settles starts a new load", async () => {
    const counter = { loads: 0 };
    const tokens = createTokenSource(delayedLoader(1, counter));
    await tokens.refresh();
    await tokens.refresh();
    expect(counter.loads).toBe(2);
    expect(tokens.current()).toBe("token-2");
  });

  test("a failed refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const tokens = createTokenSource(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("authorization server unavailable");
      }
      return "recovered";
    });
    const failures = await Promise.all(
      Array.from({ length: 5 }, () => tokens.refresh().catch((err: unknown) => err))
    );
    for (const failure of failures) {
      expect(failure instanceof Error).toBe(true);
    }
    expect(attempts).toBe(1);
    expect(tokens.current()).toBeUndefined();
    await expect(tokens.refresh()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("reset drops the cached token but not an in-flight refresh", async () => {
    const counter = { loads: 0 };
    const tokens = createTokenSource(delayedLoader(10, counter));
    const flight = tokens.refresh();
    tokens.reset();
    await flight;
    expect(tokens.current()).toBe("token-1");
    await tokens.refresh();
    expect(counter.loads).toBe(2);
  });

  test("concurrent refreshes against a live token endpoint hit it once", async () => {
    mock.tokenDelay(20);
    const tokens = createTokenSource(async () => {
      const response = await fetch(`${mock.url}/oauth/token`, { method: "POST" });
      const payload = (await response.json()) as { access_token: string };
      return payload.access_token;
    });
    const results = await Promise.all(Array.from({ length: 12 }, () => tokens.refresh()));
    expect(mock.tokenHits()).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  test("sequential refreshes hit the token endpoint once per flight", async () => {
    mock.tokenDelay(1);
    const tokens = createTokenSource(async () => {
      const response = await fetch(`${mock.url}/oauth/token`, { method: "POST" });
      const payload = (await response.json()) as { access_token: string };
      return payload.access_token;
    });
    await tokens.refresh();
    await tokens.refresh();
    expect(mock.tokenHits()).toBe(2);
  });
});

describe("chaos: MCP tool dispatch under failure", () => {
  test("an HTTP failure becomes an error result, never a thrown exception", async () => {
    mock.script([{ status: 503, body: { message: "unavailable" } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url, maxRetries: 0 }));
    const result = await server.callTool("fetch_service", { Sid: SERVICE_SID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("a malformed JSON body becomes an error result", async () => {
    mock.script([{ status: 200, body: "{oops" }]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url, maxRetries: 0 }));
    const result = await server.callTool("list_service", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("a hanging upstream is bounded by the client timeout", async () => {
    mock.script([{ status: 200, hang: true }]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url, maxRetries: 0, timeoutMs: 25 }));
    const started = Date.now();
    const result = await server.callTool("list_service", {});
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a successful dispatch returns the JSON payload as text", async () => {
    mock.script([{ status: 200, body: { services: [{ sid: SERVICE_SID }] } }]);
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url }));
    const result = await server.callTool("list_service", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"services":[{"sid":"${SERVICE_SID}"}]}`);
  });

  test("a schema violation is rejected before any request is sent", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url }));
    const result = await server.callTool("fetch_service", { Sid: "nope" });
    expect(result.isError).toBe(true);
    expect(mock.count()).toBe(0);
  });
});
