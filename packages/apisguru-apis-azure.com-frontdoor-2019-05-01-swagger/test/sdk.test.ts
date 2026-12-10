import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityOutput,
  type FetchLike,
  type FrontDoor,
  type FrontDoorListResult,
  type FrontendEndpoint,
  type ValidateCustomDomainOutput,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const FRONT_DOOR: FrontDoor = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/frontDoors/frontDoor1",
  name: "frontDoor1",
  type: "Microsoft.Network/frontDoor",
  location: "westus",
  properties: { cname: "frontDoor1.azurefd.net", resourceState: "Enabled" },
};

const FRONT_DOOR_LIST: FrontDoorListResult = {
  value: [FRONT_DOOR],
  nextLink: "https://management.azure.com/next",
};

const FRONTEND_ENDPOINT: FrontendEndpoint = {
  id: `${FRONT_DOOR.id}/frontendEndpoints/frontendEndpoint1`,
  name: "frontendEndpoint1",
  properties: { hostName: "www.contoso.com", sessionAffinityEnabledState: "Enabled" },
};

const NAME_OUTPUT: CheckNameAvailabilityOutput = {
  nameAvailability: "Unavailable",
  reason: "Name is already in use",
  message: "Name not available",
};

const DOMAIN_OUTPUT: ValidateCustomDomainOutput = { customDomainValidated: true };

const SCOPED = { subscriptionId: "sub", resourceGroupName: "rg1", frontDoorName: "frontDoor1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.Network/checkFrontDoorNameAvailability",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkFrontDoorNameAvailability posts JSON to the global path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_OUTPUT));
    const client = new OrchidClient({ fetch });
    const result = await client.checkFrontDoorNameAvailability({
      name: "frontDoor1",
      type: "Microsoft.Network/frontDoors",
    });
    expect(result).toEqual(NAME_OUTPUT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/checkFrontDoorNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "frontDoor1",
      type: "Microsoft.Network/frontDoors",
    });
  });

  test("checkFrontDoorNameAvailabilityWithSubscription interpolates the subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_OUTPUT));
    const client = createClient({ fetch, apiVersion: "2019-05-01" });
    await client.checkFrontDoorNameAvailabilityWithSubscription(
      { name: "frontDoor1", type: "Microsoft.Network/frontDoors/frontendEndpoints" },
      { subscriptionId: "sub id" }
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/checkFrontDoorNameAvailability"
    );
  });

  test("listFrontDoors and listFrontDoorsByResourceGroup issue GET requests", async () => {
    const { fetch, calls } = mockFetch(() => json(FRONT_DOOR_LIST));
    const client = new OrchidClient({ fetch });
    const all = await client.listFrontDoors({ subscriptionId: "sub" });
    const inGroup = await client.listFrontDoorsByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
    });
    expect(all).toEqual(FRONT_DOOR_LIST);
    expect(inGroup).toEqual(FRONT_DOOR_LIST);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/frontDoors"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/frontDoors"
    );
  });

  test("getFrontDoor uses the scoped path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FRONT_DOOR));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getFrontDoor(SCOPED);
    expect(result).toEqual(FRONT_DOOR);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/frontDoors/frontDoor1"
    );
  });

  test("createOrUpdateFrontDoor issues PUT with the serialized body", async () => {
    const { fetch, calls } = mockFetch(() => json(FRONT_DOOR, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateFrontDoor(SCOPED, FRONT_DOOR);
    expect(result).toEqual(FRONT_DOOR);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FRONT_DOOR);
  });

  test("deleteFrontDoor tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteFrontDoor(SCOPED)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listFrontendEndpoints and getFrontendEndpoint hit the nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/frontendEndpoints") ? json({ value: [FRONTEND_ENDPOINT] }) : json(FRONTEND_ENDPOINT)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listFrontendEndpoints(SCOPED);
    const one = await client.getFrontendEndpoint({ ...SCOPED, frontendEndpointName: "frontendEndpoint1" });
    expect(list.value).toEqual([FRONTEND_ENDPOINT]);
    expect(one).toEqual(FRONTEND_ENDPOINT);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/frontDoors/frontDoor1/frontendEndpoints/frontendEndpoint1"
    );
  });

  test("disableHttps and enableHttps post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const scoped = { ...SCOPED, frontendEndpointName: "frontendEndpoint1" };
    await client.disableHttps(scoped);
    await client.enableHttps(scoped, {
      certificateSource: "FrontDoor",
      minimumTlsVersion: "1.2",
      protocolType: "ServerNameIndication",
      frontDoorCertificateSourceParameters: { certificateType: "Dedicated" },
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/disableHttps")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/enableHttps")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}").certificateSource).toBe("FrontDoor");
  });

  test("purgeContent and validateCustomDomain post their bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/purge") ? new Response(null, { status: 200 }) : json(DOMAIN_OUTPUT)
    );
    const client = new OrchidClient({ fetch });
    await client.purgeContent(SCOPED, { contentPaths: ["/pictures/city.png"] });
    const validated = await client.validateCustomDomain(SCOPED, { hostName: "www.contoso.com" });
    expect(validated).toEqual(DOMAIN_OUTPUT);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/city.png"] });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ hostName: "www.contoso.com" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FRONT_DOOR)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFrontDoor(SCOPED)).resolves.toEqual(FRONT_DOOR);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFrontDoors({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listFrontDoors({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFrontDoors({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, unsafe segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/frontDoors")).toThrow(
      "Unsupported protocol"
    );
    const http = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => http.getFrontDoor({ ...SCOPED, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => http.getFrontDoor({ ...SCOPED, resourceGroupName: "../escape" })).toThrow(
      "Unsafe path parameter"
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
      client.listFrontDoors({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("POST /providers/Microsoft.Network/checkFrontDoorNameAvailability");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("front_doors_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FRONT_DOOR));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "front_doors_get");
    if (!tool) {
      throw new Error("front_doors_get tool missing");
    }
    const result = await tool.handler(SCOPED);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FRONT_DOOR));
  });

  test("front_doors_delete validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("front_doors_delete", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("front_doors_delete", SCOPED);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("front_doors_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(FRONT_DOOR_LIST)).fetch }));
    const ok = await server.callTool("front_doors_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(FRONT_DOOR_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

    test("frontend_endpoints_enable_https handler posts the https configuration", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "frontend_endpoints_enable_https");
    if (!tool) {
      throw new Error("frontend_endpoints_enable_https tool missing");
    }
    const result = await tool.handler({
      ...SCOPED,
      frontendEndpointName: "frontendEndpoint1",
      customHttpsConfiguration: {
        certificateSource: "AzureKeyVault",
        minimumTlsVersion: "1.2",
        protocolType: "ServerNameIndication",
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/enableHttps")).toBe(true);
  });

  test("front_doors_validate_custom_domain handler returns the validation output", async () => {
    const { fetch } = mockFetch(() => json(DOMAIN_OUTPUT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("front_doors_validate_custom_domain", {
      ...SCOPED,
      validateCustomDomainInput: { hostName: "www.contoso.com" },
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(DOMAIN_OUTPUT));
  });
});
