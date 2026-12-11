import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { AzureApiError, AzureNetworkClient, parseRetryAfter } from "../src/client";
import type { AzureNetworkClientOptions } from "../src/client";
import { callMcpTool } from "../src/mcp";

interface Hit {
  method: string;
  path: string;
  authorization: string | null;
  body: string;
}

type Handler = (hit: Hit, index: number) => Response | Promise<Response>;

interface Server {
  baseUrl: string;
  hits: Hit[];
  script: Handler[];
  fallback: Handler;
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const okVnet = (): Response => json(200, { name: "vnet1", location: "westus" });

const servers: Array<{ stop: (force?: boolean) => void }> = [];

async function startServer(): Promise<Server> {
  const state: Server = { baseUrl: "", hits: [], script: [], fallback: () => okVnet() };
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const hit: Hit = {
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("Authorization"),
        body: await request.text(),
      };
      state.hits.push(hit);
      const index = state.hits.length - 1;
      const handler = state.script[index] ?? state.fallback;
      return handler(hit, index);
    },
  });
  state.baseUrl = `http://127.0.0.1:${server.port}`;
  servers.push(server);
  return state;
}

afterAll(() => {
  for (const server of servers.splice(0)) {
    server.stop(true);
  }
});

let shared: Server;

beforeAll(async () => {
  shared = await startServer();
});

function reset(fallback: Handler = () => okVnet(), script: Handler[] = []): Server {
  shared.hits.length = 0;
  shared.script = script;
  shared.fallback = fallback;
  return shared;
}

const delays: number[] = [];

