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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const AWS_SID = `CR${"0".repeat(31)}1`;
const KEY_SID = `CR${"a".repeat(32)}`;
const PHONE = "+15558675309";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(16);
    expect(keys).toContain("POST /v1/AuthTokens/Promote");
    expect(keys).toContain("DELETE /v1/AuthTokens/Secondary");
    expect(keys).toContain("POST /v1/AuthTokens/Secondary");
    expect(keys).toContain("GET /v1/Credentials/AWS");
    expect(keys).toContain("POST /v1/Credentials/AWS");
    expect(keys).toContain("DELETE /v1/Credentials/AWS/{Sid}");
    expect(keys).toContain("GET /v1/Credentials/AWS/{Sid}");
    expect(keys).toContain("POST /v1/Credentials/AWS/{Sid}");
    expect(keys).toContain("GET /v1/Credentials/PublicKeys");
    expect(keys).toContain("POST /v1/Credentials/PublicKeys");
    expect(keys).toContain("DELETE /v1/Credentials/PublicKeys/{Sid}");
    expect(keys).toContain("GET /v1/Credentials/PublicKeys/{Sid}");
    expect(keys).toContain("POST /v1/Credentials/PublicKeys/{Sid}");
    expect(keys).toContain("DELETE /v1/SafeList/Numbers");
    expect(keys).toContain("GET /v1/SafeList/Numbers");
    expect(keys).toContain("POST /v1/SafeList/Numbers");
    expect(new Set(keys).size).toBe(16);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCredentialAws sends pagination query params and decodes the envelope", async () => {
    const payload = { credentials: [{ sid: AWS_SID }], meta: { page: 0, page_size: 10 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listCredentialAws({ pageSize: 10, page: 0, pageToken: "PT1" });
    expect(result).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://accounts.twilio.com");
    expect(url.pathname).toBe("/v1/Credentials/AWS");
    expect(url.searchParams.get("PageSize")).toBe("10");
    expect(url.searchParams.get("Page")).toBe("0");
    expect(url.searchParams.get("PageToken")).toBe("PT1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createCredentialAws form-encodes the body and authenticates with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: AWS_SID }, 201));
    const client = createClient({ fetch, accountSid: `AC${"1".repeat(32)}`, authToken: "secret" });
    const created = await client.createCredentialAws({
      credentials: "AKIA:secret",
      friendlyName: "primary",
    });
    expect(created.sid).toBe(AWS_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Credentials")).toBe("AKIA:secret");
    expect(body.get("FriendlyName")).toBe("primary");
    expect(body.get("AccountSid")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toStartWith("Basic ");
  });

  test("path parameters are URL-encoded and the SID flows into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: AWS_SID }));
    const client = new OrchidClient({ fetch });
    await client.fetchCredentialAws(AWS_SID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Credentials/AWS/${AWS_SID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateCredentialAws posts the friendly name to the instance path", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: AWS_SID, friendly_name: "renamed" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateCredentialAws(AWS_SID, { friendlyName: "renamed" });
    expect(updated.friendly_name).toBe("renamed");
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("FriendlyName")).toBe("renamed");
  });

  test("deleteCredentialPublicKey resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteCredentialPublicKey(KEY_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Credentials/PublicKeys/${KEY_SID}`);
  });

  test("safelist helpers pass the phone number as query and form parameters", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json({ sid: `GN${"2".repeat(32)}`, phone_number: PHONE }, 201) : json({ phone_number: PHONE })
    );
    const client = new OrchidClient({ fetch });
    await client.fetchSafelist(PHONE);
    await client.deleteSafelist(PHONE);
    const created = await client.createSafelist(PHONE);
    expect(created.phone_number).toBe(PHONE);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe("/v1/SafeList/Numbers");
    }
    expect(new URL(calls[0]?.url ?? "").searchParams.get("PhoneNumber")).toBe(PHONE);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("PhoneNumber")).toBe(PHONE);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URLSearchParams(calls[2]?.body ?? "").get("PhoneNumber")).toBe(PHONE);
  });

  test("auth token lifecycle operations hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 2 ? empty(204) : json({ account_sid: `AC${"3".repeat(32)}` }, call === 1 ? 200 : 201)
    );
    const client = new OrchidClient({ fetch });
    const promoted = await client.updateAuthTokenPromotion();
    expect(promoted.account_sid).toBe(`AC${"3".repeat(32)}`);
    await client.deleteSecondaryAuthToken();
    await client.createSecondaryAuthToken();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1/AuthTokens/Promote",
      "DELETE /v1/AuthTokens/Secondary",
      "POST /v1/AuthTokens/Secondary",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ credentials: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCredentialAws()).resolves.toEqual({ credentials: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchSafelist(PHONE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 20003 }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCredentialPublicKey()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.updateAuthTokenPromotion()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.createSecondaryAuthToken({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/Credentials/AWS")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/SafeList/Numbers", { PhoneNumber: PHONE }).toString()).toBe(
      `https://example.test/api/v1/SafeList/Numbers?PhoneNumber=%2B15558675309`
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listCredentialAws()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_credential_aws handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ sid: AWS_SID, friendly_name: "aws" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_credential_aws");
    if (!tool) {
      throw new Error("fetch_credential_aws tool missing");
    }
    const result = await tool.handler({ sid: AWS_SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"sid":"${AWS_SID}","friendly_name":"aws"}`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_safelist", { phoneNumber: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_safelist", { phoneNumber: PHONE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi");
  });

  test("create_credential_aws handler forwards the form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: AWS_SID }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_credential_aws");
    if (!tool) {
      throw new Error("create_credential_aws tool missing");
    }
    const result = await tool.handler({ credentials: "AKIA:secret", friendlyName: "mcp" });
    expect(result.isError).toBeUndefined();
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Credentials")).toBe("AKIA:secret");
    expect(body.get("FriendlyName")).toBe("mcp");
  });
});
