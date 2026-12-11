import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  NAMESPACE,
  RESOURCE_GROUP,
  SUBSCRIPTION,
  captureError,
  jsonResponse,
  startMockServer,
  type MockServer,
} from "./chaos-helper";

let server: MockServer | undefined;

afterEach(() => {
  server?.stop();
  server = undefined;
});

const SECRET_PREFIX = "oauth-secret-token";
const NAMESPACE_BODY = { id: "id", name: NAMESPACE, properties: { provisioningState: "Created" } };

describe("chaos: concurrent single-flight OAuth refresh", () => {
  test("many concurrent callers share exactly one in-flight refresh", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, 10);
      });
      return `${SECRET_PREFIX}-${issued}`;
    };
    server = startMockServer((request) =>
      request.headers.get("Authorization") === `Bearer ${SECRET_PREFIX}-1`
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ value: [] })
    );
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 1 });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.operationsList()));
    expect(results).toHaveLength(8);
    for (const result of results) {
      expect(result).toEqual({ value: [] });
    }
    expect(issued).toBe(2);
  });

  test("the refreshed token is reused by later calls without another refresh", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      return `${SECRET_PREFIX}-${issued}`;
    };
    server = startMockServer((request) =>
      request.headers.get("Authorization") === `Bearer ${SECRET_PREFIX}-1`
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ value: [] })
    );
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 1 });
    await client.operationsList();
    await client.operationsList();
    await client.operationsList();
    expect(issued).toBe(2);
    expect(server.requests).toHaveLength(4);
  });

  test("a persistent 401 is retried only once per request", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      return `${SECRET_PREFIX}-${issued}`;
    };
    server = startMockServer(() => jsonResponse({ message: "always unauthorized" }, 401));
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 3 });
    const error = await captureError(client.operationsList());
    expect((error as ApiError).status).toBe(401);
    expect(server.requests).toHaveLength(2);
    expect(issued).toBe(2);
  });

  test("a rejected refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh endpoint unavailable");
      }
      return `${SECRET_PREFIX}-${attempts}`;
    };
    server = startMockServer(() => jsonResponse({ value: [] }));
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("refresh endpoint unavailable");
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a 401 without a token provider is not retried", async () => {
    server = startMockServer(() => jsonResponse({ message: "unauthorized" }, 401));
    const client = createClient({ baseUrl: server.baseUrl, token: `${SECRET_PREFIX}-static`, maxRetries: 2 });
    const error = await captureError(client.operationsList());
    expect((error as ApiError).status).toBe(401);
    expect(server.requests).toHaveLength(1);
  });

  test("concurrent refreshes racing a 429 backoff still converge on one token", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      return `${SECRET_PREFIX}-${issued}`;
    };
    server = startMockServer((request, count) => {
      const auth = request.headers.get("Authorization");
      if (count === 1 && auth === `Bearer ${SECRET_PREFIX}-1`) {
        return jsonResponse({ message: "expired" }, 401);
      }
      if (count === 2) {
        return jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" });
      }
      return jsonResponse(NAMESPACE_BODY);
    });
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 2, baseDelayMs: 1 });
    const [first, second] = await Promise.all([
      client.namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
      client.namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
    ]);
    expect(first).toEqual(NAMESPACE_BODY);
    expect(second).toEqual(NAMESPACE_BODY);
    expect(issued).toBe(2);
  });

  test("the refresh token never appears in an error message or body", async () => {
    const tokenProvider = async (): Promise<string> => `${SECRET_PREFIX}-leaked`;
    server = startMockServer(() =>
      jsonResponse({ message: `rejected token ${SECRET_PREFIX}-leaked` }, 403)
    );
    const client = createClient({ baseUrl: server.baseUrl, tokenProvider, maxRetries: 0 });
    const error = await captureError(client.operationsList());
    const text = `${error.message} ${JSON.stringify((error as ApiError).body)}`;
    expect(text).not.toContain(`${SECRET_PREFIX}-leaked`);
    expect(text).toContain("[REDACTED]");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP delete tool maps an empty 204 to a null text result", async () => {
    server = startMockServer(() => new Response(null, { status: 204 }));
    const mcp = createMcpServer(createClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("namespaces_delete_ip_filter_rule", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      ipFilterRuleName: "chaos-rule",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(server.requests).toHaveLength(1);
  });

  test("MCP tool reports a 503 after retries as an error result", async () => {
    server = startMockServer(() => jsonResponse({ message: "unavailable" }, 503));
    const mcp = createMcpServer(createClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("MCP tool rejects a malformed JSON success body", async () => {
    server = startMockServer(() => new Response("}{", { status: 200 }));
    const mcp = createMcpServer(createClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("clusters_list_by_resource_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("MCP tool validates path parameters before any HTTP call", async () => {
    server = startMockServer(() => jsonResponse({}));
    const mcp = createMcpServer(createClient({ baseUrl: server.baseUrl }));
    const result = await mcp.callTool("namespaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "..",
    });
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("MCP tool surfaces a timeout as an error result", async () => {
    server = startMockServer(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 3_000);
      });
      return jsonResponse({});
    });
    const mcp = createMcpServer(createClient({ baseUrl: server.baseUrl, timeoutMs: 60, maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request timed out");
  });
});
