import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoadBalancer,
  type LoadBalancerListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const LIST_ALL_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers";
const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const ITEM_TEMPLATE = `${LIST_TEMPLATE}/{loadBalancerName}`;

const LIST_ALL_PATH = "/subscriptions/sub-1/providers/Microsoft.Network/loadBalancers";
const LIST_PATH = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/loadBalancers";
const ITEM_PATH = `${LIST_PATH}/lb-1`;

const LOAD_BALANCER: LoadBalancer = {
  id: ITEM_PATH,
  location: "westus",
  name: "lb-1",
  tags: { env: "test" },
  type: "Microsoft.Network/loadBalancers",
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "guid-1",
    frontendIPConfigurations: [{ id: `${ITEM_PATH}/frontendIPConfigurations/fe-1`, name: "fe-1" }],
    backendAddressPools: [{ id: `${ITEM_PATH}/backendAddressPools/be-1`, name: "be-1" }],
    probes: [{ id: `${ITEM_PATH}/probes/probe-1`, name: "probe-1" }],
  },
};

const LOAD_BALANCER_LIST: LoadBalancerListResult = {
  nextLink: `https://management.azure.com${LIST_ALL_PATH}?$skip=1`,
  value: [LOAD_BALANCER],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${LIST_ALL_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "LoadBalancers_ListAll",
      "LoadBalancers_List",
      "LoadBalancers_Delete",
      "LoadBalancers_Get",
      "LoadBalancers_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("loadBalancersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersListAll({ subscriptionId: "sub-1" });
    expect(result).toEqual(LOAD_BALANCER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_ALL_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("loadBalancersList targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2016-09-01" });
    const result = await client.loadBalancersList({
      subscriptionId: "sub 1",
      resourceGroupName: "rg 1",
    });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("loadBalancersGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersGet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      expand: "frontendIPConfigurations",
    });
    expect(result).toEqual(LOAD_BALANCER);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("$expand")).toBe("frontendIPConfigurations");
  });

  test("loadBalancersCreateOrUpdate sends the JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.loadBalancersCreateOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      body: {
        location: "westus",
        properties: { frontendIPConfigurations: [] },
      },
    });
    expect(result).toEqual(LOAD_BALANCER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { frontendIPConfigurations: [] },
    });
  });

  test("loadBalancersDelete resolves on 202 accepted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.loadBalancersDelete({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOAD_BALANCER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.loadBalancersGet({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        loadBalancerName: "lb-1",
      })
    ).resolves.toEqual(LOAD_BALANCER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .loadBalancersListAll({ subscriptionId: "sub-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .loadBalancersGet({ subscriptionId: "sub-1", resourceGroupName: "rg-1", loadBalancerName: "lb-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.loadBalancersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/loadBalancers")).toThrow("Unsupported protocol");
    expect(() => client.loadBalancersListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.loadBalancersList({ subscriptionId: "sub-1", resourceGroupName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(LOAD_BALANCER_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.loadBalancersListAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.loadBalancersListAll({ subscriptionId: "sub-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${LIST_ALL_TEMPLATE}`,
      `GET ${LIST_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the matching SDK calls", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response("", { status: 204 }) : json(LOAD_BALANCER)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = (name: string) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      return tool;
    };

    const listAll = await byName("load_balancers_list_all").handler({ subscriptionId: "sub-1" });
    expect(listAll.isError).toBeUndefined();
    expect(listAll.content[0]?.text).toBe(JSON.stringify(LOAD_BALANCER));

    const list = await byName("load_balancers_list").handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(list.isError).toBeUndefined();

    const got = await byName("load_balancers_get").handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      expand: "probes",
    });
    expect(got.isError).toBeUndefined();

    const put = await byName("load_balancers_create_or_update").handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
      body: { location: "westus" },
    });
    expect(put.isError).toBeUndefined();

    const del = await byName("load_balancers_delete").handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      loadBalancerName: "lb-1",
    });
    expect(del.isError).toBeUndefined();
    expect(del.content[0]?.text).toBe("null");

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$expand")).toBe("probes");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("load_balancers_list_all", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LOAD_BALANCER_LIST)).fetch })
    );
    expect(server.listTools()).toHaveLength(5);
    expect(server.listTools()[0]?.name).toBe("load_balancers_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
