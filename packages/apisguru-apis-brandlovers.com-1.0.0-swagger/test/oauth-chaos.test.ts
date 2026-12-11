import { describe, expect, test } from "bun:test";
import { ApiError, BrandLoversClient, type ClientOptions, type FetchLike } from "../src/client";
import { createTokenLoader } from "../src/security";
import { createMcpServer } from "../src/mcp";

interface Call {
  authorization: string | null;
  url: string;
}

interface Reply {
  status?: number;
  body?: string;
}

function scripted(replies: Reply[]): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const queue = [...replies];
  const fallback: Reply = { status: 200, body: "{}" };
  const fetch: FetchLike = async (input, init) => {
    calls.push({
      authorization: new Headers(init?.headers).get("authorization"),
      url: String(input),
    });
    const reply = queue.shift() ?? fallback;
    return new Response(reply.body ?? null, { status: reply.status ?? 200 });
  };
  return { fetch, calls };
}

function makeClient(fetch: FetchLike, options: Partial<ClientOptions> = {}): BrandLoversClient {
  return new BrandLoversClient({ fetch, baseDelayMs: 1, ...options });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.catch((error: unknown) => error);
}

describe("chaos: OAuth single-flight refresh", () => {
  test("shares one refresh between concurrent SDK requests", async () => {
    let refreshes = 0;
    const { fetch, calls } = scripted([]);
    const client = makeClient(fetch, {
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `oauth-${refreshes}`;
      },
    });
    await Promise.all([
      client.op("listOrders").call(),
      client.op("listTickets").call(),
      client.op("getProduct").call({ skuSellerId: "SKU-1" }),
      client.op("listProducts").call(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    expect(new Set(calls.map((call) => call.authorization))).toEqual(new Set(["oauth-1"]));
  });

  test("refreshes once after a 401 and retries with the new token", async () => {
    let refreshes = 0;
    const { fetch, calls } = scripted([{ status: 401, body: JSON.stringify({ message: "expired" }) }, {}]);
    const client = makeClient(fetch, {
      tokenProvider: async () => {
        refreshes += 1;
        return `oauth-${refreshes}`;
      },
    });
    await client.op("listOrders").call();
    expect(refreshes).toBe(2);
    expect(calls.map((call) => call.authorization)).toEqual(["oauth-1", "oauth-2"]);
  });

  test("does not refresh more than once for repeated 401 responses", async () => {
    let refreshes = 0;
    const { fetch, calls } = scripted([{ status: 401 }, { status: 401 }, { status: 401 }]);
    const client = makeClient(fetch, {
      tokenProvider: async () => {
        refreshes += 1;
        return `oauth-${refreshes}`;
      },
    });
    const error = await capture(client.op("listOrders").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("an explicit per-call authorization bypasses the token provider", async () => {
    let refreshes = 0;
    const { fetch, calls } = scripted([]);
    const client = makeClient(fetch, {
      tokenProvider: async () => {
        refreshes += 1;
        return "oauth";
      },
    });
    await client.op("listOrders").call({}, { authorization: "explicit-token" });
    expect(refreshes).toBe(0);
    expect(calls[0]?.authorization).toBe("explicit-token");
  });

  test("a static authorization wins over the token provider", async () => {
    let refreshes = 0;
    const { fetch, calls } = scripted([]);
    const client = makeClient(fetch, {
      authorization: "static-token",
      tokenProvider: async () => {
        refreshes += 1;
        return "oauth";
      },
    });
    await client.op("listOrders").call();
    expect(refreshes).toBe(0);
    expect(calls[0]?.authorization).toBe("static-token");
  });

  test("a failed refresh surfaces the provider error and can be retried", async () => {
    let attempts = 0;
    const { fetch } = scripted([]);
    const client = makeClient(fetch, {
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "oauth-ok";
      },
    });
    await expect(client.op("listOrders").call()).rejects.toThrow("refresh failed");
    await client.op("listOrders").call();
    expect(attempts).toBe(2);
  });

  test("the token loader stays single-flight under a reject", async () => {
    let runs = 0;
    const loader = createTokenLoader(async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      throw new Error("boom");
    });
    const results = await Promise.allSettled([loader.load(), loader.load(), loader.load()]);
    expect(runs).toBe(1);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(loader.busy()).toBe(false);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = scripted([{ status: 200, body: '{"orders": [}' }]);
    const error = await capture(makeClient(fetch).op("listOrders").call());
    expect((error as Error).message).toBe("Malformed JSON response");
  });

  test("rejects a truncated JSON body", async () => {
    const { fetch } = scripted([{ status: 200, body: '{"orders": [{"orderId": "ORD-1"' }]);
    await expect(makeClient(fetch).op("listOrders").call()).rejects.toThrow("Malformed JSON response");
  });

  test("accepts an empty 204 response as undefined", async () => {
    const { fetch } = scripted([{ status: 204 }]);
    await expect(
      makeClient(fetch).op("updateTicketStatus").call({ ticketId: "T-1" }, { status: "CLOSED" })
    ).resolves.toBeUndefined();
  });

  test("accepts an empty 200 body from a write operation", async () => {
    const { fetch } = scripted([{ status: 200, body: "" }]);
    await expect(makeClient(fetch).op("bulkUpdateProductStocks").call([])).resolves.toBeUndefined();
  });

  test("parses a JSON null body", async () => {
    const { fetch } = scripted([{ status: 200, body: "null" }]);
    await expect(makeClient(fetch).op("listOrders").call()).resolves.toBeNull();
  });

  test("keeps the raw text of a malformed error body", async () => {
    const { fetch } = scripted([{ status: 500, body: "<html>oops</html>" }]);
    const error = await capture(makeClient(fetch, { maxRetries: 0 }).op("listOrders").call());
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).body).toBe("<html>oops</html>");
  });
});

describe("chaos: MCP server under failure", () => {
  test("reports a 429 exhaustion as an MCP tool error", async () => {
    const { fetch } = scripted([{ status: 429, body: JSON.stringify({ message: "slow down" }) }]);
    const server = createMcpServer(makeClient(fetch, { maxRetries: 0 }));
    const result = await server.callTool("list_orders", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("reports malformed JSON as an MCP tool error", async () => {
    const { fetch } = scripted([{ status: 200, body: "not json" }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("list_products", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.endsWith("Malformed JSON response")).toBe(true);
  });

  test("returns OK text for an empty 204 response", async () => {
    const { fetch } = scripted([{ status: 204 }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("update_ticket_status", { ticketId: "T-1", body: { status: "CLOSED" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("rejects a path parameter that is not a string", async () => {
    const { fetch } = scripted([]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("get_order", { orderId: 42 });
    expect(result.isError).toBe(true);
  });
});