function makeClient(server: Server, options: Partial<AzureNetworkClientOptions> = {}): AzureNetworkClient {
  return new AzureNetworkClient({
    baseUrl: server.baseUrl,
    subscriptionId: "sub-1",
    token: "chaos-token",
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2000,
    pollDelayMs: 0,
    sleep: async (ms: number) => {
      delays.push(ms);
    },
    ...options,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying", async () => {
    delays.length = 0;
    let calls = 0;
    const server = reset(() => {
      calls += 1;
      return calls === 1
        ? json(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "2" })
        : okVnet();
    });
    const client = makeClient(server);
    const vnet = await client.getVirtualNetwork("rg1", "vnet1");
    expect(vnet.name).toBe("vnet1");
    expect(server.hits).toHaveLength(2);
    expect(delays).toEqual([2000]);
  });

  test("caps an absurd Retry-After and keeps retrying", async () => {
    delays.length = 0;
    let calls = 0;
    const server = reset(() => {
      calls += 1;
      return calls === 1
        ? json(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "86400" })
        : okVnet();
    });
    const client = makeClient(server, { maxRetries: 1 });
    await client.getVirtualNetwork("rg1", "vnet1");
    expect(delays).toEqual([10_000]);
  });

  test("exposes the 429 status, error code and retryAfterMs after exhausting retries", async () => {
    const server = reset(() => json(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "1" }));
    const client = makeClient(server, { maxRetries: 2 });
    const caught = await client.listSubnets("rg1", "vnet1").catch((err: unknown) => err);
    expect(caught instanceof AzureApiError).toBe(true);
    const err = caught as AzureApiError;
    expect(err.status).toBe(429);
    expect(err.code).toBe("TooManyRequests");
    expect(err.retryAfterMs).toBe(1000);
    expect(server.hits).toHaveLength(3);
  });

  test("parses delta-seconds, HTTP-dates and rejects junk", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("3", now)).toBe(3000);
    expect(parseRetryAfter("0", now)).toBeUndefined();
    expect(parseRetryAfter("-5", now)).toBeUndefined();
    expect(parseRetryAfter("not-a-number", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:05 GMT", now)).toBe(5000);
    expect(parseRetryAfter("Tue, 01 Jan 2019 00:00:00 GMT", now)).toBeUndefined();
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      let calls = 0;
      const server = reset(() => {
        calls += 1;
        return calls <= 2 ? json(status, { error: { code: "Transient" } }) : okVnet();
      });
      const client = makeClient(server, { maxRetries: 2 });
      const vnet = await client.getVirtualNetwork("rg1", "vnet1");
      expect(vnet.name).toBe("vnet1");
      expect(server.hits).toHaveLength(3);
    });
  }

  test("uses exponential backoff when no Retry-After is present", async () => {
    delays.length = 0;
    let calls = 0;
    const server = reset(() => {
      calls += 1;
      return calls <= 2 ? json(503, { error: { code: "Unavailable" } }) : okVnet();
    });
    const client = makeClient(server, { maxRetries: 2, baseDelayMs: 5 });
    await client.getVirtualNetwork("rg1", "vnet1");
    expect(delays).toEqual([5, 10]);
  });

  test("does not retry a 404", async () => {
    const server = reset(() => json(404, { error: { code: "ResourceNotFound" } }));
    const client = makeClient(server, { maxRetries: 3 });
    await expect(client.getVirtualNetwork("rg1", "missing")).rejects.toThrow();
    expect(server.hits).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via AbortController", async () => {
    const server = reset(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("mock hang")), 500);
        })
    );
    const client = makeClient(server, { timeoutMs: 20, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow();
  });

  test("stops retrying once the caller signal is aborted", async () => {
    const controller = new AbortController();
    const server = reset(() => {
      controller.abort();
      return json(503, { error: { code: "Unavailable" } });
    });
    const client = makeClient(server, { maxRetries: 5 });
    await expect(client.getVirtualNetwork("rg1", "vnet1", { signal: controller.signal })).rejects.toThrow();
    expect(server.hits).toHaveLength(1);
  });

  test("rejects immediately when given an already aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    const server = reset(() => json(503, { error: { code: "Unavailable" } }));
    const client = makeClient(server, { maxRetries: 2 });
    await expect(client.getVirtualNetwork("rg1", "vnet1", { signal: controller.signal })).rejects.toThrow();
    expect(server.hits).toHaveLength(0);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns truncated JSON as text instead of throwing", async () => {
    const server = reset(() => new Response('{"name": "vnet1", "prop', { status: 200 }));
    const client = makeClient(server);
    const result = await client.getVirtualNetwork("rg1", "vnet1");
    expect(typeof result).toBe("string");
    expect(String(result)).toContain('"name": "vnet1"');
  });

  test("handles an empty 204 No Content response", async () => {
    const server = reset(() => new Response(null, { status: 204 }));
    const client = makeClient(server);
    const result: unknown = await client.deleteVirtualNetwork("rg1", "vnet1");
    expect(result).toBeUndefined();
    expect(server.hits[0]?.method).toBe("DELETE");
  });

  test("keeps the raw text body on a malformed error payload", async () => {
    const server = reset(() => new Response("<html>gateway failure</html>", { status: 400 }));
    const client = makeClient(server, { maxRetries: 0 });
    const caught = await client.listSubnets("rg1", "vnet1").catch((err: unknown) => err);
    const err = caught as AzureApiError;
    expect(err.status).toBe(400);
    expect(err.body).toBe("<html>gateway failure</html>");
    expect(err.code).toBeUndefined();
  });

  test("tolerates a 200 with a JSON null body", async () => {
    const server = reset(() => json(200, null));
    const client = makeClient(server);
    const result: unknown = await client.getVirtualNetworkPeering("rg1", "vnet1", "peer1");
    expect(result).toBeNull();
  });
});

