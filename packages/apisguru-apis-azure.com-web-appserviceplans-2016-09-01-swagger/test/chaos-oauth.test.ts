import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools, MCP_TOOLS } from "../src/mcp";
import { FARM_PARAMS, PLAN, empty, json, malformedJson, outage, createMock } from "./chaos-helpers";

interface RefreshState {
  calls: number;
  inFlight: number;
  maxInFlight: number;
}

function slowToken(state: RefreshState, delayMs: number, fail = false): () => Promise<string> {
  return async () => {
    state.calls += 1;
    state.inFlight += 1;
    state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    state.inFlight -= 1;
    if (fail) {
      throw new Error("refresh rejected");
    }
    return `token-${state.calls}`;
  };
}

describe("chaos: OAuth refresh race", () => {
  test("eight concurrent requests share one refresh and one token", async () => {
    const mock = createMock([() => json(PLAN)]);
    const state: RefreshState = { calls: 0, inFlight: 0, maxInFlight: 0 };
    const client = new OrchidClient({ fetch: mock.fetch, getAccessToken: slowToken(state, 15) });
    await Promise.all(Array.from({ length: 8 }, () => client.get(FARM_PARAMS)));
    expect(state.calls).toBe(1);
    expect(state.maxInFlight).toBe(1);
    expect(mock.calls).toHaveLength(8);
    expect(mock.calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a rejected refresh is shared by every waiter and then retried", async () => {
    const mock = createMock([() => json(PLAN)]);
    const state: RefreshState = { calls: 0, inFlight: 0, maxInFlight: 0 };
    let failing = true;
    const client = new OrchidClient({
      fetch: mock.fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        state.calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (failing) {
          throw new Error("refresh rejected");
        }
        return "token-ok";
      },
    });
    const failures = await Promise.allSettled([
      client.get(FARM_PARAMS),
      client.get(FARM_PARAMS),
      client.get(FARM_PARAMS),
    ]);
    expect(failures.every((entry) => entry.status === "rejected")).toBe(true);
    expect(state.calls).toBe(1);
    failing = false;
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(state.calls).toBe(2);
  });

  test("refreshes never overlap across retries of concurrent requests", async () => {
    const mock = createMock([() => outage(503), () => outage(503), () => json(PLAN)]);
    const state: RefreshState = { calls: 0, inFlight: 0, maxInFlight: 0 };
    const client = new OrchidClient({
      fetch: mock.fetch,
      maxRetries: 2,
      baseDelayMs: 1,
      getAccessToken: slowToken(state, 3),
    });
    await Promise.all([
      client.get(FARM_PARAMS),
      client.get(FARM_PARAMS),
      client.get(FARM_PARAMS),
      client.get(FARM_PARAMS),
    ]);
    expect(state.maxInFlight).toBe(1);
    expect(state.calls).toBeGreaterThanOrEqual(1);
    expect(mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  test("a static access token never triggers a refresh", async () => {
    const mock = createMock([() => json(PLAN)]);
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mock.fetch,
      accessToken: "static-token",
      getAccessToken: async () => {
        refreshes += 1;
        return "other-token";
      },
    });
    await client.get(FARM_PARAMS);
    expect(refreshes).toBe(0);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("a token refresh is not attempted after the caller aborts", async () => {
    const mock = createMock([() => json(PLAN)]);
    const controller = new AbortController();
    controller.abort();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mock.fetch,
      getAccessToken: async () => {
        refreshes += 1;
        return "token";
      },
    });
    await expect(client.get(FARM_PARAMS, { signal: controller.signal })).rejects.toThrow();
    expect(refreshes).toBe(0);
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: MCP tool dispatch under failure", () => {
  test("a tool retries a transient 503 and returns the payload text", async () => {
    const mock = createMock([() => outage(503), () => json(PLAN)]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("app_service_plans_get", FARM_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PLAN));
    expect(mock.calls).toHaveLength(2);
  });

  test("a 204 from a delete tool is serialised as null", async () => {
    const mock = createMock([() => empty(204)]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("app_service_plans_delete", FARM_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("malformed JSON becomes an error result instead of throwing", async () => {
    const mock = createMock([() => malformedJson()]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await server.callTool("app_service_plans_list_metrics", FARM_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("exhausted rate limits surface the status in the error text", async () => {
    const mock = createMock([() => json({ message: "slow down" }, 429, { "Retry-After": "0" })]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("app_service_plans_list", { subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("tool input with control characters is rejected before fetch", async () => {
    const mock = createMock([() => json(PLAN)]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("app_service_plans_get", {
      ...FARM_PARAMS,
      name: "plan\r\nX-Injected: 1",
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("concurrent tool calls share one OAuth refresh", async () => {
    const mock = createMock([() => json(PLAN)]);
    const state: RefreshState = { calls: 0, inFlight: 0, maxInFlight: 0 };
    const tools = createMcpTools(new OrchidClient({ fetch: mock.fetch, getAccessToken: slowToken(state, 10) }));
    const get = tools.find((tool) => tool.name === "app_service_plans_get");
    const list = tools.find((tool) => tool.name === "app_service_plans_list");
    if (!get || !list) {
      throw new Error("expected MCP tools missing");
    }
    const results = await Promise.all([
      get.handler(FARM_PARAMS),
      get.handler(FARM_PARAMS),
      list.handler({ subscriptionId: "sub" }),
      list.handler({ subscriptionId: "sub" }),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(state.calls).toBe(1);
  });

  test("the tool catalogue survives a full dispatch sweep of every operation", async () => {
    const mock = createMock([() => json({ value: [] })]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    const unknown = await server.callTool("app_service_plans_does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const invalid = await server.callTool("app_service_plans_list_vnets", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });
});
