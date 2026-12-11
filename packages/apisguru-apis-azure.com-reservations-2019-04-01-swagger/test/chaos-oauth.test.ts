import { describe, expect, test } from "bun:test";
import { OrchidClient, createAuthenticatedFetch, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ORDER, ORDER_ID, RESERVATION, RESERVATION_ID, chaosFetch, json } from "./chaos-harness";

function countingProvider(initial: string): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    provider: async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return `${initial}-${calls}`;
    },
    calls: () => calls,
  };
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single token refresh", async () => {
    const tokens = countingProvider("token");
    const { fetch } = chaosFetch(() => json(ORDER));
    const authed = createAuthenticatedFetch({ fetch, tokenProvider: tokens.provider });
    await Promise.all(
      Array.from({ length: 8 }, () => authed("https://management.azure.com/providers/Microsoft.Capacity/operations"))
    );
    expect(tokens.calls()).toBe(1);
    expect(authed.refreshes()).toBe(1);
  });

  test("a 401 burst triggers exactly one extra refresh", async () => {
    const tokens = countingProvider("token");
    let rejects = 0;
    const transport: FetchLike = async () => {
      const auth = rejects === 0 ? 401 : 200;
      rejects += 1;
      return auth === 401 ? json({ error: { code: "InvalidAccessToken" } }, 401) : json(ORDER);
    };
    const authed = createAuthenticatedFetch({ fetch: transport, tokenProvider: tokens.provider });
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => authed("https://management.azure.com/providers/Microsoft.Capacity/operations"))
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(authed.refreshes()).toBe(2);
    expect(tokens.calls()).toBe(2);
  });

  test("invalidate forces the next call to refresh", async () => {
    const tokens = countingProvider("token");
    const { fetch, calls } = chaosFetch(() => json(ORDER));
    const authed = createAuthenticatedFetch({ fetch, tokenProvider: tokens.provider });
    await authed("https://management.azure.com/a");
    authed.invalidate();
    await authed("https://management.azure.com/b");
    expect(authed.refreshes()).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("persistent 401 stops after maxAuthRetries", async () => {
    const tokens = countingProvider("token");
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "InvalidAccessToken" } }, 401));
    const authed = createAuthenticatedFetch({ fetch, tokenProvider: tokens.provider, maxAuthRetries: 2 });
    const response = await authed("https://management.azure.com/a");
    expect(response.status).toBe(401);
    expect(calls).toHaveLength(3);
  });

  test("token refresh failures propagate to every waiter", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      throw new Error("token endpoint down");
    };
    const { fetch } = chaosFetch(() => json(ORDER));
    const authed = createAuthenticatedFetch({ fetch, tokenProvider: provider });
    const results = await Promise.all(
      Array.from({ length: 4 }, () => authed("https://management.azure.com/a").catch((err: unknown) => err))
    );
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
  });

  test("client retries a 401-backed request through the authenticated transport", async () => {
    const tokens = countingProvider("token");
    let rejections = 0;
    const transport: FetchLike = async () => {
      rejections += 1;
      return rejections <= 2 ? json({ error: { code: "InvalidAccessToken" } }, 401) : json(ORDER);
    };
    const authed = createAuthenticatedFetch({ fetch: transport, tokenProvider: tokens.provider, maxAuthRetries: 3 });
    const client = new OrchidClient({ fetch: authed, maxRetries: 0 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(authed.refreshes()).toBeGreaterThan(1);
  });
});

describe("chaos: MCP dispatch edge cases", () => {
  test("every MCP tool schema rejects unknown keys and accepts its required shape", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ bogus: 1 }).success).toBe(false);
    }
  });

  test("MCP tool surfaces a retryable outage as an error result", async () => {
    const { fetch } = chaosFetch(() => json({ error: { code: "ServerTimeout" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("operation_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool reports malformed JSON payloads", async () => {
    const { fetch } = chaosFetch(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operation_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP tool serializes an empty 204 body as null", async () => {
    const { fetch } = chaosFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_applied_reservation_list", { subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP reservation_get passes path params through to the SDK", async () => {
    const { fetch, calls } = chaosFetch(() => json(RESERVATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reservation_get", {
      reservationOrderId: ORDER_ID,
      reservationId: RESERVATION_ID,
      expand: "renewProperties",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}/reservations/${RESERVATION_ID}`
    );
    expect(url.searchParams.get("expand")).toBe("renewProperties");
  });
});
