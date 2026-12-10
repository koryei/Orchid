import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CUSTOM_DOMAIN,
  CUSTOM_DOMAIN_LIST,
  CUSTOM_DOMAIN_PARAMS,
  CUSTOM_DOMAIN_PATH,
  CUSTOM_DOMAIN_TEMPLATE,
  EDGE_NODES,
  ENDPOINT,
  ENDPOINT_LIST,
  ENDPOINT_PARAMS,
  ENDPOINT_PATH,
  ENDPOINT_TEMPLATE,
  ENDPOINTS_TEMPLATE,
  NAME_AVAILABILITY,
  OPERATIONS,
  ORIGIN,
  ORIGIN_LIST,
  ORIGIN_PARAMS,
  ORIGIN_PATH,
  ORIGIN_TEMPLATE,
  ORIGINS_TEMPLATE,
  PROFILE,
  PROFILE_LIST,
  PROFILE_PARAMS,
  PROFILE_PATH,
  PROFILE_TEMPLATE,
  PROFILES_TEMPLATE,
  RESOURCE_USAGE_LIST,
  SSO_URI,
  SUB_PATH,
  SUB_PARAMS,
  SUB_TEMPLATE,
  SUPPORTED_OPTIMIZATION_TYPES,
  VALIDATE_CUSTOM_DOMAIN,
  VALIDATE_PROBE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const EXPECTED_ENDPOINTS = [
  "POST /providers/Microsoft.Cdn/checkNameAvailability",
  "GET /providers/Microsoft.Cdn/edgenodes",
  "GET /providers/Microsoft.Cdn/operations",
  `POST ${SUB_TEMPLATE}/providers/Microsoft.Cdn/checkNameAvailability`,
  `POST ${SUB_TEMPLATE}/providers/Microsoft.Cdn/checkResourceUsage`,
  `GET ${SUB_TEMPLATE}/providers/Microsoft.Cdn/profiles`,
  `POST ${SUB_TEMPLATE}/providers/Microsoft.Cdn/validateProbe`,
  `GET ${PROFILES_TEMPLATE}`,
  `DELETE ${PROFILE_TEMPLATE}`,
  `GET ${PROFILE_TEMPLATE}`,
  `PATCH ${PROFILE_TEMPLATE}`,
  `PUT ${PROFILE_TEMPLATE}`,
  `POST ${PROFILE_TEMPLATE}/checkResourceUsage`,
  `GET ${ENDPOINTS_TEMPLATE}`,
  `DELETE ${ENDPOINT_TEMPLATE}`,
  `GET ${ENDPOINT_TEMPLATE}`,
  `PATCH ${ENDPOINT_TEMPLATE}`,
  `PUT ${ENDPOINT_TEMPLATE}`,
  `POST ${ENDPOINT_TEMPLATE}/checkResourceUsage`,
  `GET ${ENDPOINT_TEMPLATE}/customDomains`,
  `DELETE ${CUSTOM_DOMAIN_TEMPLATE}`,
  `GET ${CUSTOM_DOMAIN_TEMPLATE}`,
  `PUT ${CUSTOM_DOMAIN_TEMPLATE}`,
  `POST ${CUSTOM_DOMAIN_TEMPLATE}/disableCustomHttps`,
  `POST ${CUSTOM_DOMAIN_TEMPLATE}/enableCustomHttps`,
  `POST ${ENDPOINT_TEMPLATE}/load`,
  `GET ${ORIGINS_TEMPLATE}`,
  `GET ${ORIGIN_TEMPLATE}`,
  `PATCH ${ORIGIN_TEMPLATE}`,
  `POST ${ENDPOINT_TEMPLATE}/purge`,
  `POST ${ENDPOINT_TEMPLATE}/start`,
  `POST ${ENDPOINT_TEMPLATE}/stop`,
  `POST ${ENDPOINT_TEMPLATE}/validateCustomDomain`,
  `POST ${PROFILE_TEMPLATE}/generateSsoUri`,
  `POST ${PROFILE_TEMPLATE}/getSupportedOptimizationTypes`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("profilesListByResourceGroup sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.profilesListByResourceGroup(PROFILE_PARAMS);
    expect(result).toEqual(PROFILE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PROFILES_PATH_OF(PROFILE_PARAMS));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-04-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("profilesGet interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.profilesGet({ ...PROFILE_PARAMS, profileName: "profile one" });
    expect(result).toEqual(PROFILE);
    expect(calls[0]?.url.pathname.endsWith("/profiles/profile%20one")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("profilesCreate PUTs the JSON body and profilesUpdate PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesCreate(PROFILE_PARAMS, PROFILE);
    await client.profilesUpdate(PROFILE_PARAMS, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PROFILE);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("endpointsGet and endpointsListByProfile hit their nested paths", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname === ENDPOINTS_OF() ? json(ENDPOINT_LIST) : json(ENDPOINT)));
    const client = new OrchidClient({ fetch });
    const list = await client.endpointsListByProfile(PROFILE_PARAMS);
    const one = await client.endpointsGet(ENDPOINT_PARAMS);
    expect(list).toEqual(ENDPOINT_LIST);
    expect(one).toEqual(ENDPOINT);
    expect(calls[0]?.url.pathname).toBe(ENDPOINTS_OF());
    expect(calls[1]?.url.pathname).toBe(ENDPOINT_PATH);
  });

  test("customDomainsGet and customDomainsListByEndpoint return custom domain payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === CUSTOM_DOMAINS_OF() ? json(CUSTOM_DOMAIN_LIST) : json(CUSTOM_DOMAIN)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.customDomainsListByEndpoint(ENDPOINT_PARAMS);
    const one = await client.customDomainsGet(CUSTOM_DOMAIN_PARAMS);
    expect(list).toEqual(CUSTOM_DOMAIN_LIST);
    expect(one).toEqual(CUSTOM_DOMAIN);
    expect(calls[1]?.url.pathname).toBe(CUSTOM_DOMAIN_PATH);
  });

  test("originsGet returns the origin contract", async () => {
    const { fetch, calls } = mockFetch(() => json(ORIGIN));
    const client = new OrchidClient({ fetch });
    const result = await client.originsGet(ORIGIN_PARAMS);
    expect(result.properties?.hostName).toBe("www.example.test");
    expect(calls[0]?.url.pathname).toBe(ORIGIN_PATH);
  });

  test("originsUpdate PATCHes the origin body", async () => {
    const { fetch, calls } = mockFetch(() => json(ORIGIN, 202));
    const client = new OrchidClient({ fetch });
    await client.originsUpdate(ORIGIN_PARAMS, { properties: { httpPort: 8080 } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { httpPort: 8080 } });
  });

  test("endpointsPurgeContent posts content paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.endpointsPurgeContent(ENDPOINT_PARAMS, { contentPaths: ["/pictures/city.png"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${ENDPOINT_PATH}/purge`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/city.png"] });
  });

  test("resource usage, edge nodes, operations, sso uri and optimization types return typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/checkResourceUsage")) return json(RESOURCE_USAGE_LIST);
      if (url.pathname.endsWith("/edgenodes")) return json(EDGE_NODES);
      if (url.pathname.endsWith("/operations")) return json(OPERATIONS);
      if (url.pathname.endsWith("/generateSsoUri")) return json(SSO_URI);
      return json(SUPPORTED_OPTIMIZATION_TYPES);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.resourceUsageList(SUB_PARAMS)).toEqual(RESOURCE_USAGE_LIST);
    expect(await client.edgeNodesList()).toEqual(EDGE_NODES);
    expect(await client.operationsList()).toEqual(OPERATIONS);
    expect(await client.profilesGenerateSsoUri(PROFILE_PARAMS)).toEqual(SSO_URI);
    expect(await client.profilesListSupportedOptimizationTypes(PROFILE_PARAMS)).toEqual(
      SUPPORTED_OPTIMIZATION_TYPES
    );
    expect(calls[0]?.url.pathname).toBe(`${SUB_PATH}/providers/Microsoft.Cdn/checkResourceUsage`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("checkNameAvailability, validateProbe and validateCustomDomain post their bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/checkNameAvailability")) return json(NAME_AVAILABILITY);
      if (url.pathname.endsWith("/validateProbe")) return json(VALIDATE_PROBE);
      return json(VALIDATE_CUSTOM_DOMAIN);
    });
    const client = new OrchidClient({ fetch });
    expect(
      await client.checkNameAvailability({ name: "cdn1", type: "Microsoft.Cdn/Profiles/Endpoints" })
    ).toEqual(NAME_AVAILABILITY);
    expect(await client.validateProbe(SUB_PARAMS, { probeURL: "/image" })).toEqual(VALIDATE_PROBE);
    expect(await client.endpointsValidateCustomDomain(ENDPOINT_PARAMS, { hostName: "www.orchid.net" })).toEqual(
      VALIDATE_CUSTOM_DOMAIN
    );
    expect(calls).toHaveLength(3);
    expect(calls[1]?.url.pathname).toBe(`${SUB_PATH}/providers/Microsoft.Cdn/validateProbe`);
    expect(calls[2]?.url.pathname).toBe(`${ENDPOINT_PATH}/validateCustomDomain`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.profilesGet(PROFILE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.profilesDelete(PROFILE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 202 Accepted response with no body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.endpointsStart(ENDPOINT_PARAMS)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Cdn", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.profilesGet(PROFILE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("profiles_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PROFILE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "profiles_list_by_resource_group");
    if (!tool) {
      throw new Error("profiles_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: PROFILE_PARAMS.subscriptionId, resourceGroupName: PROFILE_PARAMS.resourceGroupName });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROFILE_LIST));
  });

  test("profiles_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { ...PROFILE_PARAMS, profileName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_get", PROFILE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("endpoints_purge_content forwards content paths to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("endpoints_purge_content", {
      ...ENDPOINT_PARAMS,
      contentPaths: ["/pictures/*"],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${ENDPOINT_PATH}/purge`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/*"] });
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

function PROFILES_PATH_OF(params: { subscriptionId: string; resourceGroupName: string }): string {
  return `/subscriptions/${params.subscriptionId}/resourceGroups/${params.resourceGroupName}/providers/Microsoft.Cdn/profiles`;
}

function ENDPOINTS_OF(): string {
  return `${PROFILE_PATH}/endpoints`;
}

function CUSTOM_DOMAINS_OF(): string {
  return `${ENDPOINT_PATH}/customDomains`;
}
