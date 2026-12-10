import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GeoRegionCollection,
  type SourceControlCollection,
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

const GEO_REGIONS: GeoRegionCollection = {
  value: [{ id: "/subscriptions/s/providers/Microsoft.Web/geoRegions/West US", name: "West US" }],
};

const SOURCE_CONTROLS: SourceControlCollection = {
  value: [{ id: "/providers/Microsoft.Web/sourcecontrols/GitHub", name: "GitHub" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(17);
    expect(keys).toContain("GET /providers/Microsoft.Web/publishingUsers/web");
    expect(keys).toContain("PUT /providers/Microsoft.Web/publishingUsers/web");
    expect(keys).toContain("GET /providers/Microsoft.Web/sourcecontrols");
    expect(keys).toContain("GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}");
    expect(keys).toContain("PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/skus");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validateContainerSettings"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGeoRegions sends filters and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GEO_REGIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.listGeoRegions({
      subscriptionId: "sub",
      sku: "Standard",
      linuxWorkersEnabled: true,
    });
    expect(result).toEqual(GEO_REGIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Web/geoRegions");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(url.searchParams.get("sku")).toBe("Standard");
    expect(url.searchParams.get("linuxWorkersEnabled")).toBe("true");
    expect(url.searchParams.get("xenonWorkersEnabled")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listSourceControls and getSourceControl hit the provider paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SOURCE_CONTROLS));
    const client = createClient({ fetch });
    const listed = await client.listSourceControls();
    expect(listed).toEqual(SOURCE_CONTROLS);
    await client.getSourceControl({ sourceControlType: "GitHub" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Web/sourcecontrols");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Web/sourcecontrols/GitHub"
    );
  });

  test("checkNameAvailability posts JSON with bearer auth", async () => {
    const availability = { nameAvailable: true };
    const { fetch, calls } = mockFetch(() => json(availability));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.checkNameAvailability(
      { subscriptionId: "sub" },
      { name: "myapp", type: "Site" }
    );
    expect(result).toEqual(availability);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Web/checknameavailability"
    );
  });

  test("validate posts the request body to the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Valid" }));
    const client = new OrchidClient({ fetch });
    const result = await client.validate(
      { subscriptionId: "sub", resourceGroupName: "rg one" },
      { location: "West US", name: "plan", type: "ServerFarm", properties: { capacity: 1 } }
    );
    expect(result.status).toBe("Valid");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Web/validate"
    );
  });

  test("move and validateMove tolerate an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const envelope = { resources: ["a"], targetResourceGroup: "rg2" };
    expect(await client.move({ subscriptionId: "s", resourceGroupName: "rg" }, envelope)).toBeUndefined();
    expect(
      await client.validateMove({ subscriptionId: "s", resourceGroupName: "rg" }, envelope)
    ).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/validateMoveResources"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GEO_REGIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGeoRegions({ subscriptionId: "s" })).resolves.toEqual(GEO_REGIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSkus({ subscriptionId: "s" }).catch((err: unknown) => err);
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
    await expect(client.getPublishingUser()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSourceControls()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Web/skus")).toThrow("Unsupported protocol");
    expect(() => client.listSkus({ subscriptionId: "" })).toThrow("Missing required path parameter");
    expect(() => client.getSourceControl({ sourceControlType: "" })).toThrow(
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
    await expect(client.listSkus({ subscriptionId: "s" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(17);
    expect(keys).toContain("GET /providers/Microsoft.Web/publishingUsers/web");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validateContainerSettings"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_source_controls handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SOURCE_CONTROLS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_source_controls");
    if (!tool) {
      throw new Error("list_source_controls tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SOURCE_CONTROLS));
  });

  test("validate_resource validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("validate_resource", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("validate_resource", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      body: { location: "West US", name: "p", type: "Site", properties: {} },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_geo_regions returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GEO_REGIONS)).fetch }));
    const ok = await server.callTool("list_geo_regions", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GEO_REGIONS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });

  test("move_resources handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "move_resources");
    if (!tool) {
      throw new Error("move_resources tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      body: { resources: ["a"], targetResourceGroup: "rg2" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
