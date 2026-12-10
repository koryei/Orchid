import { describe, expect, test } from "bun:test";
import { ApiError, CloudIotClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const DEVICE_NAME = "projects/p0/locations/us-central1/registries/registry0/devices/device0";
const REGISTRY_PARENT = "projects/p0/locations/us-central1/registries/registry0";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/configVersions");
    expect(keys).toContain("GET /v1/{name}/states");
    expect(keys).toContain("POST /v1/{name}:modifyCloudToDeviceConfig");
    expect(keys).toContain("POST /v1/{name}:sendCommandToDevice");
    expect(keys).toContain("GET /v1/{parent}/devices");
    expect(keys).toContain("POST /v1/{parent}/devices");
    expect(keys).toContain("GET /v1/{parent}/registries");
    expect(keys).toContain("POST /v1/{parent}/registries");
    expect(keys).toContain("POST /v1/{parent}:bindDeviceToGateway");
    expect(keys).toContain("POST /v1/{parent}:unbindDeviceFromGateway");
    expect(keys).toContain("POST /v1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(keys).toHaveLength(16);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("CloudIotClient", () => {
  test("devicesGet encodes the resource name and forwards fieldMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "device0", numId: "123" }));
    const client = new CloudIotClient({ fetch });
    const device = await client.devicesGet({ name: DEVICE_NAME, fieldMask: "last_heartbeat_time" });
    expect(device).toEqual({ id: "device0", numId: "123" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudiot.googleapis.com");
    expect(url.pathname).toBe(`/v1/${DEVICE_NAME}`);
    expect(url.searchParams.get("fieldMask")).toBe("last_heartbeat_time");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("devicesList repeats array filters and gateway options as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ devices: [], nextPageToken: "" }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.devicesList({
      parent: REGISTRY_PARENT,
      deviceIds: ["device0", "device1"],
      gatewayType: "GATEWAY",
      pageSize: 25,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${REGISTRY_PARENT}/devices`);
    expect(url.searchParams.getAll("deviceIds")).toEqual(["device0", "device1"]);
    expect(url.searchParams.get("gatewayListOptions.gatewayType")).toBe("GATEWAY");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
  });

  test("devicesPatch sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEVICE_NAME, blocked: true }));
    const client = new CloudIotClient({ fetch });
    await client.devicesPatch({ name: DEVICE_NAME, updateMask: "blocked", body: { blocked: true } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ blocked: true }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("blocked");
  });

  test("modifyCloudToDeviceConfig posts to the custom method path", async () => {
    const { fetch, calls } = mockFetch(() => json({ binaryData: "aGVsbG8=", version: "2" }));
    const client = new CloudIotClient({ fetch });
    const config = await client.modifyCloudToDeviceConfig({
      name: DEVICE_NAME,
      body: { binaryData: "aGVsbG8=" },
    });
    expect(config).toEqual({ binaryData: "aGVsbG8=", version: "2" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${DEVICE_NAME}:modifyCloudToDeviceConfig`);
  });

  test("sendCommandToDevice surfaces API errors with status and body", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 400, message: "bad subfolder" } }, 400));
    const client = new CloudIotClient({ fetch, maxRetries: 0 });
    const error = await client
      .sendCommandToDevice({ name: DEVICE_NAME, body: { binaryData: "aGVsbG8=", subfolder: "cfg" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: { code: 400, message: "bad subfolder" } });
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json({ deviceRegistries: [] })
    );
    const client = new CloudIotClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.registriesList({ parent: "projects/p0/locations/us-central1" })).resolves.toEqual({
      deviceRegistries: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then throws ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new CloudIotClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.statesList({ name: DEVICE_NAME })).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new CloudIotClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy({ resource: REGISTRY_PARENT })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudIotClient({ fetch, maxRetries: 0 });
    await expect(client.configVersionsList({ name: DEVICE_NAME })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudIotClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.devicesDelete({ name: DEVICE_NAME }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path params and non-http base URLs", () => {
    const client = new CloudIotClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: DEVICE_NAME })).toThrow("Unsupported protocol");
    const httpClient = new CloudIotClient({ baseUrl: "https://example.test" });
    expect(() => httpClient.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter: name");
    expect(httpClient.buildUrl("/v1/{name}", { name: DEVICE_NAME }).pathname).toBe(`/v1/${DEVICE_NAME}`);
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("states_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ deviceStates: [{ binaryData: "aGVsbG8=" }] }));
    const tools = createMcpTools(new CloudIotClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "states_list");
    if (!tool) {
      throw new Error("states_list tool missing");
    }
    const result = await tool.handler({ name: DEVICE_NAME, numStates: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ deviceStates: [{ binaryData: "aGVsbG8=" }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("numStates")).toBe("1");
  });

  test("devices_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new CloudIotClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("devices_get", { name: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("devices_get", { name: DEVICE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("registries_create handler posts the registry body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "my-registry", name: REGISTRY_PARENT }));
    const tool = createMcpTools(new CloudIotClient({ fetch })).find((entry) => entry.name === "registries_create");
    if (!tool) {
      throw new Error("registries_create tool missing");
    }
    const result = await tool.handler({ parent: REGISTRY_PARENT, body: { id: "my-registry" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "my-registry" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${REGISTRY_PARENT}/registries`);
  });

  test("default server lists every tool and rejects unknown tool names", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(16);
    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
