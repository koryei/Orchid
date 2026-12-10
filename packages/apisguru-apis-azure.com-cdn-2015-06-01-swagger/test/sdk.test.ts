import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityOutput,
  type Endpoint,
  type FetchLike,
  type Profile,
  type SsoUri,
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

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn",
  name: "cdn",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  tags: { env: "test" },
  properties: { provisioningState: "Succeeded", resourceState: "Active", sku: { name: "Standard" } },
};

const ENDPOINT: Endpoint = {
  id: `${PROFILE.id}/endpoints/www`,
  name: "www",
  type: "Microsoft.Cdn/endpoints",
  location: "westus",
  tags: {},
  properties: {
    hostName: "www.azureedge.net",
    isHttpAllowed: true,
    isHttpsAllowed: true,
    origins: [{ name: "origin1", properties: { hostName: "contoso.example", httpPort: 80 } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
    queryStringCachingBehavior: "IgnoreQueryString",
  },
};

const PATH_FIELDS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  profileName: "cdn",
  endpointName: "www",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    expect(keys).toContain("POST /providers/Microsoft.Cdn/checkNameAvailability");
    expect(keys).toContain("GET /providers/Microsoft.Cdn/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/register/action", display: { provider: "Microsoft Cdn" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Cdn/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("profilesGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = createClient({ fetch });
    const result = await client.profilesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg-1",
      profileName: "cdn/1",
    });
    expect(result).toEqual(PROFILE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg-1/providers/Microsoft.Cdn/profiles/cdn%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
  });

  test("profilesCreate sends PUT with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body = { location: "westus", properties: { sku: { name: "Standard" } } };
    const result = await client.profilesCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "cdn",
      body,
    });
    expect(result).toEqual(PROFILE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("endpointsCreate targets the endpoint collection item path", async () => {
    const { fetch, calls } = mockFetch(() => json(ENDPOINT, 201));
    const client = new OrchidClient({ fetch });
    await client.endpointsCreate({
      ...PATH_FIELDS,
      body: {
        location: "westus",
        properties: { origins: [{ name: "origin1", properties: { hostName: "contoso.example" } }] },
      },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www"
    );
  });

  test("endpointsLoadContent and endpointsPurgeContent POST their bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const load = await client.endpointsLoadContent({
      ...PATH_FIELDS,
      body: { contentPaths: ["/index.html"] },
    });
    const purge = await client.endpointsPurgeContent({
      ...PATH_FIELDS,
      body: { contentPaths: ["/*"] },
    });
    expect(load).toBeUndefined();
    expect(purge).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www/load",
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn/endpoints/www/purge",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ contentPaths: ["/*"] });
  });

  test("profilesDeleteIfExists tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesDeleteIfExists({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "cdn",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nameAvailabilityCheckNameAvailability posts the input object", async () => {
    const output: CheckNameAvailabilityOutput = { NameAvailable: false, Reason: "Name is already in use" };
    const { fetch, calls } = mockFetch(() => json(output));
    const client = new OrchidClient({ fetch });
    const result = await client.nameAvailabilityCheckNameAvailability({
      body: { name: "www", type: "Microsoft.Cdn/Profiles/Endpoints" },
    });
    expect(result).toEqual(output);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Cdn/checkNameAvailability");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "www",
      type: "Microsoft.Cdn/Profiles/Endpoints",
    });
  });

  test("profilesGenerateSsoUri POSTs without a body", async () => {
    const sso: SsoUri = { ssoUriValue: "https://portal.azure.com/sso" };
    const { fetch, calls } = mockFetch(() => json(sso));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesGenerateSsoUri({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "cdn",
      apiVersion: "2015-06-01",
    });
    expect(result).toEqual(sso);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.profilesGet({ subscriptionId: "s", resourceGroupName: "rg", profileName: "cdn" })
    ).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Test": "bad\r\nvalue" } });
    expect(() =>
      client.profilesGet({ subscriptionId: "sub", resourceGroupName: "rg", profileName: "" })
    ).toThrow("Missing required path parameter");
    await expect(
      client.profilesGet({ subscriptionId: "sub", resourceGroupName: "rg", profileName: "cdn" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(29);
    expect(new Set(keys).size).toBe(29);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Cdn/profiles/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("endpoints_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("endpoints_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("endpoints_get", PATH_FIELDS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("profiles_create forwards the validated body and returns serialized data", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("profiles_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "cdn",
      body: { location: "westus", properties: { sku: { name: "Premium" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PROFILE));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { sku: { name: "Premium" } },
    });
    expect(server.listTools()).toHaveLength(29);
  });

  test("endpoints_start handler surfaces an empty 202 body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "endpoints_start");
    if (!tool) {
      throw new Error("endpoints_start tool missing");
    }
    const result = await tool.handler(PATH_FIELDS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("origins_create rejects a body without hostName", async () => {
    const { fetch } = mockFetch(() => json({}, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("origins_create", {
      ...PATH_FIELDS,
      originName: "origin1",
      body: { properties: { httpPort: 80 } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });
});
