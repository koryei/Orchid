import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GoogleHomeApiError, GoogleHomeClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): GoogleHomeClient {
  return new GoogleHomeClient({
    baseUrl: "https://home.local:8443/setup",
    token: extra.token ?? "local-auth-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("GoogleHomeClient", () => {
  test("getBluetoothStatus issues a GET on /bluetooth/status with the local auth header", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { audio_mode: 0, connected_devices: [], connecting_devices: [], discovery_enabled: false, scanning_enabled: false })
    );
    const client = makeClient(fetch);
    const status = await client.getBluetoothStatus();
    expect(status.audio_mode).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://home.local:8443/setup/bluetooth/status");
    expect(calls[0]?.headers.get("cast-local-authorization-token")).toBe("local-auth-token");
  });

  test("getAlarmsAndTimers parses the alarm and timer lists", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        alarm: [
          {
            date_pattern: { day: 15, month: 1, year: 2018 },
            time_pattern: { hour: 6, minute: 50, second: 0 },
            fire_time: 1515995400000,
            id: "alarm/xxx",
            status: 1,
          },
        ],
        timer: [{ fire_time: 1516176765589, id: "timer/xxx", original_duration: 20000, status: 1 }],
      })
    );
    const client = makeClient(fetch);
    const result = await client.getAlarmsAndTimers();
    expect(result.alarm).toHaveLength(1);
    expect(result.alarm[0]?.time_pattern.hour).toBe(6);
    expect(result.timer[0]?.id).toBe("timer/xxx");
    expect(calls[0]?.url).toBe("https://home.local:8443/setup/assistant/alarms");
  });

  test("deleteAlarmsAndTimers posts the ids as a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: true }));
    const client = makeClient(fetch);
    const result = await client.deleteAlarmsAndTimers({ ids: ["timer/xxx", "alarm/xxx"] });
    expect(result.success).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ids: ["timer/xxx", "alarm/xxx"] });
  });

  test("getEurekaInfo encodes params, options and nonce as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "Bedroom Speaker", version: 10 }));
    const client = makeClient(fetch);
    const info = await client.getEurekaInfo({ params: "version,audio,name", options: "detail,sign", nonce: 1234512345 });
    expect(info.name).toBe("Bedroom Speaker");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/setup/eureka_info");
    expect(url.searchParams.get("params")).toBe("version,audio,name");
    expect(url.searchParams.get("options")).toBe("detail,sign");
    expect(url.searchParams.get("nonce")).toBe("1234512345");
  });

  test("forgetWifiNetwork accepts an empty 200 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.forgetWifiNetwork({ wpa_id: 0 })).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://home.local:8443/setup/forget_wifi");
  });

  test("legalNotice returns the raw text body", async () => {
    const { fetch } = mockTransport(() => new Response("<html><!-- a long page --></html>", { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.legalNotice()).resolves.toBe("<html><!-- a long page --></html>");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { token: "ADtq..." })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const offer = await client.getOffer();
    expect(offer.token).toBe("ADtq...");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { volume: 1 })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.alarmVolume({ volume: 1 });
    expect(result.volume).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a GoogleHomeApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Not Found" }));
    const client = makeClient(fetch);
    const err = await client.getAppDeviceId({ app_id: "E8C28D3C" }).catch((caught: unknown) => caught);
    expect(err instanceof GoogleHomeApiError).toBe(true);
    const apiError = err as GoogleHomeApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Not Found");
  });

  test("refuses header values containing CRLF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { token: "tok\r\nInjected: 1" });
    await expect(client.getOffer()).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("joins the base path with the API path", () => {
    expect(buildUrl("https://home.local:8443/setup", "/offer")).toBe("https://home.local:8443/setup/offer");
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl("https://home.local:8443/setup/", "/icon.png")).toBe(
      "https://home.local:8443/setup/icon.png"
    );
  });

  test("appends query parameters", () => {
    const url = buildUrl("https://home.local:8443/setup", "/eureka_info", { nonce: 42 });
    expect(url).toBe("https://home.local:8443/setup/eureka_info?nonce=42");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/offer")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("https://home.local:8443/setup", "offer")).toThrow();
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

  test("get_offer handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { token: "ADtq..." }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_offer", {}, client);
    expect(result).toEqual({ token: "ADtq..." });
    expect(calls[0]?.url).toBe("https://home.local:8443/setup/offer");
  });

  test("reboot handler forwards the validated params value", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("reboot", { params: "now" }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ params: "now" });
  });

  test("pair_with_speaker handler forwards the MAC address and profile", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "pair_with_speaker",
      { mac_address: "54:13:79:49:19:22", connect: true, profile: 2 },
      client
    );
    expect(calls[0]?.url).toBe("https://home.local:8443/setup/bluetooth/connect");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      mac_address: "54:13:79:49:19:22",
      connect: true,
      profile: 2,
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("pair_with_speaker");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ mac_address: "not-a-mac", connect: true, profile: 2 }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ mac_address: "54:13:79:49:19:22", connect: true, profile: 2, extra: 1 })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ mac_address: "54:13:79:49:19:22", connect: true, profile: 2 }).success
    ).toBe(true);
  });

  test("reboot schema only accepts the documented params values", () => {
    const tool = MCP_TOOLS_BY_NAME.get("reboot");
    expect(tool?.inputSchema.safeParse({ params: "now" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ params: "fdr" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ params: "later" }).success).toBe(false);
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
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-google.home-2.0-openapi", "test"))).toBe(true);
  });
});
