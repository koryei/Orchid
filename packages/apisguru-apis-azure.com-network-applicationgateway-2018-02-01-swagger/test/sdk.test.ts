import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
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

const gateway = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw",
  location: "southcentralus",
  name: "appgw",
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("get hits the gateway path with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result).toEqual(gateway);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway, 201));
    const client = createClient({ fetch });
    const body = { location: "southcentralus", properties: { enableHttp2: false } };
    await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags patches tags and backendHealth forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new OrchidClient({ fetch });
    await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      tags: { tag1: "value1" },
    });
    await client.backendHealth({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      expand: "BackendAddressPools",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPools");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/backendhealth")).toBe(true);
  });

  test("delete and start resolve on 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.delete({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "gw" });
    await client.start({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "gw" });
    await client.stop({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "gw" });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(gateway)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "gw" })).resolves.toEqual(
      gateway
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .list({ subscriptionId: "s", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.get({ subscriptionId: "s", resourceGroupName: "../etc", applicationGatewayName: "gw" })
    ).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "s" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_application_gateway handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(gateway));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_application_gateway");
    if (!tool) {
      throw new Error("get_application_gateway tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(gateway));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_application_gateway", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_application_gateway", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("start handler resolves and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = await server.callTool("start_application_gateway", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(started.isError).toBeUndefined();
    expect(started.content[0]?.text).toBe("OK");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
