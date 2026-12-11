import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions, type JsonObject } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

type Recorded = { path: string; method: string; authorization: string | null };

const recorded: Recorded[] = [];
const counters = new Map<string, number>();

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const VMS = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines";
const AVSET = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/availabilitySets/as-1";
const FAILING_AVSET = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Compute/availabilitySets/as-503";

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        path: url.pathname,
        method: request.method,
        authorization: request.headers.get("authorization"),
      });
      const scenario = url.pathname.replace("/scenario/", "");
      if (scenario === "flaky-once") {
        const hit = bump(scenario);
        return hit === 1 ? json({ message: "busy" }, 503) : json({ ok: true, hit });
      }
      if (scenario === "unavailable") {
        return json({ message: "unavailable" }, 503);
      }
      if (url.pathname === VMS) {
        return json({ value: [{ name: "vm-1" }] });
      }
      if (url.pathname === FAILING_AVSET) {
        return json({ message: "unavailable" }, 503);
      }
      if (url.pathname === AVSET) {
        return new Response(null, { status: 204 });
      }
      return json({ ok: true, path: url.pathname });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(async () => {
  await server.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  counters.clear();
});

function makeClient(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    subscriptionId: "sub-1",
    maxRetries: 0,
    baseDelayMs: 1,
    ...overrides,
  });
}

function scenario<T = JsonObject>(client: OrchidClient, name: string): Promise<T> {
  return client.send<T>("GET", "/scenario/{name}", { pathParams: { name } });
}

describe("chaos: concurrent single-flight OAuth refresh", () => {
  test("six concurrent requests share exactly one refresh", async () => {
    let refreshes = 0;
    const client = makeClient({
      token: async () => {
        refreshes += 1;
        await delay(15);
        return `fresh-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 6 }, () => scenario(client, "ok")));
    expect(refreshes).toBe(1);
    expect(recorded).toHaveLength(6);
    expect(recorded.every((entry) => entry.authorization === "Bearer fresh-1")).toBe(true);
  });

  test("a refresh after the in-flight one settles runs again", async () => {
    let refreshes = 0;
    const client = makeClient({
      token: async () => {
        refreshes += 1;
        await delay(5);
        return `fresh-${refreshes}`;
      },
    });
    await scenario(client, "ok");
    await scenario(client, "ok");
    expect(refreshes).toBe(2);
    expect(recorded.map((entry) => entry.authorization)).toEqual(["Bearer fresh-1", "Bearer fresh-2"]);
  });

  test("a failing refresh rejects every waiter and clears the in-flight slot", async () => {
    let refreshes = 0;
    const client = makeClient({
      token: async () => {
        refreshes += 1;
        await delay(5);
        if (refreshes === 1) {
          throw new Error("refresh exploded");
        }
        return "fresh-2";
      },
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        scenario(client, "ok").then(
          () => "resolved",
          (error: unknown) => (error instanceof Error ? error.message : "unknown")
        )
      )
    );
    expect(results).toEqual(["refresh exploded", "refresh exploded", "refresh exploded", "refresh exploded"]);
    expect(refreshes).toBe(1);
    await expect(scenario(client, "ok")).resolves.toEqual({ ok: true, path: "/scenario/ok" });
    expect(refreshes).toBe(2);
  });

  test("an empty token from the provider is treated as anonymous", async () => {
    const client = makeClient({ token: async () => "" });
    await scenario(client, "ok");
    expect(recorded[0]?.authorization).toBeNull();
  });

  test("a provider token is never cached across sequential requests", async () => {
    let calls = 0;
    const client = makeClient({
      token: () => {
        calls += 1;
        return "static-token";
      },
    });
    await scenario(client, "ok");
    await scenario(client, "ok");
    expect(calls).toBe(2);
    expect(recorded.every((entry) => entry.authorization === "Bearer static-token")).toBe(true);
  });

  test("refresh races stay single-flight across retries of the same request", async () => {
    let refreshes = 0;
    const client = makeClient({
      maxRetries: 1,
      token: async () => {
        refreshes += 1;
        await delay(5);
        return `fresh-${refreshes}`;
      },
    });
    const result = await scenario<{ ok: boolean; hit: number }>(client, "flaky-once");
    expect(result).toEqual({ ok: true, hit: 2 });
    expect(refreshes).toBe(1);
    expect(recorded).toHaveLength(2);
    expect(recorded.every((entry) => entry.authorization === "Bearer fresh-1")).toBe(true);
  });
});

describe("chaos: MCP dispatch under hostile transport", () => {
  test("a 503 outage becomes a tool error result with the status prefix", async () => {
    const outages = createMcpServer(makeClient({ maxRetries: 0 }));
    const failing = await outages.callTool("availability_sets_get", {
      resourceGroupName: "rg",
      availabilitySetName: "as-503",
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("an empty 204 response serialises as null text", async () => {
    const empty = createMcpServer(makeClient());
    const result = await empty.callTool("availability_sets_get", {
      resourceGroupName: "rg",
      availabilitySetName: "as-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("invalid tool input never reaches the network", async () => {
    const invalid = createMcpServer(makeClient());
    const result = await invalid.callTool("virtual_machines_get", { resourceGroupName: "rg" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    expect(recorded).toHaveLength(0);
  });

  test("the tool catalogue is complete and bound to the client", () => {
    const tools = createMcpTools(makeClient());
    expect(tools.length).toBeGreaterThan(0);
    expect(tools.every((tool) => typeof tool.handler === "function")).toBe(true);
  });
});
