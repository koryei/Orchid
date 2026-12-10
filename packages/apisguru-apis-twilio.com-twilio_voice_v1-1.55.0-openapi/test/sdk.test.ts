import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { VoiceApiError, VoiceClient, SDK_ENDPOINTS, buildUrl, encodeForm } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { HttpMethod } from "../src/types";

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
): VoiceClient {
  return new VoiceClient({
    baseUrl: "https://voice.twilio.com",
    accountSid: "AC11111111111111111111111111111111",
    authToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const BYOC_SID = `BY${"a".repeat(32)}`;
const IP_SID = `IL${"b".repeat(32)}`;
const POLICY_SID = `NY${"c".repeat(32)}`;

describe("VoiceClient", () => {
  test("listByocTrunks issues a basic-authenticated GET with paging query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { byoc_trunks: [{ sid: BYOC_SID }], meta: {} }));
    const client = makeClient(fetch);
    const page = await client.listByocTrunks({ PageSize: 25, Page: 0 });
    expect(page.byoc_trunks).toEqual([{ sid: BYOC_SID }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://voice.twilio.com/v1/ByocTrunks?PageSize=25&Page=0");
    expect(calls[0]?.headers.get("Authorization")).toBe(
      `Basic ${btoa("AC11111111111111111111111111111111:test-token")}`
    );
  });

  test("createByocTrunk posts a urlencoded form body preserving property casing", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: BYOC_SID, friendly_name: "trunk" }));
    const client = makeClient(fetch);
    const trunk = await client.createByocTrunk({
      FriendlyName: "trunk",
      VoiceUrl: "https://example.com/voice",
      VoiceMethod: "POST",
      CnamLookupEnabled: true,
    });
    expect(trunk.sid).toBe(BYOC_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = String(calls[0]?.body);
    expect(body).toContain("FriendlyName=trunk");
    expect(body).toContain("VoiceMethod=POST");
    expect(body).toContain("CnamLookupEnabled=true");
  });

  test("createByocTrunk rejects an unsupported HTTP method value", () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, {}));
    const client = makeClient(fetch);
    const unsupported = "TRACE" as HttpMethod;
    expect(() => client.createByocTrunk({ VoiceMethod: unsupported })).toThrow("Unsupported HTTP method value");
    expect(calls).toHaveLength(0);
  });

  test("deleteArchivedCall interpolates Date and Sid and accepts 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const callSid = `CA${"d".repeat(32)}`;
    await expect(client.deleteArchivedCall("2024-01-31", callSid)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://voice.twilio.com/v1/Archives/2024-01-31/Calls/${callSid}`);
  });

  test("updateIpRecord interpolates the SID path parameter and sends the form", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: IP_SID, friendly_name: "edge" }));
    const client = makeClient(fetch);
    const record = await client.updateIpRecord(IP_SID, { FriendlyName: "edge" });
    expect(record.friendly_name).toBe("edge");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://voice.twilio.com/v1/IpRecords/${IP_SID}`);
    expect(String(calls[0]?.body)).toBe("FriendlyName=edge");
  });

  test("createConnectionPolicyTarget posts the required Target field", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: `NE${"e".repeat(32)}` }));
    const client = makeClient(fetch);
    await client.createConnectionPolicyTarget(POLICY_SID, {
      Target: "sip:alice@example.com",
      Priority: 5,
      Weight: 10,
      Enabled: true,
    });
    expect(calls[0]?.url).toBe(`https://voice.twilio.com/v1/ConnectionPolicies/${POLICY_SID}/Targets`);
    const body = String(calls[0]?.body);
    expect(body).toContain("Target=sip%3Aalice%40example.com");
    expect(body).toContain("Priority=5");
  });

  test("listDialingPermissionsCountries forwards every filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { content: [{ iso_code: "US" }], meta: {} }));
    const client = makeClient(fetch);
    const page = await client.listDialingPermissionsCountries({
      IsoCode: "US",
      LowRiskNumbersEnabled: true,
      PageSize: 10,
    });
    expect(page.content).toEqual([{ iso_code: "US" }]);
    expect(calls[0]?.url).toBe(
      "https://voice.twilio.com/v1/DialingPermissions/Countries?IsoCode=US&LowRiskNumbersEnabled=true&PageSize=10"
    );
  });

  test("updateDialingPermissionsSettings accepts a 202 response", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(202, { dialing_permissions_inheritance: true })
    );
    const client = makeClient(fetch);
    const settings = await client.updateDialingPermissionsSettings({ DialingPermissionsInheritance: true });
    expect(settings.dialing_permissions_inheritance).toBe(true);
    expect(calls[0]?.url).toBe("https://voice.twilio.com/v1/Settings");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { source_ip_mappings: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listSourceIpMappings();
    expect(page.source_ip_mappings).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { dialing_permissions_inheritance: false })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const settings = await client.fetchDialingPermissionsSettings();
    expect(settings.dialing_permissions_inheritance).toBe(false);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VoiceApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: 20404, message: "The requested resource was not found", status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchIpRecord(IP_SID).catch((caught: unknown) => caught);
    expect(err instanceof VoiceApiError).toBe(true);
    const apiError = err as VoiceApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("The requested resource was not found");
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new VoiceClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { accountSid: `AC${"1".repeat(32)}`, authToken: `token-${counter}` };
      },
    });
    await client.fetchDialingPermissionsSettings();
    await client.fetchDialingPermissionsSettings();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"1".repeat(32)}:token-1`)}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa(`AC${"1".repeat(32)}:token-2`)}`);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://voice.twilio.com/v1", "/DialingPermissions/Countries/{IsoCode}", { IsoCode: "US" }, {
      PageSize: 10,
      PageToken: undefined,
    });
    expect(url).toBe("https://voice.twilio.com/v1/DialingPermissions/Countries/US?PageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://voice.twilio.com", "/v1/IpRecords/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Settings")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://voice.twilio.com", "/v1/IpRecords/{Sid}")).toThrow(
      "Missing required path parameter: Sid"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://voice.twilio.com", "/v1/Settings", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("encodeForm", () => {
  test("drops undefined values and stringifies scalars", () => {
    expect(encodeForm({ A: 1, B: true, C: undefined, D: "x y" })).toBe("A=1&B=true&D=x+y");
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

  test("list_byoc_trunks handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { byoc_trunks: [{ sid: BYOC_SID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_byoc_trunks", { PageSize: 5 }, client);
    expect(result).toEqual({ byoc_trunks: [{ sid: BYOC_SID }] });
    expect(calls[0]?.url).toBe("https://voice.twilio.com/v1/ByocTrunks?PageSize=5");
  });

  test("create_byoc_trunk handler validates and forwards the form", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: BYOC_SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_byoc_trunk",
      { FriendlyName: "inbound", VoiceMethod: "POST", VoiceUrl: "https://example.com/v" },
      client
    );
    expect(result).toEqual({ sid: BYOC_SID });
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.body)).toContain("FriendlyName=inbound");
  });

  test("update_source_ip_mapping handler interpolates the SID", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { sid: `IB${"f".repeat(32)}`, sip_domain_sid: `SD${"0".repeat(32)}` })
    );
    const client = makeClient(fetch);
    const mappingSid = `IB${"f".repeat(32)}`;
    const result = await callMcpTool(
      "update_source_ip_mapping",
      { Sid: mappingSid, SipDomainSid: `SD${"0".repeat(32)}` },
      client
    );
    expect(result).toEqual({ sid: mappingSid, sip_domain_sid: `SD${"0".repeat(32)}` });
    expect(calls[0]?.url).toBe(`https://voice.twilio.com/v1/SourceIpMappings/${mappingSid}`);
    expect(String(calls[0]?.body)).toBe(`SipDomainSid=SD${"0".repeat(32)}`);
  });

  test("fetch_dialing_permissions_settings handler is parameterless", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dialing_permissions_inheritance: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("fetch_dialing_permissions_settings", {}, client);
    expect(result).toEqual({ dialing_permissions_inheritance: true });
    expect(calls[0]?.url).toBe("https://voice.twilio.com/v1/Settings");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_ip_record");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: IP_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: IP_SID }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ Sid: "short" }).success).toBe(false);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("MCP tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi", "test"))
    ).toBe(true);
  });
});
