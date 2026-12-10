import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VMInsightsOnboardingStatus,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const RESOURCE_URI =
  "/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87/resourceGroups/vm-resource-group/providers/Microsoft.Compute/virtualMachines/ubuntu-vm";

const STATUS_PAYLOAD = {
  id: `${RESOURCE_URI}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`,
  name: "default",
  type: "Microsoft.Insights/vmInsightsOnboardingStatuses",
  properties: {
    data: [
      {
        workspace: {
          id: "/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87/resourcegroups/monitoring/providers/microsoft.operationalinsights/workspaces/vm-monitoring",
          location: "eastus",
          properties: { customerId: "c7f8f44d-d8ee-4b79-9d9a-4d8a1f2a112a" },
        },
      },
    ],
    dataStatus: "present",
    onboardingStatus: "onboarded",
    resourceId: RESOURCE_URI,
  },
} satisfies VMInsightsOnboardingStatus;

describe("SDK endpoint manifest", () => {
  test("covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/{resourceUri}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default"
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("VMInsights_GetOnboardingStatus");
  });
});

describe("OrchidClient", () => {
  test("getOnboardingStatus sends api-version and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getOnboardingStatus(RESOURCE_URI);
    expect(result.properties?.onboardingStatus).toBe("onboarded");
    expect(result.properties?.dataStatus).toBe("present");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `${RESOURCE_URI}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-27-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOnboardingStatus honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_PAYLOAD));
    const client = createClient({ fetch });
    await client.getOnboardingStatus(RESOURCE_URI, { apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getOnboardingStatus supports subscription and resource group scopes", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.getOnboardingStatus("/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87");
    await client.getOnboardingStatus(
      "/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87/resourceGroups/resource-group-with-vms"
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/3d51de47-8d1c-4d24-b42f-bcae075dfa87/resourceGroups/resource-group-with-vms/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(STATUS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOnboardingStatus(RESOURCE_URI)).resolves.toEqual(STATUS_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOnboardingStatus(RESOURCE_URI).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("Unavailable");
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getOnboardingStatus(RESOURCE_URI)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getOnboardingStatus(RESOURCE_URI)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and traversal in resourceUri", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getOnboardingStatus("/subscriptions/../../etc")).toThrow("Unsafe path parameter");
    expect(() => client.getOnboardingStatus("")).toThrow("resourceUri must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("onboarding status handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vm_insights_get_onboarding_status");
    if (!tool) {
      throw new Error("vm_insights_get_onboarding_status tool missing");
    }
    const result = await tool.handler({ resourceUri: RESOURCE_URI });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(STATUS_PAYLOAD));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOURCE_URI}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`
    );
  });

  test("handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("vm_insights_get_onboarding_status", { resourceUri: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("vm_insights_get_onboarding_status", { resourceUri: RESOURCE_URI });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("2018-11-27-preview");
  });
});
