import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { TokenProvider } from "../src/auth";
import { OrchidClient, type ReportConfigDefinition } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./support/chaos-server";

const REPORT_BODY: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: { granularity: "Daily", aggregation: { total: { name: "PreTaxCost", function: "Sum" } } },
};

interface OAuthPayload {
  accessToken: string;
  expiresAt: number;
}

describe("chaos: OAuth refresh race", () => {
  let server: ChaosServer;

  beforeAll(() => {
    server = startChaosServer();
  });

  afterAll(() => {
    server.stop();
  });

  function provider(): TokenProvider {
    return new TokenProvider({
      fetchToken: async () => {
        const response = await fetch(`${server.baseUrl}/oauth/token`);
        const payload = (await response.json()) as OAuthPayload;
        return { accessToken: payload.accessToken, expiresAt: payload.expiresAt };
      },
    });
  }

  test("ten concurrent SDK calls share exactly one token refresh", async () => {
    const tokens = provider();
    const before = server.tokenRequests.length;
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const calls = Array.from({ length: 10 }, (_, index) =>
      tokens
        .getToken()
        .then((token: string) => client.dimensionsListBySubscription({ subscriptionId: `sub-${index}`, apiVersion: token }))
    );
    const results = await Promise.all(calls);
    expect(results.every((entry) => entry !== undefined)).toBe(true);
    expect(server.tokenRequests.length - before).toBe(1);
    expect(tokens.refreshes).toBe(1);
  });

  test("a refresh failure is shared by every concurrent caller and retried later", async () => {
    let attempts = 0;
    const failing = new TokenProvider({
      fetchToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity provider 500");
        }
        return { accessToken: "recovered-token", expiresAt: Date.now() + 600_000 };
      },
    });
    const first = await Promise.all(
      [failing.getToken(), failing.getToken(), failing.getToken()].map((promise) =>
        promise.catch((error: unknown) => (error instanceof Error ? error.message : "unknown"))
      )
    );
    expect(first).toEqual(["identity provider 500", "identity provider 500", "identity provider 500"]);
    expect(attempts).toBe(1);
    expect(await failing.getToken()).toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("the refreshed token reaches the wire as a bearer header", async () => {
    const tokens = provider();
    const token = await tokens.getToken();
    const before = server.requests.length;
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: token, maxRetries: 0 });
    await client.operationsList();
    expect(server.requests[before]?.authorization).toBe(`Bearer ${token}`);
  });

  test("invalidate after a 401 triggers exactly one new refresh", async () => {
    const tokens = provider();
    await tokens.getToken();
    tokens.invalidate();
    const refreshed = await Promise.all([tokens.getToken(), tokens.getToken(), tokens.getToken()]);
    expect(tokens.refreshes).toBe(2);
    expect(new Set(refreshed).size).toBe(1);
  });

  test("MCP tools reuse one client token across concurrent tool calls", async () => {
    const tokens = provider();
    const token = await tokens.getToken();
    const client = new OrchidClient({ baseUrl: server.baseUrl, accessToken: token, maxRetries: 0 });
    const mcp = createMcpServer(client);
    const results = await Promise.all([
      mcp.callTool("operations_list", {}),
      mcp.callTool("dimensions_list_by_subscription", { subscriptionId: "sub-1" }),
      mcp.callTool("query_usage_by_subscription", { subscriptionId: "sub-2", body: REPORT_BODY }),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(tokens.refreshes).toBe(1);
  });
});
