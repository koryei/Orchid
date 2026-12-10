import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Iot1ClickDevicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface MockHandle {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): MockHandle {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const EXPECTED_KEYS = [
  "PUT /claims/{claimCode}",
  "GET /devices/{deviceId}",
  "PUT /devices/{deviceId}/finalize-claim",
  "GET /devices/{deviceId}/methods",
  "POST /devices/{deviceId}/methods",
  "PUT /devices/{deviceId}/initiate-claim",
  "GET /devices/{deviceId}/events#fromTimeStamp&toTimeStamp",
  "GET /devices",
  "GET /tags/{resource-arn}",
  "POST /tags/{resource-arn}",
  "PUT /devices/{deviceId}/unclaim",
  "DELETE /tags/{resource-arn}#tagKeys",
  "PUT /devices/{deviceId}/state",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_KEYS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(EXPECTED_KEYS.length);
  });
});

describe("Iot1ClickDevicesClient", () => {
  test("claimDevicesByClaimCode encodes the path and parses the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ ClaimCode: "C-1234567890", Total: 2 }));
    const client = new Iot1ClickDevicesClient({ fetch });
    const result = await client.claimDevicesByClaimCode({ claimCode: "C-1234567890" });
    expect(result).toEqual({ ClaimCode: "C-1234567890", Total: 2 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(
      "https://devices.iot1click.us-east-1.amazonaws.com/claims/C-1234567890"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("describeDevice uses the configured region and device path", async () => {
    const description = { DeviceDescription: { DeviceId: "d-1", Enabled: true, Type: "button" } };
    const { fetch, calls } = mockFetch(() => json(description));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.describeDevice({ deviceId: "d-1" });
    expect(result).toEqual(description);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://devices.iot1click.eu-west-1.amazonaws.com/devices/d-1");
  });

  test("finalizeDeviceClaim sends tags as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ State: "CLAIMED" }));
    const client = new Iot1ClickDevicesClient({ fetch });
    const result = await client.finalizeDeviceClaim({ deviceId: "d-1", tags: { env: "prod" } });
    expect(result.State).toBe("CLAIMED");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("invokeDeviceMethod posts the device method payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ DeviceMethodResponse: "{\"ok\":true}" }));
    const client = new Iot1ClickDevicesClient({ fetch });
    const result = await client.invokeDeviceMethod({
      deviceId: "d-1",
      deviceMethod: { DeviceType: "button", MethodName: "beep" },
      deviceMethodParameters: "{\"duration\":2}",
    });
    expect(result.DeviceMethodResponse).toBe("{\"ok\":true}");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      deviceMethod: { DeviceType: "button", MethodName: "beep" },
      deviceMethodParameters: "{\"duration\":2}",
    });
  });

  test("listDeviceEvents forwards required and optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Events: [], NextToken: "n1" }));
    const client = new Iot1ClickDevicesClient({ fetch });
    await client.listDeviceEvents({
      deviceId: "d-1",
      fromTimeStamp: "2018-03-28T15:45:12.880Z",
      toTimeStamp: "2018-03-29T15:45:12.880Z",
      maxResults: 25,
      nextToken: "n0",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/devices/d-1/events");
    expect(url.searchParams.get("fromTimeStamp")).toBe("2018-03-28T15:45:12.880Z");
    expect(url.searchParams.get("toTimeStamp")).toBe("2018-03-29T15:45:12.880Z");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("nextToken")).toBe("n0");
  });

  test("listDevices omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Devices: [{ DeviceId: "d-1" }] }));
    const client = new Iot1ClickDevicesClient({ fetch });
    const result = await client.listDevices({ deviceType: "button" });
    expect(result.Devices).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/devices");
    expect(url.searchParams.get("deviceType")).toBe("button");
    expect(url.searchParams.has("maxResults")).toBe(false);
    expect(url.searchParams.has("nextToken")).toBe(false);
  });

  test("untagResource repeats tag keys and tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new Iot1ClickDevicesClient({ fetch });
    await expect(
      client.untagResource({ resourceArn: "arn:aws:iot1click:us-east-1:123:device/d-1", tagKeys: ["a", "b"] })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Aiot1click%3Aus-east-1%3A123%3Adevice%2Fd-1");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("updateDeviceState sends the enabled flag and tagResource posts tags", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}) : new Response(null, { status: 204 })
    );
    const client = new Iot1ClickDevicesClient({ fetch });
    await client.updateDeviceState({ deviceId: "d-1", enabled: false });
    await client.tagResource({ resourceArn: "arn:aws:iot1click:us-east-1:123:device/d-1", tags: { team: "iot" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ enabled: false }));
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe(JSON.stringify({ tags: { team: "iot" } }));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ State: "CLAIMED" })
    );
    const client = new Iot1ClickDevicesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.initiateDeviceClaim({ deviceId: "d-1" })).resolves.toEqual({ State: "CLAIMED" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new Iot1ClickDevicesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.unclaimDevice({ deviceId: "d-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new Iot1ClickDevicesClient({ fetch, maxRetries: 3 });
    await expect(client.getDeviceMethods({ deviceId: "d-1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new Iot1ClickDevicesClient({ fetch, maxRetries: 0 });
    await expect(client.listDevices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new Iot1ClickDevicesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDevices({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new Iot1ClickDevicesClient({});
    expect(() => client.buildUrl("/devices/{deviceId}", { deviceId: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/devices/{deviceId}", {})).toThrow("Missing required path parameter");
    expect(() => new Iot1ClickDevicesClient({ baseUrl: "ftp://example.test" }).buildUrl("/devices")).toThrow(
      "Unsupported protocol"
    );
  });

  test("injects session token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { a: "b" } }));
    const client = new Iot1ClickDevicesClient({
      fetch,
      sessionToken: "session-token",
      headers: { "X-Custom": "value" },
    });
    await client.listTagsForResource({ resourceArn: "arn:aws:iot1click:us-east-1:123:device/d-1" });
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("X-Custom")).toBe("value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("describe_device handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ DeviceDescription: { DeviceId: "d-1" } }));
    const tools = createMcpTools(new Iot1ClickDevicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "describe_device");
    if (!tool) {
      throw new Error("describe_device tool missing");
    }
    const result = await tool.handler({ deviceId: "d-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"DeviceDescription\":{\"DeviceId\":\"d-1\"}}");
  });

  test("list_devices handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new Iot1ClickDevicesClient({ fetch }));
    const invalid = await server.callTool("list_devices", { maxResults: 500 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_devices", { maxResults: 10 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("untag_resource handler reports 204 responses and rejects empty key lists", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new Iot1ClickDevicesClient({ fetch }));
    const rejected = await server.callTool("untag_resource", { resourceArn: "arn:x", tagKeys: [] });
    expect(rejected.isError).toBe(true);
    const ok = await server.callTool("untag_resource", { resourceArn: "arn:x", tagKeys: ["a"] });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(new Iot1ClickDevicesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_KEYS.length);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi");
  });
});
