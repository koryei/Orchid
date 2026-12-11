import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { HUB, HUB_NAME, KEYS, NAMESPACE, NAMESPACE_NAME, RESOURCE_GROUP, RULE_NAME, SUB_ID } from "./fixtures";
import { startChaosServer, jsonReply, type ChaosPlan, type ChaosServer } from "./chaos-server";

const NAMESPACE_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE_NAME } as const;
const HUB_PARAMS = { ...NAMESPACE_PARAMS, notificationHubName: HUB_NAME } as const;
const RULE_PARAMS = { ...NAMESPACE_PARAMS, authorizationRuleName: RULE_NAME } as const;

const servers: ChaosServer[] = [];

async function chaos(plan: ChaosPlan): Promise<ChaosServer> {
  const server = await startChaosServer(plan);
  servers.push(server);
  return server;
}

function clientFor(server: ChaosServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.origin,
    subscriptionId: SUB_ID,
    maxRetries: 1,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

async function capturedError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the call to reject");
}

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop();
    if (server) {
      await server.stop();
    }
  }
});

describe("chaos: malformed payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = await chaos(() => ({ status: 200, body: '{"value": [1, 2,' }));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).toBe("Malformed JSON response");
  });

  test("keeps raw text bodies from an error response", async () => {
    const server = await chaos(() => ({ status: 400, body: "Bad <xml> request" }));
    const client = clientFor(server, { maxRetries: 0 });
    const error = await capturedError(() => client.getNamespace(NAMESPACE_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("Bad <xml> request");
    }
  });

  test("rejects a chunked body larger than maxResponseBytes", async () => {
    const server = await chaos(() => ({ status: 200, body: JSON.stringify({ value: "x".repeat(400) }) }));
    const client = clientFor(server, { maxRetries: 0, maxResponseBytes: 64 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).toBe("Response body too large");
    expect(server.hits()).toBe(1);
  });

  test("returns undefined for an empty body with a 200 status", async () => {
    const server = await chaos(() => ({ status: 200, body: "" }));
    const client = clientFor(server);
    const result = await client.deleteNotificationHub(HUB_PARAMS);
    expect(result).toBeUndefined();
  });
});

describe("chaos: empty 204 responses", () => {
  test("delete operations resolve on 204 No Content", async () => {
    const server = await chaos(() => ({ status: 204 }));
    const client = clientFor(server);
    await expect(client.deleteNamespace(NAMESPACE_PARAMS)).resolves.toBeUndefined();
    await expect(client.deleteNamespaceAuthorizationRule(RULE_PARAMS)).resolves.toBeUndefined();
    expect(server.requests.map((request) => request.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("MCP delete tool reports a null payload for a 204 response", async () => {
    const server = await chaos(() => ({ status: 204 }));
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("notification_hubs_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: HUB_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: OAuth single-flight refresh races", () => {
  test("coalesces ten concurrent refreshes into a single token call", async () => {
    const server = await chaos(() => jsonReply(200, HUB));
    let refreshes = 0;
    const client = clientFor(server, {
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 10 }, () => client.getNotificationHub(HUB_PARAMS)));
    expect(results).toHaveLength(10);
    expect(refreshes).toBe(1);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a failed refresh is not cached and is retried by the next request", async () => {
    const server = await chaos(() => jsonReply(200, HUB));
    let refreshes = 0;
    const client = clientFor(server, {
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return `token-${refreshes}`;
      },
    });
    const error = await capturedError(() => client.getNotificationHub(HUB_PARAMS));
    expect(error.message).toContain("refresh endpoint unavailable");
    expect(server.hits()).toBe(0);
    const hub = await client.getNotificationHub(HUB_PARAMS);
    expect(hub.name).toBe(HUB_NAME);
    expect(refreshes).toBe(2);
  });

  test("refreshes again after a concurrent batch settles", async () => {
    const server = await chaos(() => jsonReply(200, NAMESPACE));
    let refreshes = 0;
    const client = clientFor(server, {
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getNamespace(NAMESPACE_PARAMS), client.getNamespace(NAMESPACE_PARAMS)]);
    expect(refreshes).toBe(1);
    await client.getNamespace(NAMESPACE_PARAMS);
    expect(refreshes).toBe(2);
    expect(server.requests[2]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a 401 after refresh surfaces the status without looping", async () => {
    const server = await chaos(() => jsonReply(401, { code: "ExpiredAuthenticationToken" }));
    const client = clientFor(server, { accessToken: () => "stale-token", maxRetries: 2 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.hits()).toBe(1);
  });
});

describe("chaos: MCP tools under failure", () => {
  test("MCP tool surfaces a retried 503 as an error result", async () => {
    const server = await chaos(() => jsonReply(503, { code: "ServiceUnavailable" }));
    const mcp = createMcpServer(clientFor(server, { maxRetries: 1 }));
    const result = await mcp.callTool("namespaces_list_keys", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      authorizationRuleName: RULE_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.hits()).toBe(2);
  });

  test("MCP tool succeeds after a single 429 with Retry-After", async () => {
    const server = await chaos((call) =>
      call === 1 ? jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": "0" }) : jsonReply(200, KEYS)
    );
    const mcp = createMcpServer(clientFor(server));
    const result = await mcp.callTool("namespaces_list_keys", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      authorizationRuleName: RULE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").keyName).toBe(RULE_NAME);
    expect(server.hits()).toBe(2);
  });

  test("MCP tool reports a timeout as an error result", async () => {
    const server = await chaos(() => ({ status: 200, body: JSON.stringify(HUB), delayMs: 400 }));
    const mcp = createMcpServer(clientFor(server, { timeoutMs: 40, maxRetries: 0 }));
    const result = await mcp.callTool("notification_hubs_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: HUB_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request timed out");
  });
});
