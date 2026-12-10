import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TwilioTrunkingClient,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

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

const TRUNK_SID = "TKaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const SECOND_TRUNK_SID = "TKbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const CREDENTIAL_LIST_SID = "CLaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const IP_ACL_SID = "ALaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const ORIGINATION_SID = "OUaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const PHONE_NUMBER_SID = "PNaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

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

describe("SDK endpoint manifest", () => {
  test("declares one unique operation per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(24);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("POST /v1/Trunks/{TrunkSid}/Recording")).toBe(true);
    expect(keys.has("DELETE /v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}")).toBe(true);
  });
});

describe("TwilioTrunkingClient", () => {
  test("lists trunks with paging query parameters and parses the page", async () => {
    const { fetch, calls } = mockFetch([
      {
        body: JSON.stringify({
          trunks: [{ sid: TRUNK_SID, friendly_name: "primary" }],
          meta: { page: 0, page_size: 2, key: "trunks" },
        }),
      },
    ]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch });
    const page = await client.listTrunks({ PageSize: 2, Page: 0, PageToken: "PA111" });
    expect(page.trunks?.length).toBe(1);
    expect(page.meta?.page_size).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Trunks");
    expect(url.searchParams.get("PageSize")).toBe("2");
    expect(url.searchParams.get("Page")).toBe("0");
    expect(url.searchParams.get("PageToken")).toBe("PA111");
  });

  test("creates a trunk with a url-encoded form body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ sid: TRUNK_SID }) }]);
    const client = new TwilioTrunkingClient({ baseUrl: "https://trunking.test", fetch });
    const trunk = await client.createTrunk({
      FriendlyName: "primary trunk",
      DomainName: "example.pstn.twilio.com",
      CnamLookupEnabled: true,
      TransferMode: "enable-all",
    });
    expect(trunk.sid).toBe(TRUNK_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("primary trunk");
    expect(body.get("DomainName")).toBe("example.pstn.twilio.com");
    expect(body.get("CnamLookupEnabled")).toBe("true");
    expect(body.get("TransferMode")).toBe("enable-all");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: TRUNK_SID }) }]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch });
    await client.fetchTrunk(TRUNK_SID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Trunks/${TRUNK_SID}`);
    expect(() => buildUrl("https://trunking.test", "/v1/Trunks/{Sid}", { Sid: "../admin" })).toThrow();
    expect(() => buildUrl("https://trunking.test", "/v1/Trunks/{Sid}", { Sid: "" })).toThrow();
    expect(() => buildUrl("https://trunking.test", "/v1/Trunks/{Sid}", {})).toThrow();
  });

  test("retries a 503 response and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ sid: TRUNK_SID, friendly_name: "retried" }) },
    ]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch, baseDelayMs: 1 });
    const trunk = await client.fetchTrunk(TRUNK_SID);
    expect(trunk.friendly_name).toBe("retried");
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After while backing off from a 429 response", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" } },
      { body: JSON.stringify({ mode: "record-from-answer", trim: "trim-silence" }) },
    ]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch, baseDelayMs: 1 });
    const recording = await client.updateRecording(TRUNK_SID, { Mode: "record-from-answer" });
    expect(recording.mode).toBe("record-from-answer");
    expect(calls.length).toBe(2);
    expect(calls[1]?.url.endsWith(`/v1/Trunks/${TRUNK_SID}/Recording`)).toBe(true);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: 20404, message: "not found" }) }]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch, baseDelayMs: 1 });
    const failure = client.fetchTrunk(TRUNK_SID);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends basic auth derived from the account SID and auth token", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: TRUNK_SID }) }]);
    const client = createClient({
      baseUrl: "https://trunking.test",
      fetch,
      accountSid: "ACaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      authToken: "secret",
    });
    await client.fetchTrunk(TRUNK_SID);
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("ACaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:secret")}`);
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ authToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("handles the trunk sub-resource CRUD verbs", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ sid: CREDENTIAL_LIST_SID }) },
      { body: JSON.stringify({ sid: IP_ACL_SID }) },
      { body: JSON.stringify({ sid: ORIGINATION_SID }) },
      { body: JSON.stringify({ sid: PHONE_NUMBER_SID }) },
      { body: "" },
    ]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch });
    await client.createCredentialList(TRUNK_SID, CREDENTIAL_LIST_SID);
    await client.createIpAccessControlList(TRUNK_SID, IP_ACL_SID);
    await client.createOriginationUrl(TRUNK_SID, { Weight: 10, Priority: 1, Enabled: true, FriendlyName: "dc", SipUrl: "sip:dc.test" });
    await client.createPhoneNumber(TRUNK_SID, PHONE_NUMBER_SID);
    await client.deletePhoneNumber(TRUNK_SID, PHONE_NUMBER_SID);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "DELETE"]);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`/v1/Trunks/${TRUNK_SID}/CredentialLists`);
    expect(paths[1]).toBe(`/v1/Trunks/${TRUNK_SID}/IpAccessControlLists`);
    expect(paths[2]).toBe(`/v1/Trunks/${TRUNK_SID}/OriginationUrls`);
    expect(paths[3]).toBe(`/v1/Trunks/${TRUNK_SID}/PhoneNumbers`);
    expect(paths[4]).toBe(`/v1/Trunks/${TRUNK_SID}/PhoneNumbers/${PHONE_NUMBER_SID}`);
    expect(new URLSearchParams(calls[2]?.body ?? "").get("SipUrl")).toBe("sip:dc.test");
  });

  test("deletes a trunk and returns an empty payload for 204 responses", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: "https://trunking.test", fetch });
    const result = await client.deleteTrunk(SECOND_TRUNK_SID);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Trunks/${SECOND_TRUNK_SID}`);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://trunking.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.fetchRecording(TRUNK_SID)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: TRUNK_SID, region: "us1" }) }]);
    const context = createToolContext({ baseUrl: "https://trunking.test", fetch });
    const result = await callTool("trunking_FetchTrunk", { sid: TRUNK_SID }, context);
    expect(result).toEqual({ sid: TRUNK_SID, region: "us1" });
    expect(calls[0]?.url.endsWith(`/v1/Trunks/${TRUNK_SID}`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://trunking.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("trunking_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("trunking_FetchTrunk", { sid: "not-a-trunk-sid" }, context)).rejects.toThrow();
    await expect(callTool("trunking_FetchRecording", { extra: 1 }, context)).rejects.toThrow();
  });

  test("updates recording settings through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 202, body: JSON.stringify({ mode: "do-not-record", trim: "do-not-trim" }) }]);
    const context = createToolContext({ baseUrl: "https://trunking.test", fetch });
    const result = await callTool(
      "trunking_UpdateRecording",
      { trunkSid: TRUNK_SID, Mode: "do-not-record", Trim: "do-not-trim" },
      context
    );
    expect(result).toEqual({ mode: "do-not-record", trim: "do-not-trim" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Mode")).toBe("do-not-record");
  });
});
