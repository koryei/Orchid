import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IotCentralClient,
  SDK_ENDPOINTS,
  createClient,
  type Device,
  type DeviceProperties,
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

const DEVICE: Device = {
  id: "CheckoutThermostat",
  displayName: "CheckoutThermostat",
  instanceOf: "urn:kmwga2re7:modelDefinition:t_cj5wspyv",
  approved: true,
  provisioned: true,
  simulated: true,
};

const PROPERTIES: DeviceProperties = { deviceinfo: { model: "model", totalMemory: 49 } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /apiTokens");
    expect(keys).toContain("PUT /apiTokens/{token_id}");
    expect(keys).toContain("GET /deviceTemplates/{device_template_id}/merged");
    expect(keys).toContain(
      "POST /devices/{device_id}/components/{component_name}/commands/{command_name}"
    );
    expect(keys).toContain(
      "GET /devices/{device_id}/components/{component_name}/telemetry/{telemetry_name}"
    );
    expect(keys).toContain("GET /roles/{role_id}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("IotCentralClient", () => {
  test("listDevices targets /api/preview/devices with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [DEVICE] }));
    const client = new IotCentralClient({ fetch, accessToken: "token-value" });
    const result = await client.listDevices();
    expect(result.value[0]?.id).toBe("CheckoutThermostat");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/api/preview/devices");
    expect(url.searchParams.get("api-version")).toBe("preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDevice encodes the device id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE));
    const client = createClient({ fetch });
    const result = await client.getDevice({ deviceId: "my device/slash" });
    expect(result.instanceOf).toBe(DEVICE.instanceOf);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/preview/devices/my%20device%2Fslash");
  });

  test("setDevice issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE));
    const client = new IotCentralClient({ fetch });
    await client.setDevice({ deviceId: "ccc", body: DEVICE });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DEVICE);
  });

  test("removeDevice tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new IotCentralClient({ fetch });
    const result = await client.removeDevice({ deviceId: "ccc" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("component commands and telemetry build the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/telemetry/temperature")
        ? json({ value: 32 })
        : json({ value: [{ id: "cmd-1", responseCode: 200 }] })
    );
    const client = new IotCentralClient({ fetch });
    const history = await client.getDeviceCommandHistory({
      deviceId: "mx1",
      componentName: "Thermostat_1o",
      commandName: "CoolDown",
    });
    expect(history.value[0]?.responseCode).toBe(200);
    const telemetry = await client.getDeviceTelemetryValue({
      deviceId: "mx1",
      componentName: "sensors",
      telemetryName: "temperature",
    });
    expect(telemetry.value).toBe(32);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/preview/devices/mx1/components/Thermostat_1o/commands/CoolDown"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/api/preview/devices/mx1/components/sensors/telemetry/temperature"
    );
  });

  test("executeDeviceCommand posts the command payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new IotCentralClient({ fetch });
    const result = await client.executeDeviceCommand({
      deviceId: "mx1",
      componentName: "Thermostat_1o",
      commandName: "CoolDown",
      body: { request: 20 },
    });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ request: 20 });
  });

  test("updateDeviceProperties targets the properties path with a body", async () => {
    const { fetch, calls } = mockFetch(() => json(PROPERTIES, 202));
    const client = new IotCentralClient({ fetch });
    const result = await client.updateDeviceProperties({
      deviceId: "mx1",
      body: PROPERTIES,
    });
    expect(result.deviceinfo).toEqual({ model: "model", totalMemory: 49 });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/preview/devices/mx1/properties");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new IotCentralClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRoles()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, message: "down" }, 503));
    const client = new IotCentralClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApiTokens().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new IotCentralClient({ fetch, maxRetries: 3 });
    await expect(client.getRole({ roleId: "ca310b8d" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path params and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IotCentralClient({ fetch, maxRetries: 0 });
    await expect(client.listDevices()).rejects.toThrow("Malformed JSON response");
    expect(() => client.getDevice({ deviceId: "" })).toThrow("Missing required path parameter");
    expect(() => new IotCentralClient({ baseUrl: "ftp://example.test" }).buildUrl("/roles")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new IotCentralClient({ fetch, accessToken: "a\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.listRoles()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IotCentralClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDevices({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_devices handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [DEVICE] }));
    const tools = createMcpTools(new IotCentralClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_devices");
    if (!tool) {
      throw new Error("list_devices tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [DEVICE] }));
  });

  test("get_device validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new IotCentralClient({ fetch }));
    const invalid = await server.callTool("get_device", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_device", { deviceId: "CheckoutThermostat" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("set_device forwards the body and remove_device serialises null", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DEVICE) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new IotCentralClient({ fetch }));
    const created = await server.callTool("set_device", { deviceId: "ccc", body: DEVICE });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(DEVICE);
    const removed = await server.callTool("remove_device", { deviceId: "ccc" });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new IotCentralClient());
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const listed = server.listTools();
    expect(listed).toHaveLength(30);
    expect(listed[0]?.name).toBe("list_api_tokens");
    expect(server.tools).toHaveLength(30);
  });
});
