import { describe, expect, test } from "bun:test";
import { OrchidClient, TokenProvider } from "../src/client";
import { GATEWAY_PARAMS, GATEWAYS, SERVICE_PARAMS } from "./fixtures";
import { ChaosServer, ok } from "./chaos";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("OAuth refresh races", () => {
  test("concurrent requests share one in-flight token refresh", async () => {
    const gate = deferred();
    let refreshes = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await gate.promise;
        return `token-${issued}`;
      },
    });
    const pending = [
      client.gatewayListByService(SERVICE_PARAMS),
      client.gatewayListByService(SERVICE_PARAMS),
      client.gatewayGet(GATEWAY_PARAMS),
    ];
    gate.resolve();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(server.count).toBe(3);
    for (const call of server.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a resolved token is cached across later requests", async () => {
    let refreshes = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.gatewayListByService(SERVICE_PARAMS);
    await client.gatewayListByService(SERVICE_PARAMS);
    await client.gatewayGet(GATEWAY_PARAMS);
    expect(refreshes).toBe(1);
    expect(client.tokenProvider?.refreshCount).toBe(1);
    expect(client.tokenProvider?.cached).toBe("token-1");
  });

  test("invalidate() forces exactly one refresh for the next herd", async () => {
    let refreshes = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.gatewayListByService(SERVICE_PARAMS);
    client.tokenProvider?.invalidate();
    await Promise.all([
      client.gatewayListByService(SERVICE_PARAMS),
      client.gatewayGet(GATEWAY_PARAMS),
      client.gatewayListKeys(GATEWAY_PARAMS),
    ]);
    expect(refreshes).toBe(2);
    expect(server.calls[3]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and the next caller retries it", async () => {
    let attempts = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow("token endpoint unavailable");
    await expect(client.gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(attempts).toBe(2);
    expect(client.tokenProvider?.cached).toBe("recovered-token");
  });

  test("a rejected refresh is shared by the herd and does not poison later calls", async () => {
    let attempts = 0;
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("expired refresh token");
        }
        return "fresh-token";
      },
    });
    const results = await Promise.allSettled([
      client.gatewayListByService(SERVICE_PARAMS),
      client.gatewayListByService(SERVICE_PARAMS),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.count).toBe(0);
    await expect(client.gatewayListByService(SERVICE_PARAMS)).resolves.toEqual(GATEWAYS);
    expect(attempts).toBe(2);
  });

  test("TokenProvider coalesces concurrent get() calls into one source invocation", async () => {
    const gate = deferred();
    let calls = 0;
    const provider = new TokenProvider(async () => {
      calls += 1;
      await gate.promise;
      return "single-flight";
    });
    const pending = [provider.get(), provider.get(), provider.get(), provider.get()];
    gate.resolve();
    const values = await Promise.all(pending);
    expect(values).toEqual(["single-flight", "single-flight", "single-flight", "single-flight"]);
    expect(calls).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("a static token string never triggers a refresh function", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({ fetch: server.fetch, accessToken: "static-token" });
    await client.gatewayListByService(SERVICE_PARAMS);
    await client.gatewayListByService(SERVICE_PARAMS);
    expect(client.tokenProvider?.refreshCount).toBe(1);
    expect(server.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("no Authorization header is sent when no credential is configured", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.gatewayListByService(SERVICE_PARAMS);
    expect(server.calls[0]?.headers.get("Authorization")).toBeNull();
    expect(client.tokenProvider).toBeNull();
  });

  test("a token containing CRLF is rejected before the request is sent", async () => {
    const server = new ChaosServer(() => ok(GATEWAYS));
    const client = new OrchidClient({
      fetch: server.fetch,
      accessToken: () => "abc\r\nX-Injected: 1",
    });
    await expect(client.gatewayListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(server.count).toBe(0);
  });
});
