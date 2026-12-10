import { describe, expect, it } from "bun:test";
import {
  API_VERSION,
  DEFAULT_BASE_URL,
  MCP_TOOLS,
  OrchidApiError,
  SDK_ENDPOINTS,
  ServiceTagsClient,
  createClient,
  createMcpServer,
} from "../src/index";
import type { FetchLike } from "../src/index";

const SUBSCRIPTION_ID = "sub-1234";
const LOCATION = "westcentralus";
const LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/locations/${LOCATION}/serviceTags`;

const SAMPLE_PAYLOAD = {
  changeNumber: "63",
  cloud: "Public",
  id: "/subscriptions/subId/providers/Microsoft.Network/serviceTags/public",
  name: "public",
  type: "Microsoft.Network/serviceTags",
  values: [
    {
      id: "ApiManagement",
      name: "ApiManagement",
      properties: {
        addressPrefixes: ["13.64.39.16/32", "40.74.146.80/31"],
        changeNumber: "7",
        region: "",
        systemService: "AzureApiManagement",
      },
    },
  ],
};

interface RecordedCall {
  url: string;
  init: RequestInit | undefined;
}

function mockFetch(status: number, body: string): { fetchImpl: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: input, init });
    return new Response(body, {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetchImpl, calls };
}

describe("SDK_ENDPOINTS", () => {
  it("covers the OpenAPI ServiceTags_List operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags",
      operationId: "ServiceTags_List",
    });
  });
});

describe("ServiceTagsClient", () => {
  it("builds the spec path from subscription and location segments", () => {
    expect(ServiceTagsClient.listServiceTagsPath(SUBSCRIPTION_ID, LOCATION)).toBe(LIST_PATH);
  });

  it("rejects empty path parameters", () => {
    expect(() => ServiceTagsClient.listServiceTagsPath("", LOCATION)).toThrow(TypeError);
  });

  it("lists service tags against a mock HTTP server", async () => {
    const { fetchImpl, calls } = mockFetch(200, JSON.stringify(SAMPLE_PAYLOAD));
    const client = createClient({ fetch: fetchImpl, accessToken: "token-value" });
    const result = await client.listServiceTags({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });

    expect(result.cloud).toBe("Public");
    expect(result.values?.[0]?.properties?.addressPrefixes).toEqual(["13.64.39.16/32", "40.74.146.80/31"]);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(String(call?.url));
    expect(url.origin).toBe(DEFAULT_BASE_URL);
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.init?.method).toBe("GET");
    const headers = call?.init?.headers as Headers;
    expect(headers.get("authorization")).toBe("Bearer token-value");
    expect(headers.get("accept")).toBe("application/json");
  });

  it("honours a custom base url, api version and abort signal", async () => {
    const { fetchImpl, calls } = mockFetch(200, JSON.stringify(SAMPLE_PAYLOAD));
    const controller = new AbortController();
    const client = new ServiceTagsClient({
      baseUrl: "http://127.0.0.1:8080/",
      apiVersion: "2020-01-01",
      fetch: fetchImpl,
    });
    await client.listServiceTags({
      subscriptionId: SUBSCRIPTION_ID,
      location: LOCATION,
      abortSignal: controller.signal,
    });
    const call = calls[0];
    const url = new URL(String(call?.url));
    expect(url.origin).toBe("http://127.0.0.1:8080");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(call?.init?.signal).toBe(controller.signal);
  });

  it("throws OrchidApiError on a non-2xx response", async () => {
    const { fetchImpl } = mockFetch(429, '{"error":"rate limited"}');
    const client = createClient({ fetch: fetchImpl });
    const failure = client.listServiceTags({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    await expect(failure).rejects.toBeInstanceOf(OrchidApiError);
    try {
      await failure;
    } catch (error) {
      const apiError = error as OrchidApiError;
      expect(apiError.status).toBe(429);
      expect(apiError.body).toContain("rate limited");
    }
  });

  it("returns an empty object for an empty success body", async () => {
    const { fetchImpl } = mockFetch(200, "");
    const client = createClient({ fetch: fetchImpl });
    const result = await client.listServiceTags({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result).toEqual({});
  });
});

describe("MCP_TOOLS", () => {
  it("exposes one tool per OpenAPI endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("service_tags_list");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags"
    );
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION_ID, location: LOCATION, extra: 1 }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ subscriptionId: "", location: LOCATION }).success).toBe(false);
    expect(typeof tool?.handler).toBe("function");
  });

  it("executes the tool handler through a mock HTTP server", async () => {
    const { fetchImpl, calls } = mockFetch(200, JSON.stringify(SAMPLE_PAYLOAD));
    const server = createMcpServer({ fetch: fetchImpl });
    const result = await server.callTool("service_tags_list", { subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.structuredContent?.name).toBe("public");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(LIST_PATH);
  });

  it("reports handler failures as error content", async () => {
    const { fetchImpl } = mockFetch(500, '{"error":"boom"}');
    const server = createMcpServer({ fetch: fetchImpl });
    const result = await server.callTool("service_tags_list", { subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  it("reports unknown tools as error content", async () => {
    const server = createMcpServer({ fetch: mockFetch(200, "{}").fetchImpl });
    const result = await server.callTool("does_not_exist", { subscriptionId: SUBSCRIPTION_ID, location: LOCATION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unknown tool");
  });
});
