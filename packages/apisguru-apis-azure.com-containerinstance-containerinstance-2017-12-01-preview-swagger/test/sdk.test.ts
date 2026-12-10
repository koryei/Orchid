import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerGroup,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const groupJson = {
  id: "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1",
  location: "WestUs",
  name: "demo1",
  properties: {
    containers: [
      {
        name: "demo1",
        properties: {
          image: "nginx",
          ports: [{ port: 80 }],
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
        },
      },
    ],
    ipAddress: { ip: "10.0.0.1", ports: [{ port: 80, protocol: "TCP" }], type: "Public" },
    osType: "Linux",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.ContainerInstance/containerGroups",
};

const groupBody: ContainerGroup = {
  location: "WestUs",
  properties: {
    containers: [
      {
        name: "demo1",
        properties: {
          image: "nginx",
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
        },
      },
    ],
    osType: "Linux",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ContainerInstance/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Microsoft.ContainerInstance/containerGroups/read" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.ContainerInstance/containerGroups/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listContainerGroups encodes the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [groupJson], nextLink: null }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.listContainerGroups();
    expect(result.value?.[0]?.name).toBe("demo1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/containerGroups"
    );
  });

  test("listUsage targets the location usages collection", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ currentValue: 1, limit: 2000, name: { value: "ContainerGroups" }, unit: "Count" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listUsage("westcentralus");
    expect(result.value?.[0]?.limit).toBe(2000);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/locations/westcentralus/usages"
    );
  });

  test("listContainerGroupsByResourceGroup targets the resource group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listContainerGroupsByResourceGroup("demo");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups"
    );
    const built = client.buildUrl("/subscriptions/subid/providers/Microsoft.ContainerInstance/containerGroups");
    expect(built.origin).toBe("https://management.azure.com");
  });

  test("getContainerGroup sends the bearer token and returns the group", async () => {
    const { fetch, calls } = mockFetch(() => json(groupJson));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const result = await client.getContainerGroup("demo", "demo1");
    expect(result.name).toBe("demo1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1"
    );
  });

  test("createOrUpdateContainerGroup PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(groupJson, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateContainerGroup("demo", "demo1", groupBody);
    expect(result.name).toBe("demo1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(groupBody);
  });

  test("deleteContainerGroup resolves the returned group and tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(groupJson) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const deleted = await client.deleteContainerGroup("demo", "demo1");
    expect(deleted?.name).toBe("demo1");
    await expect(client.deleteContainerGroup("demo", "demo1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("listContainerLogs forwards the tail query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log content" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listContainerLogs("demo", "demo1", "container1", { tail: 10 });
    expect(result.content).toBe("log content");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("tail")).toBe("10");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1/containers/container1/logs"
    );
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listContainerGroups()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContainerGroups()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerInstance/operations")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects dot-segment path components and encodes traversal attempts", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getContainerGroup("demo", "..")).rejects.toThrow("Invalid path segment");
    await expect(client.getContainerGroup("demo", "")).rejects.toThrow("Invalid path segment");
    await client.listUsage("../admin");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/locations/..%2Fadmin/usages"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_groups_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [groupJson] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "container_groups_list");
    if (!tool) {
      throw new Error("container_groups_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("demo1");
  });

  test("container_groups_create_or_update forwards the group body", async () => {
    const { fetch, calls } = mockFetch(() => json(groupJson, 200));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("container_groups_create_or_update", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      location: groupBody.location,
      properties: groupBody.properties,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(groupBody);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("container_groups_get", { resourceGroupName: "demo" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_groups_get", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("usage and logs tools are wired to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json({ value: [] }) : json({ content: "log content" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const usage = await server.callTool("container_group_usage_list", { location: "westcentralus" });
    expect(usage.isError).toBeUndefined();
    const logs = await server.callTool("container_logs_list", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      tail: 5,
    });
    expect(logs.isError).toBeUndefined();
    expect(logs.content[0]?.text).toBe("{\"content\":\"log content\"}");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("tail")).toBe("5");
  });

  test("delete and resource-group listing tools execute against the group path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/demo1") ? json(groupJson) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("container_groups_delete", {
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    const listed = await server.callTool("container_groups_list_by_resource_group", { resourceGroupName: "demo" });
    expect(listed.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "GET"]);
  });

  test("operations tool and unknown tool handling", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    expect(ops.content[0]?.text).toBe("{\"value\":[]}");
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
