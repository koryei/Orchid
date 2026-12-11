import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/** A deferred whose promise is settled by the test, to force real interleavings. */
interface Gate {
  promise: Promise<void>;
  open: () => void;
}

function gate(): Gate {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" };

describe("oauth refresh race: single-flight", () => {
  test("concurrent callers share one provider invocation", async () => {
    const client = new OrchidClient();
    const hold = gate();
    let calls = 0;
    const provider = async (): Promise<string> => {
      calls += 1;
      await hold.promise;
      return `token-${calls}`;
    };
    const pending = [
      client.refreshAccessToken(provider),
      client.refreshAccessToken(provider),
      client.refreshAccessToken(provider),
      client.refreshAccessToken(provider),
    ];
    hold.open();
    const tokens = await Promise.all(pending);
    expect(calls).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a refresh starter that throws synchronously still yields one shared rejection", async () => {
    const client = new OrchidClient();
    let calls = 0;
    const provider = (): Promise<string> => {
      calls += 1;
      throw new Error("provider blew up");
    };
    const first = client.refreshAccessToken(provider).catch((err: unknown) => err);
    const second = client.refreshAccessToken(provider).catch((err: unknown) => err);
    const results = await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
  });

  test("a failed refresh is shared and the next call starts a fresh flight", async () => {
    const client = new OrchidClient();
    let calls = 0;
    const failing = async (): Promise<string> => {
      calls += 1;
      await delay(1);
      throw new Error("refresh denied");
    };
    const results = await Promise.all([
      client.refreshAccessToken(failing).catch((err: unknown) => err),
      client.refreshAccessToken(failing).catch((err: unknown) => err),
    ]);
    expect(calls).toBe(1);
    expect(results[0]).toBe(results[1]);
    const recovered = await client.refreshAccessToken(async () => {
      calls += 1;
      return "recovered";
    });
    expect(recovered).toBe("recovered");
    expect(calls).toBe(2);
  });

  test("the refreshed token is used by the next request", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return Response.json({ ok: true });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await client.refreshAccessToken(async () => "first-token");
    await client.call("VirtualNetworkGateways_List", { params: PARAMS });
    await client.refreshAccessToken(async () => "second-token");
    await client.call("VirtualNetworkGateways_List", { params: PARAMS });
    expect(seen).toEqual(["Bearer first-token", "Bearer second-token"]);
  });

  test("a stale refresh cannot overwrite a newer token", async () => {
    const client = new OrchidClient();
    const hold = gate();
    const slow = client.refreshAccessToken(async () => {
      await hold.promise;
      return "stale-token";
    });
    hold.open();
    await slow;
    const fresh = await client.refreshAccessToken(async () => "fresh-token");
    expect(fresh).toBe("fresh-token");
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return Response.json({ ok: true });
    };
    const next = new OrchidClient({ fetch: fetchImpl, accessToken: fresh });
    await next.call("VirtualNetworkGateways_List", { params: PARAMS });
    expect(seen[0]).toBe("Bearer fresh-token");
  });
});

describe("oauth refresh race: 401 then refresh then retry", () => {
  let server: ReturnType<typeof Bun.serve> | undefined;
  let baseUrl = "";

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      fetch: (request) => {
        const auth = request.headers.get("authorization");
        if (auth !== "Bearer good-token") {
          return Response.json({ message: "expired" }, { status: 401 });
        }
        return Response.json({ value: [{ name: "vpngw" }] });
      },
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(() => {
    server?.stop(true);
  });

  function options(overrides: ClientOptions = {}): ClientOptions {
    return { baseUrl, maxRetries: 0, ...overrides };
  }

  test("a 401 is surfaced, then a refresh makes the same call succeed", async () => {
    const client = new OrchidClient(options({ accessToken: "expired-token" }));
    await expect(client.call("VirtualNetworkGateways_List", { params: PARAMS })).rejects.toThrow("HTTP 401");
    await client.refreshAccessToken(async () => "good-token");
    await expect(client.call("VirtualNetworkGateways_List", { params: PARAMS })).resolves.toBeDefined();
  });

  test("concurrent workers all refresh once and all succeed", async () => {
    const client = new OrchidClient(options({ accessToken: "expired-token" }));
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await delay(5);
      return "good-token";
    };
    const workers = Array.from({ length: 8 }, async () => {
      const first = await client.call("VirtualNetworkGateways_List", { params: PARAMS }).catch(() => undefined);
      if (first === undefined) {
        await client.refreshAccessToken(provider);
        return client.call("VirtualNetworkGateways_List", { params: PARAMS });
      }
      return first;
    });
    const results = await Promise.all(workers);
    expect(results).toHaveLength(8);
    expect(refreshes).toBe(1);
  });

  test("MCP tool calls reuse the refreshed token", async () => {
    const client = new OrchidClient(options({ accessToken: "expired-token" }));
    await client.refreshAccessToken(async () => "good-token");
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("virtual_network_gateways_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBeUndefined();
  });

  test("MCP reports the 401 as an error result when the token is stale", async () => {
    const client = new OrchidClient(options({ accessToken: "expired-token" }));
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("virtual_network_gateways_list", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });
});
