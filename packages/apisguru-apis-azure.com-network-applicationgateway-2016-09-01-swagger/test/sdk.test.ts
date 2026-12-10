import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "my-rg";
const GW = "my-gateway";
const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationGateways`;
const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      `GET ${TEMPLATE}`,
      `DELETE ${TEMPLATE}/{applicationGatewayName}`,
      `GET ${TEMPLATE}/{applicationGatewayName}`,
      `PUT ${TEMPLATE}/{applicationGatewayName}`,
      `POST ${TEMPLATE}/{applicationGatewayName}/backendhealth`,
      `POST ${TEMPLATE}/{applicationGatewayName}/start`,
      `POST ${TEMPLATE}/{applicationGatewayName}/stop`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ApplicationGateways_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllApplicationGateways targets the subscription path with api-version", async () => {
    const payload = { value: [{ name: GW, location: "westeurope" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token" });
    const result = await client.listAllApplicationGateways();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/" + SUB + "/providers/Microsoft.Network/applicationGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("listApplicationGateways encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listApplicationGateways("rg with space");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/" +
        SUB +
        "/resourceGroups/rg%20with%20space/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("getApplicationGateway returns the gateway resource", async () => {
    const gateway = { name: GW, location: "westeurope", properties: { operationalState: "Running" } };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getApplicationGateway(RG, GW);
    expect(result).toEqual(gateway);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${GW}`);
  });

  test("createOrUpdateApplicationGateway sends a JSON PUT body", async () => {
    const body = {
      location: "westeurope",
      properties: { sku: { name: "Standard_Small", capacity: 2 } },
    };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: GW }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateApplicationGateway(RG, GW, body);
    expect(result.name).toBe(GW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteApplicationGateway resolves on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteApplicationGateway(RG, GW)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getBackendHealth posts and forwards $expand", async () => {
    const health = { backendAddressPools: [{ backendHttpSettingsCollection: [] }] };
    const { fetch, calls } = mockFetch(() => json(health));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getBackendHealth(RG, GW, "BackendAddressPool");
    expect(result).toEqual(health);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${BASE_PATH}/${GW}/backendhealth`);
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("start and stop post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.startApplicationGateway(RG, GW);
    await client.stopApplicationGateway(RG, GW);
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      `POST ${BASE_PATH}/${GW}/start`,
      `POST ${BASE_PATH}/${GW}/stop`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApplicationGateways(RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApplicationGateway(RG, GW).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listAllApplicationGateways()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.getApplicationGateway(RG, GW)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.stopApplicationGateway(RG, GW, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing subscription ids", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(noSub.listAllApplicationGateways()).rejects.toThrow("subscriptionId is required");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GW }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list_all");
    if (!tool) {
      throw new Error("application_gateways_list_all tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"my-gateway"}]}');
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("application_gateways_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("application_gateways_create_or_update", {
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { location: "westeurope", properties: { sku: { tier: "WAF" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westeurope",
      properties: { sku: { tier: "WAF" } },
    });
  });

  test("delete, start and stop handlers report an accepted status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    for (const name of [
      "application_gateways_delete",
      "application_gateways_start",
      "application_gateways_stop",
    ]) {
      const result = await server.callTool(name, {
        resourceGroupName: RG,
        applicationGatewayName: GW,
      });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe('{"status":"accepted"}');
    }
    expect(calls).toHaveLength(3);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
