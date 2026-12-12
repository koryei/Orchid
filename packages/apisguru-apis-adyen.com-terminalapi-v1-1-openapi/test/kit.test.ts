import { describe, expect, test } from "bun:test";
import {
  ROUTES,
  SDK_ENDPOINTS,
  TerminalApiClient,
  createClient,
  installRoutes,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, findTool, listTools } from "../src/mcp";

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

function okFetch(): { fetch: typeof globalThis.fetch; urls: string[] } {
  const urls: string[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    urls.push(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
    return new Response(JSON.stringify({ Response: { Result: "Success" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, urls };
}

describe("endpoint table", () => {
  test("the route table and the endpoint manifest stay in sync", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ROUTES.length);
    expect(ROUTES).toHaveLength(18);
    const operationIds = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operationIds.size).toBe(ROUTES.length);
    for (const route of ROUTES) {
      const match = SDK_ENDPOINTS.find((endpoint) => endpoint.path === `/${route.toLowerCase()}`);
      expect(match).toBeDefined();
      expect(match?.method).toBe("POST");
    }
  });

  test("every route is installed as a callable method on a new client", () => {
    const client = createClient() as unknown as Record<string, unknown>;
    for (const route of ROUTES) {
      expect(typeof client[route]).toBe("function");
    }
  });

  test("installRoutes can install a subset onto an existing client", async () => {
    const { fetch, urls } = okFetch();
    const client = new TerminalApiClient({ fetch, maxRetries: 0 });
    const slots = client as unknown as Record<string, (body: JsonObject) => Promise<unknown>>;
    delete slots.payment;
    installRoutes(client, ["payment"]);
    await client.payment({
      SaleData: { SaleTransactionID: saleTransactionID },
      PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
    });
    expect(urls).toEqual(["https://terminal-api-test.adyen.com/sync/payment"]);
  });
});

describe("MCP tool table", () => {
  test("every tool path is the lower-cased tool name", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(`/${tool.name.toLowerCase()}`);
    }
  });

  test("listTools mirrors MCP_TOOLS order and names", () => {
    expect(listTools().map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("optional-only tools accept an empty object", () => {
    for (const name of ["admin", "logout", "getTotals", "transactionStatus"]) {
      const tool = findTool(name);
      expect(tool).toBeDefined();
      expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("schemas reject wrong primitive types", () => {
    expect(findTool("logout")?.inputSchema.safeParse({ MaintenanceAllowed: "yes" }).success).toBe(
      false
    );
    expect(findTool("payment")?.inputSchema.safeParse({ SaleData: 1 }).success).toBe(false);
  });
});
