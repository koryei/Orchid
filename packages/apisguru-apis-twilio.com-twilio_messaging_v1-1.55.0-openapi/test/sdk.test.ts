import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TwilioMessagingClient,
  buildUrl,
  createClient,
  pathParamNames,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const MG = `MG${"a".repeat(32)}`;
const QE = `QE${"b".repeat(32)}`;
const BN = `BN${"c".repeat(32)}`;
const DN = `DN${"d".repeat(32)}`;
const HH = `HH${"e".repeat(32)}`;

describe("SDK endpoint manifest", () => {
  test("declares every Twilio Messaging operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(50);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(50);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "CreateService")).toBe(true);
    expect(
      SDK_ENDPOINTS.some((endpoint) => endpoint.method === "DELETE" && endpoint.path === "/v1/Services/{Sid}")
    ).toBe(true);
  });

  test("extracts ordered path parameter names", () => {
    expect(pathParamNames("/v1/Services/{Sid}")).toEqual(["Sid"]);
    expect(pathParamNames("/v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid}")).toEqual([
      "BrandSid",
      "BrandVettingSid",
    ]);
    expect(pathParamNames("/v1/Services")).toEqual([]);
  });
});

describe("TwilioMessagingClient", () => {
  test("lists services with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ services: [{ sid: MG, friendly_name: "primary" }], meta: { page: 0 } }) },
    ]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    const page = await client.listService({ pageSize: 20, page: 0, pageToken: "tok" });
    expect(page.services?.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Services");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("Page")).toBe("0");
    expect(url.searchParams.get("PageToken")).toBe("tok");
  });

  test("creates a service with an urlencoded body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ sid: MG }) }]);
    const client = new TwilioMessagingClient({ baseUrl: "https://messaging.test", fetch });
    const service = await client.createService({
      FriendlyName: "My Service",
      ValidityPeriod: 300,
      SmartEncoding: true,
    });
    expect(service.sid).toBe(MG);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("My Service");
    expect(body.get("ValidityPeriod")).toBe("300");
    expect(body.get("SmartEncoding")).toBe("true");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "XE1" }) }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    await client.fetchChannelSender(MG, "XE 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Services/${MG}/ChannelSenders/XE%201`);
    expect(() => buildUrl("https://messaging.test", "/v1/Services/{Sid}", { Sid: "../admin" })).toThrow();
    expect(() => buildUrl("https://messaging.test", "/v1/Services/{Sid}", {})).toThrow();
  });

  test("rejects unknown operation ids and unsafe base urls", async () => {
    const client = createClient({ baseUrl: "https://messaging.test", fetch: mockFetch([{}]).fetch });
    await expect(client.request("NoSuchOperation")).rejects.toThrow("Unknown operation");
    expect(() => buildUrl("ftp://messaging.test", "/v1/Services")).toThrow();
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ sid: MG, friendly_name: "ok" }) },
    ]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch, baseDelayMs: 1 });
    const service = await client.fetchService(MG);
    expect(service.friendly_name).toBe("ok");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: 20404, message: "not found" }) }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch, baseDelayMs: 1 });
    const failure = client.fetchService(MG);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends basic auth derived from the account SID and auth token", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: MG }) }]);
    const client = createClient({
      baseUrl: "https://messaging.test",
      fetch,
      accountSid: "AC123",
      authToken: "secret",
    });
    await client.fetchService(MG);
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\0b" } })).toThrow();
  });

  test("handles 204 delete responses with an empty body", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    const result = await client.deleteUsAppToPerson(MG, QE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Services/${MG}/Compliance/Usa2p/${QE}`);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://messaging.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.fetchUsecase()).rejects.toThrow();
  });

  test("appends repeated array form values and skips undefined ones", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ sid: QE }) }]);
    const client = createClient({ baseUrl: "https://messaging.test", fetch });
    await client.createUsAppToPerson(MG, {
      MessageSamples: ["first sample message here", "second sample message here"],
      HasEmbeddedLinks: false,
      Description: undefined,
    });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.getAll("MessageSamples")).toEqual(["first sample message here", "second sample message here"]);
    expect(body.has("Description")).toBe(false);
    expect(body.get("HasEmbeddedLinks")).toBe("false");
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: MG, friendly_name: "chat" }) }]);
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch });
    const result = await callTool("twilio_messaging_fetchService", { Sid: MG }, context);
    expect(result).toEqual({ sid: MG, friendly_name: "chat" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Services/${MG}`);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://messaging.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("twilio_messaging_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("twilio_messaging_fetchService", { Sid: "not-a-sid" }, context)).rejects.toThrow();
    await expect(callTool("twilio_messaging_fetchUsecase", { extra: 1 }, context)).rejects.toThrow();
  });

  test("sends a tollfree verification update through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 202, body: JSON.stringify({ sid: HH }) }]);
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch });
    await callTool(
      "twilio_messaging_updateTollfreeVerification",
      { Sid: HH, EditReason: "Website fixed", BusinessName: "Acme" },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Tollfree/Verifications/${HH}`);
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("EditReason")).toBe("Website fixed");
    expect(body.get("BusinessName")).toBe("Acme");
    expect(body.has("Sid")).toBe(false);
  });

  test("creates a brand vetting through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ brand_sid: BN }) }]);
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch });
    await callTool(
      "twilio_messaging_createBrandVetting",
      { BrandSid: BN, VettingProvider: "campaign-verify", VettingId: "v-1" },
      context
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/a2p/BrandRegistrations/${BN}/Vettings`);
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("VettingProvider")).toBe("campaign-verify");
    expect(body.get("VettingId")).toBe("v-1");
  });

  test("deactivations use the Date query parameter", async () => {
    const { fetch, calls } = mockFetch([{ status: 307, body: JSON.stringify({ redirect_to: "https://x" }) }]);
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch });
    const result = await callTool("twilio_messaging_fetchDeactivation", { Date: "2024-01-01" }, context);
    expect(result).toEqual({ redirect_to: "https://x" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Date")).toBe("2024-01-01");
  });

  test("domain certificate tools target the domain path", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ domain_sid: DN }) }]);
    const context = createToolContext({ baseUrl: "https://messaging.test", fetch });
    const result = await callTool("twilio_messaging_fetchDomainCertV4", { DomainSid: DN }, context);
    expect(result).toEqual({ domain_sid: DN });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/LinkShortening/Domains/${DN}/Certificate`);
  });
});
