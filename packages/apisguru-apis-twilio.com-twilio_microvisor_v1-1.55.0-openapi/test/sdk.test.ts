import { describe, expect, test } from "bun:test";
import { MicrovisorApiError, MicrovisorClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): MicrovisorClient {
  const client = new MicrovisorClient({
    baseUrl: "https://microvisor.twilio.com",
    credentials: { username: "AC123", password: "secret" },
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
  return client;
}

const APP_SID = `KA${"a".repeat(32)}`;
const DEVICE_SID = `UV${"b".repeat(32)}`;

describe("MicrovisorClient", () => {
  test("listApp issues a basic-authenticated GET with page query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { apps: [{ sid: APP_SID, unique_name: "demo" }], meta: { page: 0, page_size: 50 } })
    );
    const client = makeClient(fetch);
    const result = await client.listApp({ PageSize: 10, Page: 1, PageToken: "PT1" });
    expect(result.apps).toEqual([{ sid: APP_SID, unique_name: "demo" }]);
    expect(result.meta?.page_size).toBe(50);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://microvisor.twilio.com/v1/Apps?PageSize=10&Page=1&PageToken=PT1");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("createAccountConfig posts an urlencoded form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { key: "k1", value: "v1" }));
    const client = makeClient(fetch);
    const created = await client.createAccountConfig({ Key: "k1", Value: "v1" });
    expect(created.key).toBe("k1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(String(calls[0]?.body)).toBe("Key=k1&Value=v1");
  });

  test("updateDeviceConfig interpolates both path parameters and sends only the value", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { key: "k1", value: "v2" }));
    const client = makeClient(fetch);
    const updated = await client.updateDeviceConfig(DEVICE_SID, "k1", { Value: "v2" });
    expect(updated.value).toBe("v2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://microvisor.twilio.com/v1/Devices/${DEVICE_SID}/Configs/k1`);
    expect(String(calls[0]?.body)).toBe("Value=v2");
  });

  test("deleteAccountSecret accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteAccountSecret("k1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://microvisor.twilio.com/v1/Secrets/k1");
  });

  test("updateDevice serialises boolean form fields", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: DEVICE_SID }));
    const client = makeClient(fetch);
    await client.updateDevice(DEVICE_SID, { LoggingEnabled: true, RestartApp: false, UniqueName: "dev-1" });
    expect(String(calls[0]?.body)).toBe("LoggingEnabled=true&RestartApp=false&UniqueName=dev-1");
  });

  test("fetchAppManifest reads the manifest resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { app_sid: APP_SID, hash: "sha256:abc" }));
    const client = makeClient(fetch);
    const manifest = await client.fetchAppManifest(APP_SID);
    expect(manifest.hash).toBe("sha256:abc");
    expect(calls[0]?.url).toBe(`https://microvisor.twilio.com/v1/Apps/${APP_SID}/Manifest`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { devices: [{ sid: DEVICE_SID }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const devices = await client.listDevice();
    expect(devices.devices).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { key: "k1" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const secret = await client.fetchAccountSecret("k1");
    expect(secret.key).toBe("k1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a MicrovisorApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchApp(APP_SID).catch((caught: unknown) => caught);
    expect(err instanceof MicrovisorApiError).toBe(true);
    const apiError = err as MicrovisorApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: number }).code).toBe(20404);
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new MicrovisorClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { username: "AC1", password: `tok-${counter}` };
      },
    });
    await client.fetchDevice(DEVICE_SID);
    await client.fetchDevice(DEVICE_SID);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC1:tok-1")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC1:tok-2")}`);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://microvisor.twilio.com",
      "/v1/Devices/{DeviceSid}/Configs",
      { DeviceSid: "dev 1" },
      { PageSize: 10, PageToken: undefined }
    );
    expect(url).toBe("https://microvisor.twilio.com/v1/Devices/dev%201/Configs?PageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://microvisor.twilio.com", "/v1/Apps/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Apps")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://microvisor.twilio.com", "/v1/Apps/{Sid}")).toThrow(
      "Missing required path parameter: Sid"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://microvisor.twilio.com", "/v1/Apps", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("list_device handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { devices: [{ sid: DEVICE_SID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_device", { PageSize: 5 }, client);
    expect(result).toEqual({ devices: [{ sid: DEVICE_SID }] });
    expect(calls[0]?.url).toBe("https://microvisor.twilio.com/v1/Devices?PageSize=5");
  });

  test("create_device_secret handler validates and forwards the form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { key: "k1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("create_device_secret", { DeviceSid: DEVICE_SID, Key: "k1", Value: "v1" }, client);
    expect(result).toEqual({ key: "k1" });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.body)).toBe("Key=k1&Value=v1");
  });

  test("fetch_app_manifest handler interpolates the app SID", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { app_sid: APP_SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_app_manifest", { AppSid: APP_SID }, client);
    expect(result).toEqual({ app_sid: APP_SID });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://microvisor.twilio.com/v1/Apps/${APP_SID}/Manifest`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_app");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: APP_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: "not-a-sid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: APP_SID }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(ep.method);
    }
  });
});
