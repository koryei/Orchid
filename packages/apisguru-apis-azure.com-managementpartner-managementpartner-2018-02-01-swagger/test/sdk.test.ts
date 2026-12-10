import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationList,
  type PartnerResponse,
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

const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.ManagementPartner/partners/read",
      origin: "user",
      display: {
        provider: "Microsoft ManagementPartner",
        resource: "ManagementPartner",
        operation: "Get ManagementPartner",
        description: "Read All ManagementPartner",
      },
    },
  ],
};

const PARTNER: PartnerResponse = {
  etag: 3,
  id: "/providers/microsoft.managementpartner/partners/123456",
  name: "123456",
  type: "Microsoft.ManagementPartner/partner",
  properties: {
    createdTime: "2018-01-20T01:23:40.5280496Z",
    objectId: "aa67f786-0552-423e-8849-244ed12bf581",
    partnerId: "123456",
    partnerName: "Test_jefl",
    state: "Active",
    tenantId: "1b1121dd-6900-412a-af73-e8d44f81e1c1",
    updatedTime: "2018-01-20T01:52:57.9126052Z",
    version: "3",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ManagementPartner/operations",
      "GET /providers/Microsoft.ManagementPartner/partners",
      "DELETE /providers/Microsoft.ManagementPartner/partners/{partnerId}",
      "GET /providers/Microsoft.ManagementPartner/partners/{partnerId}",
      "PATCH /providers/Microsoft.ManagementPartner/partners/{partnerId}",
      "PUT /providers/Microsoft.ManagementPartner/partners/{partnerId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ManagementPartner/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("partnersGet returns the tenant-wide partner", async () => {
    const { fetch, calls } = mockFetch(() => json(PARTNER));
    const client = createClient({ fetch });
    const result = await client.partnersGet();
    expect(result).toEqual(PARTNER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.ManagementPartner/partners");
    expect(calls[0]?.method).toBe("GET");
  });

  test("partnerGet encodes the partnerId and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PARTNER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.partnerGet({ partnerId: "123 456", apiVersion: "2018-02-01" });
    expect(result).toEqual(PARTNER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.ManagementPartner/partners/123%20456"
    );
  });

  test("partnerCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PARTNER));
    const client = new OrchidClient({ fetch });
    const result = await client.partnerCreate({
      partnerId: "123456",
      body: { properties: { partnerId: "123456" } },
    });
    expect(result.name).toBe("123456");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { partnerId: "123456" } });
  });

  test("partnerUpdate issues PATCH and returns the envelope", async () => {
    const updated: PartnerResponse = { ...PARTNER, etag: 4 };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.partnerUpdate({ partnerId: "123456", body: { etag: 4 } });
    expect(result.etag).toBe(4);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("partnerDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.partnerDelete({ partnerId: "123456" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PARTNER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.partnerGet({ partnerId: "123456" })).resolves.toEqual(PARTNER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Conflict" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Conflict" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.partnerGet({ partnerId: "1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ManagementPartner/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.partnerGet({ partnerId: "" })).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /providers/Microsoft.ManagementPartner/operations");
    expect(keys).toContain("PUT /providers/Microsoft.ManagementPartner/partners/{partnerId}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operation_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operation_list");
    if (!tool) {
      throw new Error("operation_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("partner_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("partner_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("partner_get", { partnerId: "123456" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("partners_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PARTNER)).fetch }));
    const ok = await server.callTool("partners_get", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PARTNER));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("partner_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "partner_delete");
    if (!tool) {
      throw new Error("partner_delete tool missing");
    }
    const result = await tool.handler({ partnerId: "123456" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
