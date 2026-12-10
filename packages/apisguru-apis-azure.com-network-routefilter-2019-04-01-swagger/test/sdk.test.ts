import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, RouteFiltersClient, SDK_ENDPOINTS, createClient } from "../src/client";
import type { FetchLike } from "../src/client";
import { MCP_TOOLS, createTools } from "../src/mcp";

interface Recorded {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

interface Route {
  method: string;
  pathname: string;
  status: number;
  payload: unknown;
}

const recorded: Recorded[] = [];
let routes: Route[] = [];

const mockFetch: FetchLike = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const request = new Request(url, init);
  const parsed = new URL(url);
  const body = init?.body === undefined ? undefined : String(init.body);
  recorded.push({
    method: request.method,
    url,
    headers: Object.fromEntries(request.headers.entries()),
    body,
  });
  const match = routes.find((r) => r.method === request.method && r.pathname === parsed.pathname);
  if (!match) {
    return new Response(JSON.stringify({ error: { message: "not found" } }), {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  }
  const text = match.payload === undefined ? "" : JSON.stringify(match.payload);
  return new Response(text, {
    status: match.status,
    headers: { "content-type": "application/json", "x-ms-request-id": "req-mock-1" },
  });
};

const SUB = "subid";
const RG = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";
const FILTER_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters/${FILTER}`;
const RULE_PATH = `${FILTER_PATH}/routeFilterRules/${RULE}`;
const FILTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const RULE_TEMPLATE = `${FILTER_TEMPLATE}/routeFilterRules/{ruleName}`;

const filterPayload = {
  id: FILTER_PATH,
  name: FILTER,
  type: "Microsoft.Network/routeFilters",
  location: "West US",
  tags: { key1: "value1" },
  properties: { provisioningState: "Succeeded", rules: [] },
};

const rulePayload = {
  id: RULE_PATH,
  name: RULE,
  properties: {
    access: "Allow",
    communities: ["12076:5030"],
    routeFilterRuleType: "Community",
    provisioningState: "Succeeded",
  },
};

let client: RouteFiltersClient;

beforeEach(() => {
  recorded.length = 0;
  routes = [];
  client = createClient({ accessToken: "test-token", fetch: mockFetch });
});

afterEach(() => {
  recorded.length = 0;
  routes = [];
});

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${FILTER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${RULE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${RULE_TEMPLATE}`);
  });

  test("every endpoint has a non-empty operationId", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("RouteFiltersClient HTTP behavior", () => {
  test("listRouteFilters sends GET with api-version and bearer auth", async () => {
    routes.push({
      method: "GET",
      pathname: `/subscriptions/${SUB}/providers/Microsoft.Network/routeFilters`,
      status: 200,
      payload: { value: [filterPayload] },
    });
    const result = await client.listRouteFilters(SUB);
    expect(result.value?.[0]?.name).toBe(FILTER);
    const call = recorded[0]!;
    expect(call.method).toBe("GET");
    expect(call.headers["authorization"]).toBe("Bearer test-token");
    const url = new URL(call.url);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("listRouteFiltersByResourceGroup hits the resource group scope", async () => {
    routes.push({
      method: "GET",
      pathname: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters`,
      status: 200,
      payload: { value: [filterPayload], nextLink: "https://next" },
    });
    const result = await client.listRouteFiltersByResourceGroup(SUB, RG);
    expect(result.nextLink).toBe("https://next");
    expect(new URL(recorded[0]!.url).pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("getRouteFilter forwards the $expand query parameter", async () => {
    routes.push({ method: "GET", pathname: FILTER_PATH, status: 200, payload: filterPayload });
    const result = await client.getRouteFilter(SUB, RG, FILTER, "peerings");
    expect(result.location).toBe("West US");
    expect(new URL(recorded[0]!.url).searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter sends a JSON PUT body", async () => {
    routes.push({ method: "PUT", pathname: FILTER_PATH, status: 200, payload: filterPayload });
    const body = { location: "West US", tags: { env: "test" } };
    const result = await client.createOrUpdateRouteFilter(SUB, RG, FILTER, body);
    expect(result.name).toBe(FILTER);
    const call = recorded[0]!;
    expect(call.method).toBe("PUT");
    expect(call.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("updateRouteFilter issues PATCH with the patch payload", async () => {
    routes.push({ method: "PATCH", pathname: FILTER_PATH, status: 200, payload: filterPayload });
    await client.updateRouteFilter(SUB, RG, FILTER, { tags: { a: "b" } });
    expect(recorded[0]!.method).toBe("PATCH");
    expect(JSON.parse(recorded[0]!.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("deleteRouteFilter resolves to undefined on a 204 response", async () => {
    routes.push({ method: "DELETE", pathname: FILTER_PATH, status: 204, payload: undefined });
    const result = await client.deleteRouteFilter(SUB, RG, FILTER);
    expect(result).toBeUndefined();
    expect(recorded[0]!.method).toBe("DELETE");
  });

  test("throws ApiError with status and request id on failure", async () => {
    routes.push({
      method: "GET",
      pathname: FILTER_PATH,
      status: 404,
      payload: { error: { message: "missing" } },
    });
    let caught: unknown;
    try {
      await client.getRouteFilter(SUB, RG, FILTER);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.requestId).toBe("req-mock-1");
    expect(apiError.body).toContain("missing");
  });

  test("encodes path segments so injected separators stay in one segment", async () => {
    const hostile = "rg/../other";
    const expectedPath = `/subscriptions/${SUB}/resourceGroups/rg%2F..%2Fother/providers/Microsoft.Network/routeFilters`;
    routes.push({ method: "GET", pathname: expectedPath, status: 200, payload: { value: [] } });
    await client.listRouteFiltersByResourceGroup(SUB, hostile);
    const sent = new URL(recorded[0]!.url).pathname;
    expect(sent).toBe(expectedPath);
    expect(sent).not.toContain("/other/providers");
  });
});

describe("RouteFilterRules SDK methods", () => {
  test("listRouteFilterRules returns the rules collection", async () => {
    routes.push({
      method: "GET",
      pathname: `${FILTER_PATH}/routeFilterRules`,
      status: 200,
      payload: { value: [rulePayload] },
    });
    const result = await client.listRouteFilterRules(SUB, RG, FILTER);
    expect(result.value?.[0]?.name).toBe(RULE);
  });

  test("getRouteFilterRule targets the rule path", async () => {
    routes.push({ method: "GET", pathname: RULE_PATH, status: 200, payload: rulePayload });
    const result = await client.getRouteFilterRule(SUB, RG, FILTER, RULE);
    expect(result.properties?.access).toBe("Allow");
    expect(new URL(recorded[0]!.url).pathname).toBe(RULE_PATH);
  });

  test("createOrUpdateRouteFilterRule sends the rule body", async () => {
    routes.push({ method: "PUT", pathname: RULE_PATH, status: 201, payload: rulePayload });
    const body = {
      location: "West US",
      properties: {
        access: "Deny" as const,
        communities: ["12076:5040"],
        routeFilterRuleType: "Community" as const,
      },
    };
    await client.createOrUpdateRouteFilterRule(SUB, RG, FILTER, RULE, body);
    expect(recorded[0]!.method).toBe("PUT");
    expect(JSON.parse(recorded[0]!.body ?? "{}").properties.access).toBe("Deny");
  });

  test("updateRouteFilterRule patches and deleteRouteFilterRule deletes", async () => {
    routes.push({ method: "PATCH", pathname: RULE_PATH, status: 200, payload: rulePayload });
    routes.push({ method: "DELETE", pathname: RULE_PATH, status: 200, payload: undefined });
    await client.updateRouteFilterRule(SUB, RG, FILTER, RULE, { properties: { access: "Allow" } });
    await client.deleteRouteFilterRule(SUB, RG, FILTER, RULE);
    expect(recorded.map((r) => r.method)).toEqual(["PATCH", "DELETE"]);
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes one tool per OpenAPI endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(11);
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(keys.size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("schemas reject unknown properties and missing required fields", () => {
    const getTool = MCP_TOOLS.find((t) => t.name === "route_filters_get");
    expect(getTool).toBeDefined();
    expect(
      getTool!.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", routeFilterName: "f" }).success
    ).toBe(true);
    expect(getTool!.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r" }).success).toBe(false);
    expect(
      getTool!.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "r",
        routeFilterName: "f",
        extra: true,
      }).success
    ).toBe(false);
  });

  test("handler is wired to the SDK client and performs the HTTP call", async () => {
    const tools = createTools(client);
    routes.push({ method: "GET", pathname: FILTER_PATH, status: 200, payload: filterPayload });
    const getTool = tools.find((t) => t.name === "route_filters_get")!;
    const result = await getTool.handler({ subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER });
    expect((result as { name?: string }).name).toBe(FILTER);
    expect(recorded[0]!.method).toBe("GET");
  });

  test("rule create handler forwards the validated body", async () => {
    const tools = createTools(client);
    routes.push({ method: "PUT", pathname: RULE_PATH, status: 200, payload: rulePayload });
    const tool = tools.find((t) => t.name === "route_filter_rules_create_or_update")!;
    await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: {
        properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      },
    });
    expect(recorded[0]!.method).toBe("PUT");
    expect(JSON.parse(recorded[0]!.body ?? "{}").properties.access).toBe("Allow");
  });

  test("handler rejects invalid input before any HTTP call", async () => {
    const tools = createTools(client);
    const tool = tools.find((t) => t.name === "route_filters_list")!;
    await expect(tool.handler({ subscriptionId: "" })).rejects.toThrow();
    expect(recorded.length).toBe(0);
  });
});
