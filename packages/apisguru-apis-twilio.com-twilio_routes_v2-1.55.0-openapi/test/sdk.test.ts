import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const phoneNumberPayload = {
  account_sid: "AC00000000000000000000000000000000",
  sid: "QQ00000000000000000000000000000000",
  phone_number: "+15551234567",
  friendly_name: "main line",
  voice_region: "us1",
  date_created: "2024-01-01T00:00:00Z",
  date_updated: "2024-01-02T00:00:00Z",
  url: "https://routes.twilio.com/v2/PhoneNumbers/+15551234567",
};

const sipDomainPayload = {
  account_sid: "AC00000000000000000000000000000000",
  sid: "QQ00000000000000000000000000000001",
  sip_domain: "example.sip.twilio.com",
  friendly_name: "sip domain",
  voice_region: "us1",
};

const trunkPayload = {
  account_sid: "AC00000000000000000000000000000000",
  sid: "QQ00000000000000000000000000000002",
  sip_trunk_domain: "https://example.pstn.twilio.com",
  friendly_name: "trunk",
  voice_region: "us1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v2/PhoneNumbers/{PhoneNumber}",
      "POST /v2/PhoneNumbers/{PhoneNumber}",
      "GET /v2/SipDomains/{SipDomain}",
      "POST /v2/SipDomains/{SipDomain}",
      "GET /v2/Trunks/{SipTrunkDomain}",
      "POST /v2/Trunks/{SipTrunkDomain}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fetchPhoneNumber hits the encoded instance path with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json(phoneNumberPayload));
    const client = new OrchidClient({ fetch, accountSid: "AC123", authToken: "secret" });
    const result = await client.fetchPhoneNumber("+15551234567");
    expect(result).toEqual(phoneNumberPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://routes.twilio.com/v2/PhoneNumbers/%2B15551234567");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic QUMxMjM6c2VjcmV0");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updatePhoneNumber posts a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...phoneNumberPayload, voice_region: "ie1" }));
    const client = createClient({ fetch, authorization: "Bearer token" });
    await client.updatePhoneNumber("+15551234567", { FriendlyName: "main line", VoiceRegion: "ie1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("main line");
    expect(body.get("VoiceRegion")).toBe("ie1");
  });

  test("fetchSipDomain and updateSipDomain target the SipDomains path", async () => {
    const { fetch, calls } = mockFetch(() => json(sipDomainPayload));
    const client = new OrchidClient({ fetch });
    await client.fetchSipDomain("example.sip.twilio.com");
    await client.updateSipDomain("example.sip.twilio.com", { VoiceRegion: "au1" });
    expect(calls[0]?.url).toBe("https://routes.twilio.com/v2/SipDomains/example.sip.twilio.com");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("VoiceRegion")).toBe("au1");
    expect(calls[1]?.headers.get("Authorization")).toBeNull();
  });

  test("fetchTrunks and updateTrunks target the Trunks path", async () => {
    const { fetch, calls } = mockFetch(() => json(trunkPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://proxy.example.test/" });
    const fetched = await client.fetchTrunks("https://example.pstn.twilio.com");
    expect(fetched).toEqual(trunkPayload);
    await client.updateTrunks("https://example.pstn.twilio.com", { FriendlyName: "trunk" });
    expect(calls[0]?.url).toBe("https://proxy.example.test/v2/Trunks/https%3A%2F%2Fexample.pstn.twilio.com");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("FriendlyName")).toBe("trunk");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(trunkPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchTrunks("https://example.pstn.twilio.com")).resolves.toEqual(trunkPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchSipDomain("example.sip.twilio.com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchPhoneNumber("+15551234567")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchTrunks("https://example.pstn.twilio.com")).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.fetchPhoneNumber("+15551234567", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/Trunks/x")).toThrow("Unsupported protocol");
    expect(client.fetchPhoneNumber("")).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", () => {
    const client = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" } });
    expect(client.fetchTrunks("https://example.pstn.twilio.com")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v2/PhoneNumbers/{PhoneNumber}",
      "POST /v2/PhoneNumbers/{PhoneNumber}",
      "GET /v2/SipDomains/{SipDomain}",
      "POST /v2/SipDomains/{SipDomain}",
      "GET /v2/Trunks/{SipTrunkDomain}",
      "POST /v2/Trunks/{SipTrunkDomain}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_trunks handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(trunkPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_trunks");
    if (!tool) {
      throw new Error("fetch_trunks tool missing");
    }
    const result = await tool.handler({ sipTrunkDomain: "https://example.pstn.twilio.com" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(trunkPayload);
  });

  test("update_phone_number handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_phone_number", { phoneNumber: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("update_phone_number", {
      phoneNumber: "+15551234567",
      voiceRegion: "us1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
