import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, ConsumptionClient, createClient } from "../src/client.js";
import { createTools, findTool } from "../src/mcp.js";
import {
  createMockState,
  emptyScenario,
  jsonScenario,
  resetMockState,
  startMockServer,
  type MockServer,
  type MockState,
} from "./mock-server.js";

const state: MockState = createMockState();
const server: MockServer = startMockServer(state);

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  resetMockState(state);
});

function client(overrides: Record<string, unknown> = {}) {
  return createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1, ...overrides });
}

describe("single-flight OAuth token refresh", () => {
  test("ten concurrent calls share exactly one refresh", async () => {
    let refreshes = 0;
    for (let i = 0; i < 10; i++) state.queue.push(jsonScenario({ value: [] }));
    const shared = new ConsumptionClient({
      baseUrl: server.baseUrl,
      authToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => shared.listOperations()));
    expect(refreshes).toBe(1);
    expect(state.hits).toBe(10);
    expect(state.lastAuthorization).toBe("token-1");
  });

  test("a second wave refreshes again after the first settles", async () => {
    let refreshes = 0;
    state.queue.push(jsonScenario({ value: [] }));
    state.queue.push(jsonScenario({ value: [] }));
    const shared = new ConsumptionClient({
      baseUrl: server.baseUrl,
      authToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await shared.listOperations();
    await shared.listOperations();
    expect(refreshes).toBe(2);
    expect(state.lastAuthorization).toBe("token-2");
  });

  test("a failed refresh is not cached and is retried by the next call", async () => {
    let attempts = 0;
    state.queue.push(jsonScenario({ value: [] }));
    const shared = new ConsumptionClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      authToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "token-ok";
      },
    });
    await expect(shared.listOperations()).rejects.toThrow("refresh failed");
    await shared.listOperations();
    expect(attempts).toBe(2);
    expect(state.lastAuthorization).toBe("token-ok");
  });

  test("a CRLF-injected token is rejected before any request", async () => {
    state.queue.push(jsonScenario({ value: [] }));
    const injected = client({ authToken: async () => "abc\r\nX-Injected: 1" });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in auth token");
    expect(state.hits).toBe(0);
  });

  test("an oversized token is rejected", async () => {
    const oversized = client({ authToken: async () => "t".repeat(5000) });
    await expect(oversized.listOperations()).rejects.toThrow("Auth token is too long");
    expect(state.hits).toBe(0);
  });

  test("a custom auth header name is used instead of Authorization", async () => {
    state.queue.push(jsonScenario({ value: [] }));
    await client({ authHeader: "x-ms-authorization-auxiliary", authToken: async () => "tok" }).listOperations();
    expect(state.lastAuthorization).toBe("");
    expect(state.hits).toBe(1);
  });

  test("a retried request resolves a fresh token after the 429", async () => {
    let refreshes = 0;
    state.queue.push(jsonScenario({ error: "throttled" }, 429, { "Retry-After": "0" }));
    state.queue.push(jsonScenario({ value: [] }));
    const shared = new ConsumptionClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      authToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await shared.listOperations();
    expect(state.hits).toBe(2);
    expect(refreshes).toBe(2);
    expect(state.lastAuthorization).toBe("token-2");
  });
});

describe("stateful resource sequences", () => {
  beforeEach(() => {
    state.stateful = true;
  });

  const budgetPath = "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget";
  const budgetBody = {
    properties: {
      amount: 50,
      category: "Cost" as const,
      timeGrain: "Monthly" as const,
      timePeriod: { startDate: "2017-10-01T00:00:00Z" },
    },
  };

  test("PUT then GET returns the stored budget", async () => {
    const api = client();
    await api.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget", body: budgetBody });
    const fetched = await api.getBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
    expect(fetched?.properties?.amount).toBe(50);
    expect(state.hits).toBe(2);
  });

  test("DELETE removes the budget and the next GET is a 404", async () => {
    const api = client();
    await api.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget", body: budgetBody });
    await api.deleteBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
    try {
      await api.getBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
      throw new Error("expected a failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(404);
    }
    expect(state.store.has(budgetPath)).toBe(false);
  });

  test("deleting a missing budget is a 404 that is not retried", async () => {
    await expect(
      client().deleteBudget({ scope: "subscriptions/sub-1", budgetName: "missing" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(state.hits).toBe(1);
  });

  test("listing returns every stored budget under the scope prefix", async () => {
    const api = client();
    await api.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "a", body: budgetBody });
    await api.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "b", body: budgetBody });
    const listed = await api.listBudgets({ scope: "subscriptions/sub-1" });
    expect(listed?.value?.length).toBe(2);
  });

  test("the api-version query parameter is always present", async () => {
    const api = client();
    await api.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget", body: budgetBody });
    await api.getBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
    expect(new URLSearchParams(state.lastSearch).get("api-version")).toBe("2019-04-01-preview");
    expect(state.lastPath).toBe(budgetPath);
  });
});

describe("MCP dispatch under chaos", () => {
  test("a tool handler surfaces a 503 after retries", async () => {
    for (let i = 0; i < 2; i++) state.queue.push(jsonScenario({ error: "unavailable" }, 503));
    const tools = createTools({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const entry = tools.find((tool) => tool.name === "consumption_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;
    await expect(entry.handler({})).rejects.toBeInstanceOf(ApiError);
  });

  test("a tool handler rejects invalid input without hitting the network", async () => {
    const tools = createTools({ baseUrl: server.baseUrl });
    const entry = tools.find((tool) => tool.name === "consumption_budgets_get");
    expect(entry).toBeDefined();
    if (!entry) return;
    await expect(entry.handler({ scope: "sub-1" })).rejects.toThrow("Invalid tool input");
    expect(state.hits).toBe(0);
    expect(findTool("consumption_budgets_get")).toBeDefined();
  });

  test("a tool handler retries a 429 and then returns the payload", async () => {
    state.queue.push(jsonScenario({ error: "throttled" }, 429, { "Retry-After": "0" }));
    state.queue.push(jsonScenario({ value: [{ key: "Department" }] }));
    const tools = createTools({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const entry = tools.find((tool) => tool.name === "consumption_tags_get");
    expect(entry).toBeDefined();
    if (!entry) return;
    const result = await entry.handler({ scope: "subscriptions/sub-1" });
    expect(result).toEqual({ value: [{ key: "Department" }] });
    expect(state.hits).toBe(2);
  });

  test("a tool handler reports a deletion on an empty 204", async () => {
    state.queue.push(emptyScenario(204));
    const tools = createTools({ baseUrl: server.baseUrl });
    const entry = tools.find((tool) => tool.name === "consumption_budgets_delete");
    expect(entry).toBeDefined();
    if (!entry) return;
    const result = await entry.handler({ scope: "subscriptions/sub-1", budgetName: "b" });
    expect(result).toEqual({ deleted: true });
  });
});
