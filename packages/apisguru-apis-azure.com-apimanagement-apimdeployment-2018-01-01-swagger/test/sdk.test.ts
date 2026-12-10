import { describe, expect, it } from "bun:test";
import {
  ApiError,
  ApiManagementDeploymentClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  createTools,
  findTool,
  sanitizePathParam,
} from "../src/index.js";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      url: String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(captured);
    return responder(captured);
  };
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

describe("SDK endpoint manifest", () => {
  it("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /providers/Microsoft.ApiManagement/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus"
    );
  });
});

describe("path helpers", () => {
  it("substitutes and encodes path parameters", () => {
    expect(buildPath("/a/{b}/c/{d}", { b: "x y", d: "1" })).toBe("/a/x%20y/c/1");
  });

  it("rejects traversal and CRLF vectors", () => {
    expect(() => sanitizePathParam("../etc/passwd")).toThrow();
    expect(() => sanitizePathParam("a\r\nb")).toThrow();
    expect(() => sanitizePathParam("%2e%2e")).toThrow();
    expect(() => buildPath("/a/{b}", {})).toThrow();
  });
});

describe("ApiManagementDeploymentClient", () => {
  it("lists operations with api-version query", async () => {
    const { fetch, calls } = mockFetch(() => Response.json({ value: [{ name: "op1" }] }));
    const client = new ApiManagementDeploymentClient({ fetch, baseUrl: "https://management.azure.com" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("op1");
    expect(calls.length).toBe(1);
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/providers/Microsoft.ApiManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]!.method).toBe("GET");
  });

  it("checks name availability with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      Response.json({ nameAvailable: true, reason: "Valid", message: "" })
    );
    const client = createClient({ fetch });
    const res = await client.checkNameAvailability({
      subscriptionId: "subid",
      body: { name: "apimService1" },
    });
    expect(res.nameAvailable).toBe(true);
    expect(calls[0]!.method).toBe("POST");
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ApiManagement/checkNameAvailability"
    );
    expect(calls[0]!.body).toBe(JSON.stringify({ name: "apimService1" }));
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
  });

  it("gets a service by scope", async () => {
    const { fetch, calls } = mockFetch(() =>
      Response.json({
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1",
        location: "Central US",
        sku: { name: "Premium", capacity: 1 },
        properties: { publisherEmail: "admin@contoso.com", publisherName: "admin" },
      })
    );
    const client = createClient({ fetch });
    const svc = await client.getService(scope);
    expect(svc.location).toBe("Central US");
    expect(svc.sku.name).toBe("Premium");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1"
    );
    expect(calls[0]!.method).toBe("GET");
  });

  it("creates or updates a service with PUT", async () => {
    const { fetch, calls } = mockFetch(() =>
      Response.json({
        location: "West US",
        sku: { name: "Developer" },
        properties: { publisherEmail: "a@b.com", publisherName: "contoso" },
      })
    );
    const client = createClient({ fetch });
    const res = await client.createOrUpdateService({
      ...scope,
      body: {
        location: "West US",
        sku: { name: "Developer" },
        properties: { publisherEmail: "a@b.com", publisherName: "contoso" },
      },
    });
    expect(res.sku.name).toBe("Developer");
    expect(calls[0]!.method).toBe("PUT");
    expect(JSON.parse(calls[0]!.body ?? "{}").location).toBe("West US");
  });

  it("lists SKUs for a service", async () => {
    const { fetch, calls } = mockFetch(() =>
      Response.json({ value: [{ resourceType: "Microsoft.ApiManagement/service", sku: { name: "Basic" } }] })
    );
    const client = createClient({ fetch });
    const res = await client.listAvailableServiceSkus(scope);
    expect(res.value[0]?.sku?.name).toBe("Basic");
    expect(new URL(calls[0]!.url).pathname.endsWith("/skus")).toBe(true);
  });

  it("retries 429 responses honouring Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt++;
      if (attempt === 1) {
        return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ redirectUri: "https://portal/signin" });
    });
    const client = createClient({ fetch, baseDelayMs: 1 });
    const res = await client.getSsoToken(scope);
    expect(res.redirectUri).toBe("https://portal/signin");
    expect(calls.length).toBe(2);
  });

  it("surfaces non-retryable HTTP errors as ApiError", async () => {
    const { fetch } = mockFetch(() => new Response(JSON.stringify({ error: "bad" }), { status: 400 }));
    const client = createClient({ fetch });
    await expect(client.deleteService(scope)).rejects.toBeInstanceOf(ApiError);
  });

  it("blocks unsupported protocols before any request", async () => {
    const { fetch, calls } = mockFetch(() => Response.json({}));
    const client = createClient({ fetch, baseUrl: "ftp://evil.example.com" });
    await expect(client.getService(scope)).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("MCP tools", () => {
  it("exposes one tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  it("validates input with strict Zod schemas", () => {
    const tool = findTool("apim_service_get");
    expect(tool).toBeDefined();
    const parsed = tool!.inputSchema.safeParse(scope);
    expect(parsed.success).toBe(true);
    const bad = tool!.inputSchema.safeParse({ ...scope, serviceName: "invalid name!" });
    expect(bad.success).toBe(false);
    const extra = tool!.inputSchema.safeParse({ ...scope, unexpected: true });
    expect(extra.success).toBe(false);
  });

  it("executes the handler against a mock transport", async () => {
    const { fetch, calls } = mockFetch(() => Response.json({ value: [] }));
    const tools = createTools({ fetch });
    const tool = tools.find((entry) => entry.name === "apim_service_list_by_resource_group");
    expect(tool).toBeDefined();
    const res = await tool!.handler({ subscriptionId: "subid", resourceGroupName: "rg1", top: 5 });
    expect(res).toEqual({ value: [] });
    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service"
    );
  });
});
