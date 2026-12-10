import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOAD_BALANCER,
  LOAD_BALANCER_LIST,
  LOAD_BALANCER_NAME,
  LOAD_BALANCER_PATH,
  LOAD_BALANCER_TEMPLATE,
  LOCATION,
  RESOURCE_GROUP,
  RESOURCE_GROUP_PATH,
  RESOURCE_GROUP_TEMPLATE,
  SUB_ID,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const LB_PARAMS = { resourceGroupName: RESOURCE_GROUP, loadBalancerName: LOAD_BALANCER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${RESOURCE_GROUP_TEMPLATE}`,
      `DELETE ${LOAD_BALANCER_TEMPLATE}`,
      `GET ${LOAD_BALANCER_TEMPLATE}`,
      `PUT ${LOAD_BALANCER_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.operationId.startsWith("LoadBalancers_")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("listAllLoadBalancers hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllLoadBalancers();
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe(LOAD_BALANCER_LIST.nextLink);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listLoadBalancers scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listLoadBalancers(RESOURCE_GROUP);
    expect(result.value?.[0]?.name).toBe(LOAD_BALANCER_NAME);
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
  });

  test("getLoadBalancer interpolates path parameters and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getLoadBalancer({ ...LB_PARAMS, expand: "probes" });
    expect(result.properties?.probes?.[0]?.name).toBe("probe-1");
    expect(calls[0]?.url.pathname).toBe(LOAD_BALANCER_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("probes");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateLoadBalancer sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateLoadBalancer(LB_PARAMS, {
      location: LOCATION,
      properties: { probes: [] },
    });
    expect(created.name).toBe(LOAD_BALANCER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(LOAD_BALANCER_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: LOCATION, properties: { probes: [] } });
  });

  test("deleteLoadBalancer tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteLoadBalancer(LB_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(LOAD_BALANCER_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLoadBalancer(LB_PARAMS)).resolves.toEqual(LOAD_BALANCER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getLoadBalancer(LB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/loadBalancers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllLoadBalancers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getLoadBalancer(LB_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("load_balancers_list_all executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "load_balancers_list_all");
    if (!tool) {
      throw new Error("load_balancers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER_LIST));
  });

  test("load_balancers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("load_balancers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      loadBalancerName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      loadBalancerName: LOAD_BALANCER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("put and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(LOAD_BALANCER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, loadBalancerName: LOAD_BALANCER_NAME };
    const created = await server.callTool("load_balancers_create_or_update", {
      ...base,
      parameters: { location: LOCATION, properties: { probes: [] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(LOAD_BALANCER_NAME);
    const deleted = await server.callTool("load_balancers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("load_balancers_list dispatches to the resource-group path", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("load_balancers_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
  });
});
