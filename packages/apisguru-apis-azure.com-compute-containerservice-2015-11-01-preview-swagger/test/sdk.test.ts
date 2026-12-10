import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerService,
  type FetchLike,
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

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";

const BASE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/containerServices";

const sampleService: ContainerService = {
  location: "westus",
  name: "acs-1",
  properties: {
    agentPoolProfiles: [{ count: 1, dnsPrefix: "agent", name: "agentpool1", vmSize: "Standard_A0" }],
    linuxProfile: {
      adminUsername: "azureuser",
      ssh: { publicKeys: [{ keyData: "ssh-rsa AAAA" }] },
    },
    masterProfile: { count: 1, dnsPrefix: "master" },
    orchestratorProfile: { orchestratorType: "DCOS" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}/{containerServiceName}`,
      `GET ${TEMPLATE_PATH}/{containerServiceName}`,
      `PUT ${TEMPLATE_PATH}/{containerServiceName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(4);
  });
});

describe("OrchidClient", () => {
  test("containerServiceListByResourceGroup hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleService] }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerServiceListByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerServiceGet sends the bearer token and encodes the name", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleService));
    const client = createClient({ fetch, accessToken: "token-123" });
    const service = await client.containerServiceGet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      containerServiceName: "acs 1",
    });
    expect(service.name).toBe("acs-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/acs%201`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
  });

  test("containerServiceCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleService, 201));
    const client = new OrchidClient({ fetch, apiVersion: "2021-01-01" });
    const result = await client.containerServiceCreateOrUpdate(
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", containerServiceName: "acs-1" },
      sampleService
    );
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleService);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("containerServiceDelete accepts an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.containerServiceDelete({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        containerServiceName: "acs-1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerServiceListByResourceGroup({ subscriptionId: "s", resourceGroupName: "r" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .containerServiceGet({ subscriptionId: "s", resourceGroupName: "r", containerServiceName: "c" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.containerServiceListByResourceGroup({ subscriptionId: "s", resourceGroupName: "r" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.containerServiceGet({ subscriptionId: "s", resourceGroupName: "r", containerServiceName: "c" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and empty path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.containerServiceGet({
        subscriptionId: "../admin",
        resourceGroupName: "r",
        containerServiceName: "c",
      })
    ).toThrow("Invalid path parameter subscriptionId");
    expect(() =>
      client.containerServiceGet({ subscriptionId: "", resourceGroupName: "r", containerServiceName: "c" })
    ).toThrow("Missing required path parameter: subscriptionId");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.containerServiceListByResourceGroup(
        { subscriptionId: "s", resourceGroupName: "r" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `DELETE ${TEMPLATE_PATH}/{containerServiceName}`,
      `GET ${TEMPLATE_PATH}/{containerServiceName}`,
      `PUT ${TEMPLATE_PATH}/{containerServiceName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("container_service_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleService));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_service_get");
    if (!tool) {
      throw new Error("container_service_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      containerServiceName: "acs-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").location).toBe("westus");
  });

  test("container_service_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_service_create_or_update", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      containerServiceName: "acs-1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("container_service_create_or_update", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      containerServiceName: "acs-1",
      body: sampleService,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("container_service_list_by_resource_group returns the JSON payload", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleService] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("container_service_list_by_resource_group", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
