import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type NetworkStatusContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CRLF_PAYLOADS,
  HOSTILE_PATHS,
  SAMPLE_BY_LOCATION,
  SAMPLE_NETWORK_STATUS,
  SERVICE,
  SERVICE_TEMPLATE,
  json,
  mockFetch,
} from "./ssrf-probe.tmp";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/networkstatus`,
      `GET ${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "NetworkStatus_ListByService",
      "NetworkStatus_ListByLocation",
    ]);
  });
});

describe("OrchidClient", () => {
  test("networkStatusListByService decodes the list and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_BY_LOCATION));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE_BY_LOCATION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/networkstatus`);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("networkStatusListByLocation encodes path segments and honours apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const status: NetworkStatusContract = await client.networkStatusListByLocation({
      resourceGroupName: "rg one",
      serviceName: "svc",
      locationName: "North Central US",
      apiVersion: "2020-06-01-preview",
    });
    expect(status).toEqual(SAMPLE_NETWORK_STATUS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/locations/North%20Central%20US/networkstatus")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_BY_LOCATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.networkStatusListByService({
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(result).toEqual(SAMPLE_BY_LOCATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkStatusListByLocation({
        resourceGroupName: "rg1",
        serviceName: "svc",
        locationName: "West US",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/networkstatus")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection for every payload", async () => {
    for (const payload of CRLF_PAYLOADS) {
      const { fetch } = mockFetch(() => json([]));
      const injected = new OrchidClient({
        fetch,
        subscriptionId: "subid",
        headers: { "X-Test": payload },
        maxRetries: 0,
      });
      await expect(
        injected.networkStatusListByService({ resourceGroupName: "rg1", serviceName: "svc" })
      ).rejects.toThrow("Invalid CRLF sequence");
    }
  });

  test("never escapes the configured origin for hostile paths", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    for (const hostile of HOSTILE_PATHS) {
      let resolved: URL | null = null;
      try {
        resolved = client.buildUrl(hostile);
      } catch {
        resolved = null;
      }
      if (resolved !== null) {
        expect(resolved.origin).toBe("https://management.azure.com");
      }
    }
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.resolvePath("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/networkstatus`,
      `GET ${SERVICE_TEMPLATE}/locations/{locationName}/networkstatus`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_status_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_BY_LOCATION));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "network_status_list_by_service");
    if (!tool) {
      throw new Error("network_status_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_BY_LOCATION);
  });

  test("network_status_list_by_location handler runs through the server", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_NETWORK_STATUS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      locationName: "West US",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_NETWORK_STATUS);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/locations/West%20US/networkstatus")).toBe(
      true
    );
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("network_status_list_by_location", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_status_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
