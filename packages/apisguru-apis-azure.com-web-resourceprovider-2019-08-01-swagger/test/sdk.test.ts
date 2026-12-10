import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  BILLING_METERS,
  DEPLOYMENT_LOCATIONS,
  GEO_REGIONS,
  HOST_NAME_IDENTIFIERS,
  MOVE_BODY,
  NAME_AVAILABILITY,
  PREMIER_ADD_ON_OFFERS,
  PUBLISHING_USER,
  PUBLISHING_USER_PATH,
  RG,
  RG_BASE,
  SKUS,
  SOURCE_CONTROLS,
  SOURCE_CONTROLS_PATH,
  SOURCE_CONTROL_PATH,
  SOURCE_CONTROL_TYPE,
  SUB_BASE,
  SUB_ID,
  VALIDATE_BODY,
  VALIDATE_RESPONSE,
  VNET_VALIDATION,
} from "./fixtures";

interface Recorded {
  url: URL;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "GetPublishingUser",
      "UpdatePublishingUser",
      "ListSourceControls",
      "GetSourceControl",
      "UpdateSourceControl",
      "ListBillingMeters",
      "CheckNameAvailability",
      "GetSubscriptionDeploymentLocations",
      "ListGeoRegions",
      "ListSiteIdentifiersAssignedToHostName",
      "ListPremierAddOnOffers",
      "ListSkus",
      "VerifyHostingEnvironmentVnet",
      "Move",
      "Validate",
      "ValidateMove",
    ]) {
      expect(SDK_ENDPOINTS.some((entry) => entry.operationId === operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("publishing user get/put hit the provider path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PUBLISHING_USER));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const fetched = await client.getPublishingUser();
    expect(fetched.properties?.publishingUserName).toBe("user@example.com");
    await client.updatePublishingUser(PUBLISHING_USER);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PUBLISHING_USER_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT"]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(PUBLISHING_USER);
  });

  test("source control list/get/update interpolate the source control type", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SOURCE_CONTROLS_PATH ? json(SOURCE_CONTROLS) : json(SOURCE_CONTROLS.value[0])
    );
    const client = createClient({ fetch });
    const list = await client.listSourceControls();
    expect(list.value).toHaveLength(1);
    const token = await client.getSourceControl({ sourceControlType: SOURCE_CONTROL_TYPE });
    expect(token.name).toBe(SOURCE_CONTROL_TYPE);
    await client.updateSourceControl({ sourceControlType: SOURCE_CONTROL_TYPE }, token);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SOURCE_CONTROLS_PATH,
      SOURCE_CONTROL_PATH,
      SOURCE_CONTROL_PATH,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
  });

  test("listBillingMeters and listGeoRegions forward query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/billingMeters") ? json(BILLING_METERS) : json(GEO_REGIONS)
    );
    const client = new OrchidClient({ fetch });
    const meters = await client.listBillingMeters({
      subscriptionId: SUB_ID,
      billingLocation: "West US",
      osType: "Windows",
    });
    expect(meters.value[0]?.properties?.osType).toBe("Windows");
    const regions = await client.listGeoRegions({
      subscriptionId: SUB_ID,
      sku: "Premium",
      linuxWorkersEnabled: true,
      xenonWorkersEnabled: false,
      linuxDynamicWorkersEnabled: true,
    });
    expect(regions.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(`${SUB_BASE}/billingMeters`);
    expect(calls[0]?.url.searchParams.get("billingLocation")).toBe("West US");
    expect(calls[1]?.url.searchParams.get("sku")).toBe("Premium");
    expect(calls[1]?.url.searchParams.get("linuxWorkersEnabled")).toBe("true");
    expect(calls[1]?.url.searchParams.get("xenonWorkersEnabled")).toBe("false");
  });

  test("subscription scoped POST and GET operations reach their routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/checknameavailability")) return json(NAME_AVAILABILITY);
      if (url.pathname.endsWith("/deploymentLocations")) return json(DEPLOYMENT_LOCATIONS);
      if (url.pathname.endsWith("/listSitesAssignedToHostName")) return json(HOST_NAME_IDENTIFIERS);
      if (url.pathname.endsWith("/premieraddonoffers")) return json(PREMIER_ADD_ON_OFFERS);
      if (url.pathname.endsWith("/verifyHostingEnvironmentVnet")) return json(VNET_VALIDATION);
      return json(SKUS);
    });
    const client = new OrchidClient({ fetch });
    const availability = await client.checkNameAvailability(SUB_ID, { name: "app1", type: "Site" });
    expect(availability.reason).toBe("AlreadyExists");
    const locations = await client.getSubscriptionDeploymentLocations(SUB_ID);
    expect(locations.hostingEnvironmentDeploymentInfos?.[0]?.name).toBe("ase-1");
    const identifiers = await client.listSiteIdentifiersAssignedToHostName(SUB_ID, { name: "app1" });
    expect(identifiers.value[0]?.properties?.id).toContain("sites/app1");
    const offers = await client.listPremierAddOnOffers(SUB_ID);
    expect(offers.value[0]?.properties?.vendor).toBe("vendor");
    const skus = await client.listSkus(SUB_ID);
    expect(skus.skus?.[0]?.name).toBe("S1");
    const vnet = await client.verifyHostingEnvironmentVnet(SUB_ID, {
      properties: { vnetName: "vnet", vnetSubnetName: "subnet" },
    });
    expect(vnet.properties?.failed).toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET", "POST", "GET", "GET", "POST"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("resource group scoped operations interpolate the resource group", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/providers/Microsoft.Web/validate")
        ? json(VALIDATE_RESPONSE)
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.move({ subscriptionId: SUB_ID, resourceGroupName: RG }, MOVE_BODY);
    const validation = await client.validate(
      { subscriptionId: SUB_ID, resourceGroupName: RG },
      VALIDATE_BODY
    );
    expect(validation.status).toBe("Success");
    await client.validateMove({ subscriptionId: SUB_ID, resourceGroupName: RG }, MOVE_BODY);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${RG_BASE}/moveResources`,
      `${RG_BASE}/providers/Microsoft.Web/validate`,
      `${RG_BASE}/validateMoveResources`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(SKUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSkus(SUB_ID)).resolves.toEqual(SKUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSourceControls().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPublishingUser()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSkus(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(PUBLISHING_USER_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const { fetch } = mockFetch(() => json(SKUS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.listSkus(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.listSkus(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_publishing_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PUBLISHING_USER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_publishing_user");
    if (!tool) {
      throw new Error("get_publishing_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PUBLISHING_USER));
  });

  test("get_source_control validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_source_control", { sourceControlType: "../escape" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_source_control", { sourceControlType: SOURCE_CONTROL_TYPE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("move and validate handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/validate") ? json(VALIDATE_RESPONSE) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const moved = await server.callTool("move", { subscriptionId: SUB_ID, resourceGroupName: RG, body: MOVE_BODY });
    expect(moved.isError).toBeUndefined();
    const validated = await server.callTool("validate", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      body: VALIDATE_BODY,
    });
    expect(validated.isError).toBeUndefined();
    expect(JSON.parse(validated.content[0]?.text ?? "{}").status).toBe("Success");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("query-parameter tools reach their endpoints through MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/billingMeters") ? json(BILLING_METERS) : json(GEO_REGIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const meters = await server.callTool("list_billing_meters", { subscriptionId: SUB_ID, osType: "Linux" });
    expect(meters.isError).toBeUndefined();
    const regions = await server.callTool("list_geo_regions", { subscriptionId: SUB_ID, sku: "Free" });
    expect(regions.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("osType")).toBe("Linux");
    expect(calls[1]?.url.searchParams.get("sku")).toBe("Free");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
