import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrusthubClient,
  buildUrl,
  createClient,
  encodeForm,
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

const BASE = "https://trusthub.sandbox.test";

describe("SDK endpoint manifest", () => {
  test("declares 52 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(52);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(52);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/v1/"))).toBe(true);
  });
});

describe("TrusthubClient", () => {
  test("lists customer profiles with paging and filter query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ meta: { page: 0, page_size: 2 }, results: [{ sid: "BU1" }, { sid: "BU2" }] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const page = await client.listCustomerProfile({
      status: "draft",
      friendlyName: "primary",
      policySid: "RN00000000000000000000000000000000",
      pageSize: 2,
      page: 0,
    });
    expect(page.results?.length).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/CustomerProfiles");
    expect(url.searchParams.get("Status")).toBe("draft");
    expect(url.searchParams.get("FriendlyName")).toBe("primary");
    expect(url.searchParams.get("PageSize")).toBe("2");
    expect(url.searchParams.get("Page")).toBe("0");
  });

  test("creates a customer profile with a form encoded body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ sid: "BU1", status: "draft" }) }]);
    const client = new TrusthubClient({ baseUrl: BASE, fetch });
    const profile = await client.createCustomerProfile({
      FriendlyName: "Primary profile",
      Email: "ops@example.test",
      PolicySid: "RN00000000000000000000000000000000",
    });
    expect(profile.sid).toBe("BU1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("FriendlyName")).toBe("Primary profile");
    expect(form.get("Email")).toBe("ops@example.test");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "BU1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.fetchCustomerProfile("BU 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/CustomerProfiles/BU%201");
    expect(() => buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", {})).toThrow();
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ sid: "IT1" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const endUser = await client.fetchEndUser("IT1");
    expect(endUser.sid).toBe("IT1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: 20404, message: "not found" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.fetchTrustProduct("BUmissing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends basic auth from account SID and token, and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch, accountSid: "AC1", authToken: "secret" });
    await client.fetchPolicies("RN1");
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("AC1:secret")}`);
    expect(() => createClient({ bearerToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("deletes a resource and resolves without a body", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.deleteSupportingDocument("RD1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/SupportingDocuments/RD1`);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listPolicies()).rejects.toThrow();
  });

  test("serializes arrays and objects in form bodies", () => {
    const encoded = encodeForm({ A: "x", B: 2, C: ["p", "q"], D: { k: "v" }, E: undefined });
    const params = new URLSearchParams(encoded);
    expect(params.getAll("C")).toEqual(["p", "q"]);
    expect(params.get("D")).toBe('{"k":"v"}');
    expect(params.has("E")).toBe(false);
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(listTools().length).toBe(MCP_TOOLS.length);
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
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "BU1", friendly_name: "chat" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("trusthub_FetchCustomerProfile", { sid: "BU1" }, context);
    expect(result).toEqual({ sid: "BU1", friendly_name: "chat" });
    expect(calls[0]?.url).toBe(`${BASE}/v1/CustomerProfiles/BU1`);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("trusthub_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("trusthub_FetchCustomerProfile", { sid: "" }, context)).rejects.toThrow();
    await expect(callTool("trusthub_ListEndUser", { extra: 1 }, context)).rejects.toThrow();
  });

  test("creates a trust product evaluation through the tool registry", async () => {
    const { fetch, calls } = mockFetch([
      { status: 201, body: JSON.stringify({ sid: "EL1", status: "compliant" }) },
    ]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "trusthub_CreateTrustProductEvaluation",
      { trustProductSid: "BU00000000000000000000000000000000", policySid: "RN00000000000000000000000000000000" },
      context
    );
    expect(result).toEqual({ sid: "EL1", status: "compliant" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/TrustProducts/BU00000000000000000000000000000000/Evaluations`);
    expect(new URLSearchParams(calls[0]?.body ?? "").get("PolicySid")).toBe(
      "RN00000000000000000000000000000000"
    );
  });
});
