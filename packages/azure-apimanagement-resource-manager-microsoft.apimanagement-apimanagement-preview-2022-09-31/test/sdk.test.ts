import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SAMPLE_TAG_RESOURCES, SERVICE, SERVICE_TEMPLATE, abortableFetch, json, mockFetch } from "./fixtures";

const SAMPLE = SAMPLE_TAG_RESOURCES;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/tagResources`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(["TagResource_ListByService"]);
  });
});

describe("OrchidClient", () => {
  test("tagResourceListByService decodes the list and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const result = await client.tagResourceListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(result).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE}/tagResources`);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("encodes path segments and forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch, subscriptionId: "sub/1" });
    const result = await client.tagResourceListByService({
      resourceGroupName: "rg one",
      serviceName: "svc",
      filter: "name eq 'awesomeTag'",
      top: 10,
      skip: 0,
      apiVersion: "2022-09-01-preview",
    });
    expect(result).toEqual(SAMPLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2F1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/tagResources"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'awesomeTag'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(result).toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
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
      client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts the request when the caller signal fires", async () => {
    const client = new OrchidClient({ fetch: abortableFetch("caller aborted"), subscriptionId: "subid", maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.tagResourceListByService(
      { resourceGroupName: "rg1", serviceName: "svc" },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("caller aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    const url = client.buildUrl("/tagResources", {});
    expect(url.origin).toBe("https://management.azure.com");
    const traversal = client.buildUrl("/a/../../evil.example/steal", {});
    expect(traversal.origin).toBe("https://management.azure.com");
    expect(traversal.pathname).toBe("/evil.example/steal");
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/passwd", {})).toThrow("Unsupported protocol: file:");
  });

  test("blocks CRLF header injection in the bearer token", async () => {
    const injected = new OrchidClient({
      fetch: mockFetch(() => json(SAMPLE)).fetch,
      subscriptionId: "subid",
      accessToken: "a\r\nb",
    });
    await expect(
      injected.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.resolvePath("/a/{b}", { b: "" })).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_TEMPLATE}/tagResources`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tag_resource_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "tag_resource_list_by_service");
    if (!tool) {
      throw new Error("tag_resource_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("tag_resource_list_by_service", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_resource_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "svc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
