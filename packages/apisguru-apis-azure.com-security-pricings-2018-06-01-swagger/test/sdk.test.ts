import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Pricing,
  type PricingList,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

const PRICING: Pricing = {
  id: `/subscriptions/${SUB}/providers/Microsoft.Security/pricings/VirtualMachines`,
  name: "VirtualMachines",
  type: "Microsoft.Security/pricings",
  properties: { pricingTier: "Standard" },
};

const PRICING_LIST: PricingList = { value: [PRICING] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("pricingsList hits the pricings path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.pricingsList({ subscriptionId: SUB });
    expect(result).toEqual(PRICING_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Security/pricings`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("pricingsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING));
    const client = createClient({ fetch });
    const result = await client.pricingsGet({ subscriptionId: "sub id", pricingName: "Virtual Machines" });
    expect(result).toEqual(PRICING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Security/pricings/Virtual%20Machines"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("pricingsUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.pricingsUpdate(
      { subscriptionId: SUB, pricingName: "VirtualMachines", apiVersion: "2018-06-01" },
      { properties: { pricingTier: "Standard" } }
    );
    expect(result).toEqual(PRICING);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ properties: { pricingTier: "Standard" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(PRICING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.pricingsGet({ subscriptionId: SUB, pricingName: "VirtualMachines" })
    ).resolves.toEqual(PRICING);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.pricingsList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400", message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.pricingsList({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.pricingsList({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Security/pricings")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.pricingsList({ subscriptionId: "" })).toThrow("Missing required path parameter");
    expect(() => client.pricingsGet({ subscriptionId: SUB, pricingName: "" })).toThrow(
      "Missing required path parameter"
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
      client.pricingsList({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(3);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pricings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PRICING_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pricings_list");
    if (!tool) {
      throw new Error("pricings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PRICING_LIST));
  });

  test("pricings_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pricings_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("pricings_get", {
      subscriptionId: SUB,
      pricingName: "VirtualMachines",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pricings_update handler sends the pricing body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICING));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("pricings_update", {
      subscriptionId: SUB,
      pricingName: "VirtualMachines",
      pricing: { properties: { pricingTier: "Free" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PRICING));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ properties: { pricingTier: "Free" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });

  test("pricings_update rejects an invalid pricing tier", async () => {
    const { fetch } = mockFetch(() => json(PRICING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pricings_update");
    if (!tool) {
      throw new Error("pricings_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      pricingName: "VirtualMachines",
      pricing: { properties: { pricingTier: "Premium" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
