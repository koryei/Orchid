import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FrontDoorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FrontDoor,
} from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

describe("SDK endpoint manifest", () => {
  test("covers all 17 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge"
    );
    expect(new Set(keys).size).toBe(17);
  });
});

describe("FrontDoorClient", () => {
  test("listFrontDoors sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: `/subscriptions/${SUB}/frontDoors/${FD}`, name: FD }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FrontDoorClient({ fetch });
    await expect(client.listFrontDoors({ subscriptionId: SUB })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/frontDoors`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFrontDoor addresses the resource group scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: FD, location: "westus" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const door = await client.getFrontDoor({ resourceGroupName: RG, frontDoorName: FD });
    expect(door.name).toBe(FD);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}`
    );
  });

  test("createOrUpdateFrontDoor PUTs the JSON body", async () => {
    const body: FrontDoor = { location: "westus", properties: { enabledState: "Enabled" } };
    const { fetch, calls } = mockFetch(() => json({ name: FD, ...body }, 201));
    const client = new FrontDoorClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateFrontDoor({
      resourceGroupName: RG,
      frontDoorName: FD,
      body,
    });
    expect(created.name).toBe(FD);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteFrontDoor accepts 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new FrontDoorClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteFrontDoor({ resourceGroupName: RG, frontDoorName: FD })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("frontend endpoint helpers hit the nested paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "fe1" }] }) : new Response(null, { status: 202 })
    );
    const client = new FrontDoorClient({ fetch, subscriptionId: SUB });
    const listed = await client.listFrontendEndpoints({ resourceGroupName: RG, frontDoorName: FD });
    expect(listed.value?.[0]?.name).toBe("fe1");
    await client.disableHttps({ resourceGroupName: RG, frontDoorName: FD, frontendEndpointName: "fe1" });
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}/frontendEndpoints`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/fe1/disableHttps`);
    expect(calls[1]?.method).toBe("POST");
  });

  test("purgeContent posts the content paths", async () => {
    const body = { contentPaths: ["/pictures/city.png", "/pictures/*"] };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new FrontDoorClient({ fetch, subscriptionId: SUB });
    await client.purgeContent({ resourceGroupName: RG, frontDoorName: FD, body });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}/purge`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("checkNameAvailability posts to the provider scope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nameAvailability: "Unavailable", reason: "Name is already in use" })
    );
    const client = new FrontDoorClient({ fetch });
    const result = await client.checkNameAvailability({
      name: FD,
      type: "Microsoft.Network/frontDoors",
    });
    expect(result.nameAvailability).toBe("Unavailable");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Network/checkFrontDoorNameAvailability");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new FrontDoorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFrontDoors({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new FrontDoorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listRulesEngines({ resourceGroupName: RG, frontDoorName: FD, subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new FrontDoorClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listFrontDoors({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new FrontDoorClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listFrontDoors({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path segments and missing subscription ids", async () => {
    expect(() =>
      new FrontDoorClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Network/frontDoors")
    ).toThrow("Unsupported protocol");
    const client = new FrontDoorClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listFrontDoors()).rejects.toThrow("subscriptionId");
    await expect(
      client.getFrontDoor({ subscriptionId: SUB, resourceGroupName: RG, frontDoorName: "../../etc" })
    ).rejects.toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("front_doors_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: FD, id: "resource-id" }));
    const tools = createMcpTools(new FrontDoorClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "front_doors_get");
    if (!tool) {
      throw new Error("front_doors_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, frontDoorName: FD });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: FD, id: "resource-id" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}`
    );
  });

  test("frontend_endpoints_enable_https validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new FrontDoorClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("frontend_endpoints_enable_https", {
      resourceGroupName: RG,
      frontDoorName: FD,
      frontendEndpointName: "fe1",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("frontend_endpoints_enable_https", {
      resourceGroupName: RG,
      frontDoorName: FD,
      frontendEndpointName: "fe1",
      body: { certificateSource: "FrontDoor", minimumTlsVersion: "1.2", protocolType: "ServerNameIndication" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new FrontDoorClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-frontdoor-2020-01-01-swagger");
  });

  test("validate custom domain handler returns the parsed output", async () => {
    const { fetch, calls } = mockFetch(() => json({ customDomainValidated: true }));
    const server = createMcpServer(new FrontDoorClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("front_doors_validate_custom_domain", {
      resourceGroupName: RG,
      frontDoorName: FD,
      body: { hostName: "www.contoso.com" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ customDomainValidated: true }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/frontDoors/${FD}/validateCustomDomain`
    );
  });
});
