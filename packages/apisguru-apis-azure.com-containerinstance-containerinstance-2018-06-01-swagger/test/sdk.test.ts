import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_KEYS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContainerExecResponse,
  type ContainerGroup,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const CONTAINER_GROUP: ContainerGroup = {
  id: "/subscriptions/subid/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1",
  location: "WestUs",
  name: "demo1",
  type: "Microsoft.ContainerInstance/containerGroups",
  properties: {
    containers: [
      {
        name: "demo1",
        properties: {
          image: "nginx",
          resources: { requests: { cpu: 1, memoryInGB: 1.5 } },
          ports: [{ port: 80 }],
        },
      },
    ],
    osType: "Linux",
    ipAddress: { type: "Public", ip: "10.0.0.1", ports: [{ port: 80, protocol: "TCP" }] },
    provisioningState: "Succeeded",
  },
};

const EXEC_RESPONSE: ContainerExecResponse = {
  password: "password",
  webSocketUri: "wss://web-socket-uri",
};

const RG_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_PATH_TEMPLATE = `${RG_PREFIX}/{containerGroupName}`;
const CONTAINER_PATH_TEMPLATE = `${GROUP_PATH_TEMPLATE}/containers/{containerName}`;
const GROUP_PATH =
  "/subscriptions/sub/resourceGroups/demo/providers/Microsoft.ContainerInstance/containerGroups/demo1";

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) pair of the OpenAPI document", () => {
    expect(ENDPOINT_KEYS).toEqual([
      "GET /providers/Microsoft.ContainerInstance/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      `GET ${RG_PREFIX}`,
      `DELETE ${GROUP_PATH_TEMPLATE}`,
      `GET ${GROUP_PATH_TEMPLATE}`,
      `PATCH ${GROUP_PATH_TEMPLATE}`,
      `PUT ${GROUP_PATH_TEMPLATE}`,
      `POST ${CONTAINER_PATH_TEMPLATE}/exec`,
      `GET ${CONTAINER_PATH_TEMPLATE}/logs`,
      `POST ${GROUP_PATH_TEMPLATE}/restart`,
      `POST ${GROUP_PATH_TEMPLATE}/stop`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = {
      value: [
        {
          name: "Microsoft.ContainerInstance/containerGroups/read",
          display: { provider: "Microsoft Container Instance", resource: "Container Group" },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerInstance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("containerGroupsList and listByResourceGroup interpolate and encode path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONTAINER_GROUP] }));
    const client = createClient({ fetch });
    await client.containerGroupsList({ subscriptionId: "sub id" });
    await client.containerGroupsListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "demo rg",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerInstance/containerGroups"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/demo%20rg/providers/Microsoft.ContainerInstance/containerGroups"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("containerGroupUsageList sends the location segment", async () => {
    const payload = { value: [{ currentValue: 1, limit: 2000, unit: "Count" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupUsageList({
      subscriptionId: "subid",
      location: "westcentralus",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.ContainerInstance/locations/westcentralus/usages"
    );
  });

  test("containerGroupsGet uses GET, sends the bearer token and parses the group", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.containerGroupsGet({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(result).toEqual(CONTAINER_GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("containerGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerGroup: CONTAINER_GROUP,
    });
    expect(result.properties.osType).toBe("Linux");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTAINER_GROUP);
  });

  test("containerGroupsUpdate issues PATCH with only the resource envelope", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...CONTAINER_GROUP, tags: { tag1key: "tag1Value" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      resource: { tags: { tag1key: "tag1Value" } },
    });
    expect(result.tags).toEqual({ tag1key: "tag1Value" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1key: "tag1Value" } });
  });

  test("containerGroupsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerGroupsDelete({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("restart and stop POST with no body and resolve void", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "demo", containerGroupName: "demo1" };
    await expect(client.containerGroupsRestart(params)).resolves.toBeUndefined();
    await expect(client.containerGroupsStop(params)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_PATH}/restart`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${GROUP_PATH}/stop`);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("containerExecuteCommand posts the exec request", async () => {
    const { fetch, calls } = mockFetch(() => json(EXEC_RESPONSE));
    const client = new OrchidClient({ fetch });
    const result = await client.containerExecuteCommand({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      request: { command: "/bin/sh", terminalSize: { cols: 12, rows: 4 } },
    });
    expect(result).toEqual(EXEC_RESPONSE);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_PATH}/containers/container1/exec`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "/bin/sh",
      terminalSize: { cols: 12, rows: 4 },
    });
  });

  test("containerListLogs forwards the tail query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log content" }));
    const client = new OrchidClient({ fetch });
    const result = await client.containerListLogs({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      tail: 10,
    });
    expect(result.content).toBe("log content");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${GROUP_PATH}/containers/container1/logs`);
    expect(url.searchParams.get("tail")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONTAINER_GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.containerGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
      })
    ).resolves.toEqual(CONTAINER_GROUP);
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

  test("rejects unsupported protocols and missing path parameters", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.ContainerInstance/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.containerGroupsGet({
        subscriptionId: "",
        resourceGroupName: "demo",
        containerGroupName: "demo1",
      })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(keys).toHaveLength(12);
    expect(keys).toContain("GET /providers/Microsoft.ContainerInstance/operations");
    expect(keys).toContain(`PUT ${GROUP_PATH_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerInstance/register/action" }] };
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

  test("container_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("container_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("container_groups_get", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("container_groups_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const payload = { value: [CONTAINER_GROUP] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("container_groups_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "demo",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("container_groups_stop handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_stop");
    if (!tool) {
      throw new Error("container_groups_stop tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("container_execute_command handler builds the exec request with terminal size", async () => {
    const { fetch, calls } = mockFetch(() => json(EXEC_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_execute_command");
    if (!tool) {
      throw new Error("container_execute_command tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      command: "/bin/sh",
      cols: 80,
      rows: 24,
    });
    expect(result.content[0]?.text).toBe(JSON.stringify(EXEC_RESPONSE));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "/bin/sh",
      terminalSize: { cols: 80, rows: 24 },
    });
  });

  test("container_groups_create_or_update handler assembles the container group body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_GROUP, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_groups_create_or_update");
    if (!tool) {
      throw new Error("container_groups_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      location: "WestUs",
      osType: "Linux",
      containers: [
        {
          name: "demo1",
          properties: { image: "nginx", resources: { requests: { cpu: 1, memoryInGB: 1.5 } } },
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as ContainerGroup;
    expect(sent.location).toBe("WestUs");
    expect(sent.properties.osType).toBe("Linux");
    expect(sent.properties.containers).toHaveLength(1);
  });

  test("container_list_logs handler forwards the tail parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: "log content" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "container_list_logs");
    if (!tool) {
      throw new Error("container_list_logs tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "demo",
      containerGroupName: "demo1",
      containerName: "container1",
      tail: 5,
    });
    expect(result.content[0]?.text).toBe(JSON.stringify({ content: "log content" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tail")).toBe("5");
  });
});
