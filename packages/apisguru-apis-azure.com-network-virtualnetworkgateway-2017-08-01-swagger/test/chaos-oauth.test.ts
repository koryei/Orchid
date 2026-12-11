import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { CONNECTION_PARAMS, GATEWAY, GATEWAY_PARAMS, LOCAL_PARAMS, RG_PARAMS } from "./fixtures";
import { createChaos } from "./chaos-mock";

const FAST = { baseDelayMs: 1 } as const;

describe("AbortController timeouts", () => {
  test("a hanging response aborts and is retried", async () => {
    const chaos = createChaos([{ hang: true }, { body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, timeoutMs: 25, maxRetries: 1, ...FAST });
    const gateway = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(gateway.name).toBe(GATEWAY.name);
    expect(chaos.calls).toHaveLength(2);
  });

  test("a persistent hang fails with a timeout error after the retry budget", async () => {
    const chaos = createChaos([{ hang: true }, { hang: true }]);
    const client = new OrchidClient({ fetch: chaos.fetch, timeoutMs: 25, maxRetries: 1, ...FAST });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("timed out after 25ms");
    expect(chaos.calls).toHaveLength(2);
  });

  test("a caller abort is not retried and propagates immediately", async () => {
    const chaos = createChaos([{ hang: true }, { body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, timeoutMs: 5_000, maxRetries: 2, ...FAST });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    await expect(
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted by client");
    expect(chaos.calls).toHaveLength(1);
  });

  test("a slow but in-time response is accepted", async () => {
    const chaos = createChaos([{ delayMs: 5, body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, timeoutMs: 1_000, maxRetries: 0 });
    const gateway = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(gateway.name).toBe(GATEWAY.name);
    expect(chaos.calls).toHaveLength(1);
  });

  test("MCP tools report a timeout as a tool error", async () => {
    const chaos = createChaos([{ hang: true }]);
    const server = createMcpServer(new OrchidClient({ fetch: chaos.fetch, timeoutMs: 20, maxRetries: 0 }));
    const result = await server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });
});

describe("Malformed and truncated payloads", () => {
  test("malformed JSON on a 200 is rejected", async () => {
    const chaos = createChaos([{ raw: '{"value": [oops' }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Malformed JSON response");
    expect(chaos.calls).toHaveLength(1);
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    const chaos = createChaos([{ status: 400, raw: "<html>bad request</html>" }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysList(RG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("a truncated stream is surfaced as an error", async () => {
    const chaos = createChaos([{ brokenStream: true }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("truncated stream");
  });

  test("a JSON null body decodes to null instead of throwing", async () => {
    const chaos = createChaos([{ raw: "null" }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    expect(await client.virtualNetworkGatewaysList(RG_PARAMS)).toBeNull();
  });

  test("MCP tools report malformed JSON without leaking the payload", async () => {
    const chaos = createChaos([{ raw: "secret-token-value {{{" }]);
    const tools = createMcpTools(new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler(GATEWAY_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("secret-token-value");
  });
});

describe("Empty 204 and 202 responses", () => {
  test("204 delete resolves to undefined", async () => {
    const chaos = createChaos([{ status: 204 }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    expect(chaos.calls[0]?.method).toBe("DELETE");
  });

  test("202 accepted delete resolves to undefined", async () => {
    const chaos = createChaos([{ status: 202 }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    await expect(client.localNetworkGatewaysDelete(LOCAL_PARAMS)).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const chaos = createChaos([{ status: 200 }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewayConnectionsDelete(CONNECTION_PARAMS)).resolves.toBeUndefined();
  });

  test("204 is not retried and is reported once by the MCP server", async () => {
    const chaos = createChaos([{ status: 204 }]);
    const server = createMcpServer(new OrchidClient({ fetch: chaos.fetch, maxRetries: 2 }));
    const result = await server.callTool("virtual_network_gateways_delete", GATEWAY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(chaos.calls).toHaveLength(1);
  });

  test("an empty 503 body still retries and keeps an empty error body", async () => {
    const chaos = createChaos([{ status: 503 }, { status: 503 }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 1, ...FAST });
    const error = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBeUndefined();
    }
    expect(chaos.calls).toHaveLength(2);
  });
});

describe("OAuth refresh races", () => {
  function slowProvider(counter: { refreshes: number }, token = "fresh-token"): () => Promise<string> {
    return async () => {
      counter.refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return token;
    };
  }

  test("concurrent SDK calls share a single refresh", async () => {
    const counter = { refreshes: 0 };
    const chaos = createChaos([{ body: GATEWAY }, { body: GATEWAY }, { body: GATEWAY }, { body: GATEWAY }]);
    const client = new OrchidClient({
      fetch: chaos.fetch,
      maxRetries: 0,
      accessToken: slowProvider(counter),
    });
    await Promise.all([
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
      client.virtualNetworkGatewaysGet(GATEWAY_PARAMS),
    ]);
    expect(counter.refreshes).toBe(1);
    for (const call of chaos.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("concurrent MCP tool calls share a single refresh", async () => {
    const counter = { refreshes: 0 };
    const chaos = createChaos([{ body: GATEWAY }, { body: GATEWAY }, { body: GATEWAY }]);
    const server = createMcpServer(
      new OrchidClient({ fetch: chaos.fetch, maxRetries: 0, accessToken: slowProvider(counter) })
    );
    const results = await Promise.all([
      server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS),
      server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS),
      server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(counter.refreshes).toBe(1);
  });

  test("a later request refreshes again after the in-flight token settles", async () => {
    const counter = { refreshes: 0 };
    const chaos = createChaos([{ body: GATEWAY }, { body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0, accessToken: slowProvider(counter) });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(counter.refreshes).toBe(2);
  });

  test("a rejected refresh is not cached and the next call retries it", async () => {
    let attempts = 0;
    const chaos = createChaos([{ body: GATEWAY }]);
    const client = new OrchidClient({
      fetch: chaos.fetch,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("token endpoint unavailable");
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(attempts).toBe(2);
    expect(chaos.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("an empty token is treated as anonymous", async () => {
    const chaos = createChaos([{ body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0, accessToken: async () => "" });
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls[0]?.headers.get("Authorization")).toBeNull();
    expect(await client.resolveToken()).toBeUndefined();
  });

  test("a static token string is resolved without a provider call", async () => {
    const chaos = createChaos([{ body: GATEWAY }]);
    const client = new OrchidClient({ fetch: chaos.fetch, maxRetries: 0, accessToken: "static-token" });
    expect(await client.resolveToken()).toBe("static-token");
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("a refresh race with a token expiring mid-flight still sends one bearer header", async () => {
    let refreshes = 0;
    const chaos = createChaos([{ status: 401, body: { code: "ExpiredAuthenticationToken" } }, { body: GATEWAY }]);
    const client = new OrchidClient({
      fetch: chaos.fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const error = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(chaos.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(chaos.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});
