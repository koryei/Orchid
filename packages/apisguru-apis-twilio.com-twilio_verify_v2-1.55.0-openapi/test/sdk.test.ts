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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

const SERVICE_SID = "VAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const ENTITY_ID = "entity-identity-1";
const FACTOR_SID = "YFaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const CHALLENGE_SID = "YCaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

describe("SDK endpoint manifest", () => {
  test("declares every operation exactly once with an operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(53);
    expect(keys).toContain("GET /v2/Services");
    expect(keys).toContain("POST /v2/Services/{ServiceSid}/VerificationCheck");
    expect(keys).toContain("DELETE /v2/SafeList/Numbers/{PhoneNumber}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listService sends pagination query parameters and Basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [], meta: { page: 0 } }));
    const client = new OrchidClient({ fetch, accountSid: "AC123", authToken: "secret" });
    const result = await client.listService({ PageSize: 20, Page: 1, PageToken: "tok" });
    expect(result).toEqual({ services: [], meta: { page: 0 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://verify.twilio.com");
    expect(url.pathname).toBe("/v2/Services");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("Page")).toBe("1");
    expect(url.searchParams.get("PageToken")).toBe("tok");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("createService posts URL-encoded form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: SERVICE_SID }, 201));
    const client = createClient({ fetch });
    const created = await client.createService({ FriendlyName: "My Service", CodeLength: 6 });
    expect(created).toEqual({ sid: SERVICE_SID });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("My Service");
    expect(body.get("CodeLength")).toBe("6");
  });

  test("path parameters are substituted and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "YE1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/twilio/" });
    await client.fetchEntity({ ServiceSid: SERVICE_SID, Identity: "user one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/twilio/v2/Services/${SERVICE_SID}/Entities/user%20one`);
  });

  test("createVerification serializes array form fields as repeated keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "VE1", status: "pending" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createVerification({
      ServiceSid: SERVICE_SID,
      To: "+15551234567",
      Channel: "sms",
      Tags: "{\"team\":\"payments\"}",
    });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("To")).toBe("+15551234567");
    expect(body.get("Channel")).toBe("sms");
    expect(body.get("Tags")).toBe("{\"team\":\"payments\"}");
  });

  test("createChallenge appends repeated Detail.Fields entries", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: CHALLENGE_SID }, 201));
    const client = new OrchidClient({ fetch });
    await client.createChallenge({
      ServiceSid: SERVICE_SID,
      Identity: ENTITY_ID,
      FactorSid: FACTOR_SID,
      "Details.Fields": [{ label: "ip", value: "1.2.3.4" }],
    });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FactorSid")).toBe(FACTOR_SID);
    expect(body.get("Details.Fields")).toBe("{\"label\":\"ip\",\"value\":\"1.2.3.4\"}");
  });

  test("deleteSafelist resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteSafelist({ PhoneNumber: "+15551234567" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/SafeList/Numbers/%2B15551234567");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ templates: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVerificationTemplate()).resolves.toEqual({ templates: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listService().catch((err: unknown) => err);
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
    await expect(client.fetchService({ Sid: SERVICE_SID })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listService()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/Services")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.fetchEntity({ ServiceSid: SERVICE_SID, Identity: "../etc/passwd" })).toThrow(
      "Unsafe path parameter"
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
    await expect(client.listService({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ services: [{ sid: SERVICE_SID }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_service");
    if (!tool) {
      throw new Error("list_service tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"services\":[{\"sid\":\"VAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"}]}");
  });

  test("fetch_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_service", { Sid: "not-a-service-sid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_service", { Sid: SERVICE_SID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_verification_check validates its strict schema and succeeds", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: "VE1", valid: true }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("create_verification_check", { ServiceSid: SERVICE_SID, Extra: 1 });
    expect(bad.isError).toBe(true);
    const ok = await server.callTool("create_verification_check", {
      ServiceSid: SERVICE_SID,
      Code: "123456",
      To: "+15551234567",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Code")).toBe("123456");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
