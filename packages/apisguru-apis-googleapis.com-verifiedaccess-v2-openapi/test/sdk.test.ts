import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  standardQueryParams,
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

const challengePayload = { challenge: "c2lnbmVkLWNoYWxsZW5nZQ==" };

const verifyPayload = {
  attestedDeviceId: "adid-42",
  customerId: "customer-7",
  deviceEnrollmentId: "enrollment-9",
  devicePermanentId: "permanent-3",
  keyTrustLevel: "CHROME_OS_VERIFIED_MODE",
  profileCustomerId: "customer-7",
  profileKeyTrustLevel: "CHROME_BROWSER_OS_KEY",
  virtualDeviceId: "virtual-device",
  virtualProfileId: "virtual-profile",
  deviceSignals: {
    browserVersion: "107.0.5286.0",
    deviceManufacturer: "Google",
    diskEncryption: "DISK_ENCRYPTION_ENCRYPTED",
    operatingSystem: "CHROME_OS",
    trigger: "TRIGGER_BROWSER_NAVIGATION",
    macAddresses: ["aa:bb:cc:dd:ee:ff"],
    crowdStrikeAgent: { agentId: "agent-1", customerId: "customer-7" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v2/challenge:generate",
      "POST /v2/challenge:verify",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generateChallenge posts to the documented path and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(challengePayload));
    const client = new OrchidClient({ fetch });
    const challenge = await client.generateChallenge();
    expect(challenge.challenge).toBe("c2lnbmVkLWNoYWxsZW5nZQ==");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://verifiedaccess.googleapis.com/v2/challenge:generate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("verifyChallenge sends the signed response and maps standard query params", async () => {
    const { fetch, calls } = mockFetch(() => json(verifyPayload));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    const result = await client.verifyChallenge(
      { challengeResponse: "cmVzcG9uc2U=", expectedIdentity: "orchid.test" },
      { alt: "json", prettyPrint: true, quotaUser: "quota-1", xgafv: "2" }
    );
    expect(result.attestedDeviceId).toBe("adid-42");
    expect(result.deviceSignals?.operatingSystem).toBe("CHROME_OS");
    expect(result.deviceSignals?.crowdStrikeAgent?.agentId).toBe("agent-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/challenge:verify");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      challengeResponse: "cmVzcG9uc2U=",
      expectedIdentity: "orchid.test",
    });
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(challengePayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/verified/", timeoutMs: 1_000 });
    await client.generateChallenge({}, {}, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/verified/v2/challenge:generate");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(challengePayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const challenge = await client.generateChallenge();
    expect(challenge.challenge).toBe("c2lnbmVkLWNoYWxsZW5nZQ==");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.verifyChallenge({ challengeResponse: "abc" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.generateChallenge()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.generateChallenge()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.generateChallenge({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/challenge:generate")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(challengePayload));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.generateChallenge()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("standardQueryParams drops undefined values and renames fields", () => {
    const params = standardQueryParams({ xgafv: "1", uploadType: "media" });
    expect(params["$.xgafv"]).toBe("1");
    expect(params["uploadType"]).toBe("media");
    expect(params["alt"]).toBeUndefined();
    const url = new OrchidClient().buildUrl("/v2/challenge:generate", params);
    expect(url.searchParams.get("$.xgafv")).toBe("1");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("alt")).toBeNull();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v2/challenge:generate", "POST /v2/challenge:verify"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generate_challenge handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(challengePayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "generate_challenge");
    if (!tool) {
      throw new Error("generate_challenge tool missing");
    }
    const result = await tool.handler({ prettyPrint: true });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.challenge).toBe("c2lnbmVkLWNoYWxsZW5nZQ==");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
  });

  test("verify_challenge handler forwards the identity and device signals", async () => {
    const { fetch, calls } = mockFetch(() => json(verifyPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("verify_challenge", {
      challengeResponse: "cmVzcG9uc2U=",
      expectedIdentity: "orchid.test",
      timeoutMs: 2_000,
    });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.attestedDeviceId).toBe("adid-42");
    expect(decoded.keyTrustLevel).toBe("CHROME_OS_VERIFIED_MODE");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      challengeResponse: "cmVzcG9uc2U=",
      expectedIdentity: "orchid.test",
    });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("verify_challenge", { challengeResponse: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("verify_challenge", { challengeResponse: "cmVzcG9uc2U=" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(challengePayload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
