import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, VirtualWanClient } from "../src/client";
import { ChaosServer, jsonResponse } from "./helpers";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const HUB = { id: "hub1", location: "West US", name: "hub1" };

const server = new ChaosServer();

beforeAll(() => {
  server.start();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function unauthorized(): { status: number; body: string; headers: Record<string, string> } {
  return {
    status: 401,
    body: JSON.stringify({ message: "token expired" }),
    headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" },
  };
}

/** Reject any request whose bearer token is not the currently valid one. */
function gateOnToken(valid: () => string): void {
  server.setInterceptor((request) => {
    const header = request.headers["authorization"] ?? "";
    if (header !== `Bearer ${valid()}`) {
      return unauthorized();
    }
    return jsonResponse(HUB);
  });
}

describe("chaos: OAuth single-flight refresh", () => {
  test("concurrent 401s collapse into exactly one refresh", async () => {
    let valid = "expired";
    let refreshes = 0;
    gateOnToken(() => valid);
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async (current) => {
        refreshes += 1;
        expect(current).toBe("stale");
        await new Promise((resolve) => setTimeout(resolve, 10));
        valid = "fresh";
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.virtualHubsGet(SUB, RG, "hub1"),
      client.virtualHubsGet(SUB, RG, "hub1"),
      client.virtualHubsGet(SUB, RG, "hub1"),
    ]);
    expect(results).toEqual([HUB, HUB, HUB]);
    expect(refreshes).toBe(1);
    const lastAuth = server.requests[server.requests.length - 1]?.headers["authorization"];
    expect(lastAuth).toBe("Bearer fresh");
  });

  test("a second 401 burst after the first refresh triggers a second refresh", async () => {
    let valid = "expired";
    let refreshes = 0;
    gateOnToken(() => valid);
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "t0",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        valid = `t${refreshes}`;
        return valid;
      },
    });
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(refreshes).toBe(1);
    valid = "expired";
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh promise is not cached: the next call refreshes again", async () => {
    let attempts = 0;
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => new Response(JSON.stringify({ message: "expired" }), { status: 401 }),
      refreshToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint down");
        }
        return "fresh";
      },
    });
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).rejects.toBeInstanceOf(ApiError);
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).rejects.toBeInstanceOf(ApiError);
    expect(attempts).toBe(2);
  });

  test("401 without a refresh hook surfaces the error immediately", async () => {
    server.setFallback(unauthorized());
    const error = await new VirtualWanClient({ baseUrl: server.baseUrl, maxRetries: 3 })
      .virtualHubsGet(SUB, RG, "hub1")
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      expect(error.message).toContain("401");
    }
    expect(server.requests).toHaveLength(1);
  });

  test("a rotated token is applied to requests started after the refresh settles", async () => {
    let valid = "expired";
    gateOnToken(() => valid);
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        valid = "fresh";
        return "fresh";
      },
    });
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    const before = server.requests.length;
    await expect(client.virtualHubsGet(SUB, RG, "hub1")).resolves.toEqual(HUB);
    expect(server.requests.length - before).toBe(1);
    expect(server.requests[server.requests.length - 1]?.headers["authorization"]).toBe("Bearer fresh");
  });

  test("refresh runs at most once per attempt budget even when 401 keeps repeating", async () => {
    let refreshes = 0;
    server.setFallback(unauthorized());
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        return `fresh-${refreshes}`;
      },
    });
    await client.virtualHubsGet(SUB, RG, "hub1").catch(() => undefined);
    expect(refreshes).toBe(2);
    expect(server.requests.length).toBeLessThanOrEqual(3);
  });

  test("the stale token is never sent after a successful refresh", async () => {
    let valid = "expired";
    gateOnToken(() => valid);
    const client = new VirtualWanClient({
      baseUrl: server.baseUrl,
      token: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        valid = "fresh";
        return "fresh";
      },
    });
    await client.virtualHubsGet(SUB, RG, "hub1");
    const sent = server.requests.map((request) => request.headers["authorization"]);
    expect(sent[0]).toBe("Bearer stale");
    expect(sent.filter((value) => value === "Bearer stale")).toHaveLength(1);
    expect(sent[sent.length - 1]).toBe("Bearer fresh");
  });
});
