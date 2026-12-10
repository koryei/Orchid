import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  COMPONENT_PARAMS,
  ERROR_BODY,
  PRICING_PLAN,
  PRICING_PLAN_PATH,
  PRICING_PLAN_TEMPLATE,
  RG,
  RESOURCE_NAME,
  SUB_ID,
  UPDATE_BODY,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(3);
    expect(keys).toEqual([
      `GET ${PRICING_PLAN_TEMPLATE}`,
      `PATCH ${PRICING_PLAN_TEMPLATE}`,
      `PUT ${PRICING_PLAN_TEMPLATE}`,
    ]);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(ids).toEqual([
      "ComponentCurrentPricingPlan_Get",
      "ComponentCurrentPricingPlan_Update",
      "ComponentCurrentPricingPlan_CreateAndUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("componentCurrentPricingPlanGet hits the pricing plan path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING_PLAN));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.componentCurrentPricingPlanGet(COMPONENT_PARAMS);
    expect(result).toEqual(PRICING_PLAN);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PRICING_PLAN_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("componentCurrentPricingPlanUpdate sends PATCH with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING_PLAN));
    const client = createClient({ fetch });
    const result = await client.componentCurrentPricingPlanUpdate(COMPONENT_PARAMS, UPDATE_BODY);
    expect(result.properties?.cap).toBe(500);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("componentCurrentPricingPlanCreateAndUpdate sends PUT and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING_PLAN, 200));
    const client = new OrchidClient({ fetch });
    await client.componentCurrentPricingPlanCreateAndUpdate(COMPONENT_PARAMS, UPDATE_BODY, {
      apiVersion: "2017-10-01-preview",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PRICING_PLAN)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.componentCurrentPricingPlanGet(COMPONENT_PARAMS)).resolves.toEqual(PRICING_PLAN);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.componentCurrentPricingPlanGet(COMPONENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.componentCurrentPricingPlanGet(COMPONENT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(PRICING_PLAN_TEMPLATE, {
        subscriptionId: SUB_ID,
        resourceGroupName: RG,
        resourceName: "../evil",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(PRICING_PLAN_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PRICING_PLAN));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.componentCurrentPricingPlanGet(COMPONENT_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("component_current_pricing_plan_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PRICING_PLAN));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "component_current_pricing_plan_get");
    if (!tool) {
      throw new Error("component_current_pricing_plan_get tool missing");
    }
    const result = await tool.handler(COMPONENT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRICING_PLAN));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("component_current_pricing_plan_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      resourceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("component_current_pricing_plan_get", COMPONENT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update and create-and-update handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING_PLAN));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("component_current_pricing_plan_update", {
      ...COMPONENT_PARAMS,
      body: UPDATE_BODY,
    });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(patched.content[0]?.text ?? "{}").name).toBe("current");
    const replaced = await server.callTool("component_current_pricing_plan_create_and_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      resourceName: RESOURCE_NAME,
      body: { properties: { planType: "Basic" } },
    });
    expect(replaced.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
