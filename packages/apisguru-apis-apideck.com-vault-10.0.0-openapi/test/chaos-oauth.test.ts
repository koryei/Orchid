import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { failure, json, mockFetch } from "./chaos-helpers";

const CONNECTION = { unifiedApi: "crm", serviceId: "pipedrive" } as const;

describe("chaos: OAuth refresh single-flight races", () => {
  test("concurrent token refreshes collapse into exactly one HTTP request", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json({ data: { id: "crm+pipedrive" } });
    });
    const client = new OrchidClient({ fetch });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.connectionsToken(CONNECTION))
    );
    expect(calls).toHaveLength(1);
    for (const result of results) {
      expect(result).toEqual({ data: { id: "crm+pipedrive" } });
    }
  });

  test("a second refresh starts once the first settled", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    await client.connectionsToken(CONNECTION);
    await client.connectionsToken(CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("a failed refresh is not cached: the next call retries", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ data: { id: "ok" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await failure(() => client.connectionsToken(CONNECTION));
    expect(error instanceof ApiError).toBe(true);
    await expect(client.connectionsToken(CONNECTION)).resolves.toEqual({ data: { id: "ok" } });
    expect(calls).toHaveLength(2);
  });

  test("every waiter of a failed refresh observes the same rejection", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json({ message: "invalid_grant" }, 401);
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () => failure(() => client.connectionsToken(CONNECTION)))
    );
    expect(calls).toHaveLength(1);
    for (const outcome of outcomes) {
      expect(outcome instanceof ApiError).toBe(true);
    }
  });

  test("different connections refresh independently", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json({ data: {} });
    });
    const client = new OrchidClient({ fetch });
    await Promise.all([
      client.connectionsToken({ unifiedApi: "crm", serviceId: "pipedrive" }),
      client.connectionsToken({ unifiedApi: "crm", serviceId: "salesforce" }),
      client.connectionsToken({ unifiedApi: "hris", serviceId: "pipedrive" }),
    ]);
    expect(calls).toHaveLength(3);
  });

  test("pre-aborted waiters never reach the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = createClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    await failure(() => client.connectionsToken(CONNECTION, { signal: controller.signal }));
    expect(calls).toHaveLength(0);
  });

  test("the single-flight map is drained after repeated bursts", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    for (let round = 0; round < 5; round += 1) {
      await Promise.all([
        client.connectionsToken(CONNECTION),
        client.connectionsToken(CONNECTION),
        client.connectionsToken(CONNECTION),
      ]);
    }
    expect(calls).toHaveLength(5);
  });

  test("MCP token tool shares the same single-flight behaviour", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json({ data: { id: "crm+pipedrive" } });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        server.callTool("connections_token", { unifiedApi: "crm", serviceId: "pipedrive" })
      )
    );
    expect(calls).toHaveLength(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("rate-limit exhaustion is reported as a tool error with the status", async () => {
    const { fetch } = mockFetch(() => json({ message: "quota" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("logs_all", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("malformed JSON surfaces as a tool error", async () => {
    const { fetch } = mockFetch(
      () => new Response("{broken", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("consumers_all", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("empty 204 payloads are rendered as a null text result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("connections_delete", {
      unifiedApi: "crm",
      serviceId: "pipedrive",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("every tool rejects unknown input keys", async () => {
    const { fetch } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const tool of server.listTools()) {
      const parsed = tool.inputSchema.safeParse({ unknownKey: 1 });
      expect(parsed.success).toBe(false);
    }
  });

  test("a network failure is reported without leaking the api key", async () => {
    const secret = "sk_live_mcp_secret";
    const failing: FetchLike = async () => {
      throw new Error(`breaker open for ${secret}`);
    };
    const server = createMcpServer(
      new OrchidClient({ fetch: failing, apiKey: secret, maxRetries: 0 })
    );
    const result = await server.callTool("consumers_one", { consumerId: "c1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(secret)).toBe(false);
  });
});
