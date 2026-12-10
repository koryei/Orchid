import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CanonicalSupportPlanResponseEnvelope,
  type CanonicalSupportPlanStatus,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUPPORT_ENVELOPE: CanonicalSupportPlanResponseEnvelope = {
  id: "subscriptions/sub/providers/Microsoft.Addons/supportProviders/canonical/supportPlanTypes/Standard",
  name: "Standard",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Addons/supportProvider",
};

const PLAN_STATUS: CanonicalSupportPlanStatus = [
  { enabled: true, supportPlanType: "standard", willEmitOneTimeChargeWhenEnabled: false },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Addons/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = [{ name: "Microsoft.Addons/register/action", display: { provider: "Microsoft Addons" } }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Addons/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-05-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("canonicalSupportPlanTypesGet interpolates path params and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_STATUS));
    const client = createClient({ fetch });
    const result = await client.canonicalSupportPlanTypesGet({
      subscriptionId: "sub id",
      providerName: "canonical",
    });
    expect(result).toEqual(PLAN_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Addons/supportProviders/canonical/supportPlanTypes"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-05-15");
  });

  test("supportPlanTypesGet uses GET on the plan path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SUPPORT_ENVELOPE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.supportPlanTypesGet({
      subscriptionId: "sub",
      providerName: "canonical",
      planTypeName: "Standard",
      apiVersion: "2017-05-15",
    });
    expect(result).toEqual(SUPPORT_ENVELOPE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Addons/supportProviders/canonical/supportPlanTypes/Standard"
    );
  });

  test("supportPlanTypesCreateOrUpdate issues PUT and returns the envelope", async () => {
    const purchasing: CanonicalSupportPlanResponseEnvelope = {
      ...SUPPORT_ENVELOPE,
      properties: { provisioningState: "Purchasing" },
    };
    const { fetch, calls } = mockFetch(() => json(purchasing, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.supportPlanTypesCreateOrUpdate({
      subscriptionId: "sub",
      providerName: "canonical",
      planTypeName: "Advanced",
    });
    expect(result.properties.provisioningState).toBe("Purchasing");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("supportPlanTypesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.supportPlanTypesDelete({
      subscriptionId: "sub",
      providerName: "canonical",
      planTypeName: "Essential",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SUPPORT_ENVELOPE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.supportPlanTypesGet({ subscriptionId: "s", providerName: "canonical", planTypeName: "Standard" })
    ).resolves.toEqual(SUPPORT_ENVELOPE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Addons/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.canonicalSupportPlanTypesGet({ subscriptionId: "", providerName: "canonical" })
    ).toThrow("Missing required path parameter");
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
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /providers/Microsoft.Addons/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = [{ name: "Microsoft.Addons/supportProviders/supportPlanTypes/read" }];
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

  test("support_plan_types_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("support_plan_types_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("support_plan_types_get", {
      subscriptionId: "s",
      providerName: "canonical",
      planTypeName: "Standard",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("canonical_support_plan_types_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PLAN_STATUS)).fetch }));
    const ok = await server.callTool("canonical_support_plan_types_get", {
      subscriptionId: "sub",
      providerName: "canonical",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PLAN_STATUS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("support_plan_types_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "support_plan_types_delete");
    if (!tool) {
      throw new Error("support_plan_types_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      providerName: "canonical",
      planTypeName: "Advanced",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
