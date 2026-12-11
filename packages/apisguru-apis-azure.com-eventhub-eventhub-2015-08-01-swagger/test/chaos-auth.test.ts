import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions } from "../src/client";
import { createMcpTools } from "../src/mcp";

const NS_ARGS = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns" };

let server: ReturnType<typeof Bun.serve> | undefined;
let seen: (string | null)[] = [];
let status = 200;

function base(): string {
  if (server === undefined) {
    throw new Error("mock server not started");
  }
  return server.url.origin;
}

function client(options: ClientOptions): OrchidClient {
  return new OrchidClient({ baseUrl: base(), maxRetries: 0, baseDelayMs: 1, ...options });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response {
      seen.push(request.headers.get("Authorization"));
      return new Response(JSON.stringify({ name: "ns" }), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
});

afterAll(() => {
  server?.stop(true);
});

describe("chaos: OAuth refresh race", () => {
  test("six concurrent calls share exactly one in-flight refresh", async () => {
    seen = [];
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(10);
        return `rotated-${refreshes}`;
      },
    });
    await Promise.all([
      shared.namespacesGet(NS_ARGS),
      shared.namespacesGet(NS_ARGS),
      shared.namespacesGet(NS_ARGS),
      shared.namespacesGet(NS_ARGS),
      shared.namespacesGet(NS_ARGS),
      shared.namespacesGet(NS_ARGS),
    ]);
    expect(refreshes).toBe(1);
    expect(seen).toHaveLength(6);
    expect(seen.every((value) => value === "Bearer rotated-1")).toBe(true);
  });

  test("a later call after the flight settles refreshes again", async () => {
    seen = [];
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await shared.namespacesGet(NS_ARGS);
    await shared.namespacesGet(NS_ARGS);
    expect(refreshes).toBe(2);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("a failing refresh rejects every waiter and does not poison the client", async () => {
    seen = [];
    let attempts = 0;
    const shared = client({
      tokenProvider: async () => {
        attempts += 1;
        await delay(5);
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    const results = await Promise.all([
      shared.namespacesGet(NS_ARGS).catch((err: unknown) => err),
      shared.namespacesGet(NS_ARGS).catch((err: unknown) => err),
      shared.namespacesGet(NS_ARGS).catch((err: unknown) => err),
    ]);
    expect(attempts).toBe(1);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    await shared.namespacesGet(NS_ARGS);
    expect(attempts).toBe(2);
    expect(seen[seen.length - 1]).toBe("Bearer recovered");
  });

  test("MCP tool handlers share the same single-flight refresh", async () => {
    seen = [];
    let refreshes = 0;
    const shared = client({
      tokenProvider: async () => {
        refreshes += 1;
        await delay(8);
        return `mcp-${refreshes}`;
      },
    });
    const tools = createMcpTools(shared);
    const namespacesGet = tools.find((tool) => tool.name === "namespaces_get");
    if (!namespacesGet) {
      throw new Error("namespaces_get tool missing");
    }
    const results = await Promise.all([
      namespacesGet.handler(NS_ARGS),
      namespacesGet.handler(NS_ARGS),
      namespacesGet.handler(NS_ARGS),
    ]);
    expect(refreshes).toBe(1);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(seen.every((value) => value === "Bearer mcp-1")).toBe(true);
  });

  test("a rotated token is used after the first flight completes", async () => {
    seen = [];
    let current = "first";
    const shared = client({
      tokenProvider: async () => {
        await delay(2);
        return current;
      },
    });
    await shared.namespacesGet(NS_ARGS);
    current = "second";
    await shared.namespacesGet(NS_ARGS);
    expect(seen).toEqual(["Bearer first", "Bearer second"]);
  });

  test("refresh waits are independent from an explicit access token", async () => {
    seen = [];
    let refreshes = 0;
    const staticClient = client({ accessToken: "static-token" });
    const dynamicClient = client({
      tokenProvider: async () => {
        refreshes += 1;
        return "dynamic-token";
      },
    });
    await Promise.all([staticClient.namespacesGet(NS_ARGS), dynamicClient.namespacesGet(NS_ARGS)]);
    expect(refreshes).toBe(1);
    expect(seen.sort()).toEqual(["Bearer dynamic-token", "Bearer static-token"]);
  });

  test("a retried request after a transient failure reuses one refresh per attempt", async () => {
    seen = [];
    status = 503;
    let refreshes = 0;
    const shared = client({
      maxRetries: 1,
      tokenProvider: async () => {
        refreshes += 1;
        return `attempt-${refreshes}`;
      },
    });
    const error = await shared.namespacesGet(NS_ARGS).catch((err: unknown) => err);
    status = 200;
    expect(error instanceof Error).toBe(true);
    expect(refreshes).toBe(2);
    expect(seen).toEqual(["Bearer attempt-1", "Bearer attempt-2"]);
  });

  test("concurrent refreshes never leak one caller token into another client", async () => {
    seen = [];
    const first = client({
      tokenProvider: async () => {
        await delay(4);
        return "client-a";
      },
    });
    const second = client({
      tokenProvider: async () => {
        await delay(1);
        return "client-b";
      },
    });
    await Promise.all([first.namespacesGet(NS_ARGS), second.namespacesGet(NS_ARGS)]);
    expect(seen).toContain("Bearer client-a");
    expect(seen).toContain("Bearer client-b");
  });
});
