import { describe, expect, test } from "bun:test";
import {
  AiGatewayClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type AiGatewayResource,
  type ClientOptions,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer, GetAiGatewayInput, UpdateAiGatewayInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

const GATEWAY: AiGatewayResource = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/aigateways/gw-1",
  name: "gw-1",
  type: "Microsoft.ApiManagement/aigateways",
  location: "westus2",
  tags: { env: "test" },
  properties: {
    provisioningState: "Succeeded",
    frontend: { defaultHostname: "gw-1.hosted.ai.azure.com" },
    backend: {
      subnet: {
        id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworks/vnet-1/subnets/snet-1",
      },
    },
  },
};

const SUB = "00000000-0000-0000-0000-000000000000";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every spec operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("AiGatewayClient", () => {
  test("lists provider operations with the api-version query parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.ApiManagement/aigateways/read" }] })]);
    const client = createClient({ fetch: mock.fetch, token: "tok" });
    const result = await client.listOperations();

    expect(result.value?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2026-09-01-preview");
    expect(call?.headers["authorization"]).toBe("Bearer tok");
  });

  test("lists gateways by subscription", async () => {
    const mock = makeFetch([jsonResponse({ value: [GATEWAY], nextLink: "https://next" })]);
    const client = new AiGatewayClient({ fetch: mock.fetch });
    const result = await client.listBySubscription(SUB);

    expect(result.value[0]?.name).toBe("gw-1");
    expect(result.nextLink).toBe("https://next");
    expect(mock.calls[0]?.url).toContain(`/subscriptions/${SUB}/providers/Microsoft.ApiManagement/aigateways`);
  });

  test("lists gateways by resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup(SUB, "rg-1");

    expect(result.value).toEqual([]);
    expect(mock.calls[0]?.url).toContain(
      `/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.ApiManagement/aigateways`,
    );
  });

  test("gets a single gateway and parses its properties", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.get(SUB, "rg-1", "gw-1");

    expect(result.properties.frontend?.defaultHostname).toBe("gw-1.hosted.ai.azure.com");
    expect(result.properties.backend?.subnet?.id).toContain("/subnets/snet-1");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/");
    expect(mock.calls[0]?.url).toEndWith("/aigateways/gw-1?api-version=2026-09-01-preview");
  });

  test("creates a gateway with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate(SUB, "rg-1", "gw-1", GATEWAY);

    expect(result.name).toBe("gw-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ name: "gw-1", location: "westus2" });
  });

  test("updates a gateway with an If-Match header", async () => {
    const mock = makeFetch([jsonResponse({ ...GATEWAY, tags: { env: "prod" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.update(SUB, "rg-1", "gw-1", { tags: { env: "prod" } }, '"etag-1"');

    expect(result.tags?.["env"]).toBe("prod");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers["if-match"]).toBe('"etag-1"');
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("deletes a gateway and tolerates an empty 202 body", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.remove(SUB, "rg-1", "gw-1", "*");

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "throttled" }, 429, { "Retry-After": "0" }),
      jsonResponse(GATEWAY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.get(SUB, "rg-1", "gw-1");

    expect(result.name).toBe("gw-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(GATEWAY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get(SUB, "rg-1", "gw-1");

    expect(result.name).toBe("gw-1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(SUB, "rg-1", "gw-1")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get(SUB, "rg-1", "gw-1")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal in path parameters", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get(SUB, "rg-1", "../../secrets")).rejects.toThrow("Invalid path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nx-injected: 1" } });

    await expect(client.get(SUB, "rg-1", "gw-1")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects base URLs with an unsupported protocol", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.get(SUB, "rg-1", "gw-1")).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("resolves a bearer token through getToken on every attempt", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    let issued = 0;
    const options: ClientOptions = {
      fetch: mock.fetch,
      getToken: () => {
        issued += 1;
        return `token-${issued}`;
      },
    };
    const client = createClient(options);
    await client.get(SUB, "rg-1", "gw-1");

    expect(mock.calls[0]?.headers["authorization"]).toBe("Bearer token-1");
  });
});

describe("MCP tool handlers", () => {
  test("ai_gateway_get validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const tool = createMcpServer({ fetch: mock.fetch }).find((entry) => entry.name === "ai_gateway_get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      aiGatewayName: "gw-1",
    });
    expect(parsed?.success).toBe(true);
    if (!tool || !parsed?.success) return;

    const result = (await tool.handler(parsed.data)) as AiGatewayResource;
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(result.name).toBe("gw-1");
  });

  test("ai_gateway_delete requires If-Match and deletes through the SDK client", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createMcpServer({ fetch: mock.fetch }).find((entry) => entry.name === "ai_gateway_delete");
    expect(tool).toBeDefined();
    const rejected = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      aiGatewayName: "gw-1",
    });
    expect(rejected?.success).toBe(false);

    const accepted = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      aiGatewayName: "gw-1",
      ifMatch: '"etag-9"',
    });
    expect(accepted?.success).toBe(true);
    if (!tool || !accepted?.success) return;

    const result = await tool.handler(accepted.data);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe('"etag-9"');
  });

  test("ai_gateway_update forwards the If-Match header and body", async () => {
    const mock = makeFetch([jsonResponse({ ...GATEWAY, sku: { name: "Standard", capacity: 2 } })]);
    const tool = createMcpServer({ fetch: mock.fetch }).find((entry) => entry.name === "ai_gateway_update");
    const parsed = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      aiGatewayName: "gw-1",
      ifMatch: "*",
      body: { sku: { name: "Standard", capacity: 2 } },
    });
    if (!tool || !parsed?.success) throw new Error("update tool input rejected");

    const result = (await tool.handler(parsed.data)) as AiGatewayResource;
    expect(result.sku?.capacity).toBe(2);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.headers["if-match"]).toBe("*");
  });

  test("schemas reject invalid gateway names and unknown properties", () => {
    expect(
      GetAiGatewayInput.safeParse({ subscriptionId: SUB, resourceGroupName: "rg-1", aiGatewayName: "A" }).success,
    ).toBe(false);
    expect(
      GetAiGatewayInput.safeParse({ subscriptionId: SUB, resourceGroupName: "rg-1", aiGatewayName: "gw-1", extra: 1 })
        .success,
    ).toBe(false);
    expect(
      UpdateAiGatewayInput.safeParse({
        subscriptionId: SUB,
        resourceGroupName: "rg-1",
        aiGatewayName: "gw-1",
        body: {},
      }).success,
    ).toBe(false);
  });
});