describe("chaos: stateful OAuth refresh races", () => {
  test("20 concurrent calls share a single token exchange", async () => {
    const server = reset();
    let exchanges = 0;
    const client = makeClient(server, {
      token: undefined,
      getToken: async () => {
        exchanges += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-${exchanges}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 20 }, () => client.listAllVirtualNetworks()));
    expect(results).toHaveLength(20);
    expect(exchanges).toBe(1);
    expect(server.hits).toHaveLength(20);
    expect(new Set(server.hits.map((hit) => hit.authorization))).toEqual(new Set(["Bearer fresh-1"]));
  });

  test("a second wave refreshes again after the first exchange settles", async () => {
    const server = reset();
    let exchanges = 0;
    const client = makeClient(server, {
      token: undefined,
      getToken: async () => {
        exchanges += 1;
        return `wave-${exchanges}`;
      },
    });
    await Promise.all([client.listAllVirtualNetworks(), client.listAllVirtualNetworks()]);
    await Promise.all([client.listAllVirtualNetworks(), client.listAllVirtualNetworks()]);
    expect(exchanges).toBe(2);
    expect(server.hits.map((hit) => hit.authorization)).toEqual([
      "Bearer wave-1",
      "Bearer wave-1",
      "Bearer wave-2",
      "Bearer wave-2",
    ]);
  });

  test("a rejected refresh is not cached and every waiter fails", async () => {
    const server = reset();
    let attempts = 0;
    const client = makeClient(server, {
      token: undefined,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        await Promise.resolve();
        throw new Error("refresh denied");
      },
    });
    const settled = await Promise.allSettled([
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.hits).toHaveLength(0);
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("refresh denied");
    expect(attempts).toBe(2);
  });

  test("retries re-run the token exchange per attempt", async () => {
    let calls = 0;
    const server = reset(() => {
      calls += 1;
      return calls === 1 ? json(503, { error: { code: "Unavailable" } }) : okVnet();
    });
    let exchanges = 0;
    const client = makeClient(server, {
      token: undefined,
      maxRetries: 2,
      getToken: () => {
        exchanges += 1;
        return "stable-token";
      },
    });
    await client.getVirtualNetwork("rg1", "vnet1");
    expect(exchanges).toBe(2);
    expect(server.hits.map((hit) => hit.authorization)).toEqual([
      "Bearer stable-token",
      "Bearer stable-token",
    ]);
  });
});

describe("chaos: MCP surface and long-running operations", () => {
  test("propagates a 429 through the MCP handler", async () => {
    const server = reset(() => json(429, { error: { code: "TooManyRequests" } }, { "Retry-After": "1" }));
    const client = makeClient(server, { maxRetries: 0 });
    const caught = await callMcpTool(
      "get_virtual_network",
      { resourceGroupName: "rg1", virtualNetworkName: "vnet1" },
      client
    ).catch((err: unknown) => err);
    expect(caught instanceof AzureApiError).toBe(true);
    expect((caught as AzureApiError).status).toBe(429);
  });

  test("returns the parsed payload for a successful MCP dispatch", async () => {
    const server = reset(() => json(200, { value: [{ name: "subnet-a" }] }, { "x-ms-request-id": "req-1" }));
    const client = makeClient(server);
    const result = await callMcpTool("list_subnets", { resourceGroupName: "rg1", virtualNetworkName: "vnet1" }, client);
    expect(result).toEqual({ value: [{ name: "subnet-a" }] });
  });

  test("polls an in-origin operation URL until it stops returning 202", async () => {
    const asyncUrl = (): string => `${shared.baseUrl}/operations/op-1`;
    let calls = 0;
    const server = reset(() => {
      calls += 1;
      if (calls <= 2) {
        return new Response(null, { status: 202, headers: { "azure-asyncoperation": asyncUrl() } });
      }
      return json(200, { status: "Succeeded" });
    });
    const client = makeClient(server, { pollLongRunningOperations: true });
    const result: unknown = await client.deleteVirtualNetwork("rg1", "vnet1");
    expect(result).toEqual({ status: "Succeeded" });
    expect(server.hits).toHaveLength(3);
    expect(server.hits[1]?.path).toBe("/operations/op-1");
  });

  test("stops polling at maxPollAttempts", async () => {
    const server = reset(
      () =>
        new Response(null, {
          status: 202,
          headers: { "azure-asyncoperation": `${shared.baseUrl}/operations/op-loop` },
        })
    );
    const client = makeClient(server, {
      pollLongRunningOperations: true,
      maxPollAttempts: 2,
      maxRetries: 0,
    });
    await client.deleteSubnet("rg1", "vnet1", "subnet1");
    expect(server.hits).toHaveLength(3);
  });
});
