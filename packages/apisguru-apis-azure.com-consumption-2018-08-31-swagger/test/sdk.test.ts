import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ConsumptionClient, SDK_ENDPOINTS, createClient, expandPath } from "../src/client.js";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp.js";
import { ENDPOINTS } from "../src/table.js";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
}

const recorded: Recorded[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.search, body });

      if (url.pathname.includes("/charges/denied")) {
        return new Response(JSON.stringify({ error: { code: "AuthorizationFailed", message: "denied by policy" } }), {
          status: 403,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/operations")) {
        return new Response(JSON.stringify({ value: [{ name: "Microsoft.Consumption/usageDetails/read" }] }), {
          headers: { "content-type": "application/json" },
        });
      }
      if (request.method === "PUT") {
        return new Response(body, { status: 201, headers: { "content-type": "application/json" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return new Response(JSON.stringify({ value: [], echoPath: url.pathname }), {
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("ConsumptionClient", () => {
  test("lists 100% of the spec operations in SDK_ENDPOINTS", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const row of ENDPOINTS) {
      expect(keys.has(`${row[0]} ${row[1]}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.length).toBe(44);
  });

  test("expands path templates and rejects missing parameters", () => {
    expect(expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets", { subscriptionId: "sub 1" })).toBe(
      "/subscriptions/sub%201/providers/Microsoft.Consumption/budgets"
    );
    expect(() => expandPath("/subscriptions/{subscriptionId}", {})).toThrow();
  });

  test("GET sends api-version and query parameters", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.call("UsageDetails_List", {
      pathParams: { subscriptionId: "sub-1" },
      query: { "$top": 5, "$filter": "usageStart ge '2018-01-01'", skipped: undefined },
    });
    expect(result).toEqual({ value: [], echoPath: "/subscriptions/sub-1/providers/Microsoft.Consumption/usageDetails" });
    const hit = recorded[0];
    expect(hit).toBeDefined();
    expect(hit?.method).toBe("GET");
    expect(hit?.query).toContain("api-version=2018-08-31");
    expect(hit?.query).toContain("%24top=5");
    expect(hit?.query).not.toContain("skipped");
  });

  test("PUT serializes the request body as JSON", async () => {
    recorded.length = 0;
    const client = new ConsumptionClient({ baseUrl });
    const budget = { properties: { amount: 100.65, category: "Cost" } };
    const result = await client.call("Budgets_CreateOrUpdate", {
      pathParams: { subscriptionId: "sub-1", budgetName: "TestBudget" },
      body: budget,
    });
    expect(result).toEqual(budget);
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.body).toBe(JSON.stringify(budget));
  });

  test("DELETE returns an empty payload", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl, apiVersion: null });
    const result = await client.call("Budgets_Delete", {
      pathParams: { subscriptionId: "sub-1", budgetName: "TestBudget" },
    });
    expect(result).toBeNull();
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.query).toBe("");
  });

  test("non-2xx responses reject with ApiError carrying the service code", async () => {
    const client = createClient({ baseUrl });
    const failing = new ConsumptionClient({ baseUrl });
    await expect(
      failing.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/charges/denied", {
        pathParams: { billingAccountId: "1234" },
      })
    ).rejects.toBeInstanceOf(ApiError);
    try {
      await failing.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/charges/denied", {
        pathParams: { billingAccountId: "1234" },
      });
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(403);
        expect(error.code).toBe("AuthorizationFailed");
        expect(error.message).toBe("denied by policy");
      }
    }
    expect(client.operations().length).toBe(SDK_ENDPOINTS.length);
  });

  test("unknown operationId is rejected", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("Nope_Missing")).rejects.toThrow();
  });
});

describe("MCP tools", () => {
  test("every tool has a Zod schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("schemas require the path parameters of the endpoint", () => {
    const tool = findTool("Marketplaces_ListByBillingPeriod");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", billingPeriodName: "201801" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", billingPeriodName: "201801", extra: 1 }).success).toBe(false);
  });

  test("handler executes the SDK request", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    const result = await callTool("Operations_List", { query: { "$top": 1 } }, client);
    expect(result).toEqual({ value: [{ name: "Microsoft.Consumption/usageDetails/read" }] });
    expect(recorded[0]?.path).toBe("/providers/Microsoft.Consumption/operations");
    expect(recorded[0]?.query).toContain("api-version=2018-08-31");
  });

  test("handler rejects invalid input and unknown tool names", async () => {
    const tool = findTool("Budgets_Get");
    await expect(tool?.handler({ subscriptionId: "sub-1" })).rejects.toThrow();
    await expect(callTool("No_Such_Tool", {})).rejects.toThrow();
  });
});
