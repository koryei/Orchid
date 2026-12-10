import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  SmartDeviceManagementClient,
  SmartDeviceManagementApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): SmartDeviceManagementClient {
  return new SmartDeviceManagementClient({
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("SmartDeviceManagementClient", () => {
  test("getRoom issues a bearer-authenticated GET on the templated name path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "enterprises/XYZ/structures/ABC/rooms/123" }));
    const client = makeClient(fetch);
    const room = await client.getRoom("enterprises/XYZ/structures/ABC/rooms/123");
    expect(room.name).toBe("enterprises/XYZ/structures/ABC/rooms/123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/structures/ABC/rooms/123");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("executeCommand posts a JSON body to the custom-verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: { status: "SUCCESS" } }));
    const client = makeClient(fetch);
    const result = await client.executeCommand("enterprises/XYZ/devices/123", {
      command: "sdm.devices.commands.ThermostatTemperatureSetpoint.SetHeat",
      params: { heatCelsius: 21.5 },
    });
    expect(result.results).toEqual({ status: "SUCCESS" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/devices/123:executeCommand");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      command: "sdm.devices.commands.ThermostatTemperatureSetpoint.SetHeat",
      params: { heatCelsius: 21.5 },
    });
  });

  test("listDevices forwards the filter query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { devices: [{ name: "enterprises/XYZ/devices/1" }] }));
    const client = makeClient(fetch);
    const response = await client.listDevices("enterprises/XYZ", "customName=wing");
    expect(response.devices).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/devices?filter=customName%3Dwing"
    );
  });

  test("listRooms serializes Google system parameters into the query string", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { rooms: [] }));
    const client = makeClient(fetch);
    await client.listRooms("enterprises/XYZ/structures/ABC", { prettyPrint: true, alt: "json", xgafv: "2" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/enterprises/XYZ/structures/ABC/rooms");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("listStructures accepts an empty body response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.listStructures("enterprises/XYZ")).resolves.toBeUndefined();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { structures: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const response = await client.listStructures("enterprises/XYZ");
    expect(response.structures).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { rooms: [{ name: "r" }] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const response = await client.listRooms("enterprises/XYZ");
    expect(response.rooms).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a SmartDeviceManagementApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getRoom("enterprises/XYZ/structures/ABC/rooms/999").catch((e: unknown) => e);
    expect(err instanceof SmartDeviceManagementApiError).toBe(true);
    const apiError = err as SmartDeviceManagementApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new SmartDeviceManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listDevices("enterprises/XYZ");
    await client.listDevices("enterprises/XYZ");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new SmartDeviceManagementClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listRooms("enterprises/XYZ")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("keeps resource hierarchy slashes literal and encodes each segment", () => {
    const url = buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}", {
      name: "enterprises/My Corp/devices/1",
    });
    expect(url).toBe("https://smartdevicemanagement.googleapis.com/v1/enterprises/My%20Corp/devices/1");
  });

  test("preserves the custom verb suffix of the executeCommand path", () => {
    const url = buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}:executeCommand", {
      name: "enterprises/XYZ/devices/123",
    });
    expect(url).toBe("https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/devices/123:executeCommand");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}", { name: "enterprises/../../admin" })).toThrow();
  });

  test("rejects percent-encoded and backslash path input", () => {
    expect(() => buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}", { name: "enterprises/%2e%2e" })).toThrow();
    expect(() => buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}", { name: "enterprises\\XYZ" })).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}", { name: "enterprises/XY\r\nZ" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "enterprises/XYZ" })).toThrow();
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://smartdevicemanagement.googleapis.com", "/v1/{name}")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_room handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "enterprises/XYZ/structures/ABC/rooms/123" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_room", { name: "enterprises/XYZ/structures/ABC/rooms/123" }, client);
    expect(result).toEqual({ name: "enterprises/XYZ/structures/ABC/rooms/123" });
    expect(calls[0]?.url).toBe("https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/structures/ABC/rooms/123");
  });

  test("execute_device_command validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: { ok: true } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "execute_device_command",
      { name: "enterprises/XYZ/devices/123", body: { command: "sdm.devices.commands.Fan.SetTimer", params: { timerMode: "ON" } } },
      client
    );
    expect(result).toEqual({ results: { ok: true } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      command: "sdm.devices.commands.Fan.SetTimer",
      params: { timerMode: "ON" },
    });
  });

  test("list_devices handler forwards the filter argument", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { devices: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_devices", { parent: "enterprises/XYZ", filter: "customName=hallway" }, client);
    expect(calls[0]?.url).toBe(
      "https://smartdevicemanagement.googleapis.com/v1/enterprises/XYZ/devices?filter=customName%3Dhallway"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_rooms");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "enterprises/XYZ", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "enterprises/XYZ", alt: "yaml" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "enterprises/XYZ" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("MCP_TOOLS_BY_NAME indexes every tool by its unique name", () => {
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(MCP_TOOLS_BY_NAME.get(tool.name)).toBe(tool);
    }
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi", "test"))).toBe(true);
  });
});
