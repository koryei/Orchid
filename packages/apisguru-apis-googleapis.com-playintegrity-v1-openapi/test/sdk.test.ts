import { describe, expect, test } from "bun:test";
import { PlayIntegrityApiError, PlayIntegrityClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { DecodeIntegrityTokenResponse } from "../src/types";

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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): PlayIntegrityClient {
  return new PlayIntegrityClient({
    baseUrl: "https://playintegrity.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

const PAYLOAD: DecodeIntegrityTokenResponse = {
  tokenPayloadExternal: {
    requestDetails: {
      requestPackageName: "com.example.app",
      nonce: "bm9uY2U",
      requestHash: "hash",
      timestampMillis: "1700000000000",
    },
    appIntegrity: {
      appRecognitionVerdict: "PLAY_RECOGNIZED",
      packageName: "com.example.app",
      versionCode: "42",
      certificateSha256Digest: ["abc"],
    },
    deviceIntegrity: {
      deviceRecognitionVerdict: ["MEETS_DEVICE_INTEGRITY"],
      recentDeviceActivity: { deviceActivityLevel: "LEVEL_1" },
    },
    accountDetails: {
      appLicensingVerdict: "LICENSED",
      accountActivity: { activityLevel: "TYPICAL_BASIC" },
    },
    environmentDetails: {
      playProtectVerdict: "NO_ISSUES",
      appAccessRiskVerdict: { otherApps: "NOT_INSTALLED", playOrSystemApps: "INSTALLED" },
    },
    testingDetails: { isTestingResponse: false },
  },
};

describe("PlayIntegrityClient", () => {
  test("decodeIntegrityToken posts the token to the package-scoped path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, PAYLOAD));
    const client = makeClient(fetch);
    const result = await client.decodeIntegrityToken("com.example.app", { integrityToken: "tok-123" });
    expect(result.tokenPayloadExternal?.appIntegrity?.appRecognitionVerdict).toBe("PLAY_RECOGNIZED");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://playintegrity.googleapis.com/v1/com.example.app:decodeIntegrityToken");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ integrityToken: "tok-123" });
  });

  test("decodeIntegrityToken forwards Google API query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.decodeIntegrityToken("com.example.app", { integrityToken: "t" }, { alt: "json", prettyPrint: true });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("falls back to the API key query parameter when no bearer token exists", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new PlayIntegrityClient({ fetch, apiKey: "key-abc", maxRetries: 0 });
    await client.decodeIntegrityToken("com.example.app", { integrityToken: "t" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("key-abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("re-requests the access token for every call", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new PlayIntegrityClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.decodeIntegrityToken("com.example.app", { integrityToken: "a" });
    await client.decodeIntegrityToken("com.example.app", { integrityToken: "b" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, PAYLOAD)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.decodeIntegrityToken("com.example.app", { integrityToken: "t" });
    expect(result.tokenPayloadExternal?.requestDetails?.nonce).toBe("bm9uY2U");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, PAYLOAD)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.decodeIntegrityToken("com.example.app", { integrityToken: "t" });
    expect(result.tokenPayloadExternal?.deviceIntegrity?.deviceRecognitionVerdict).toEqual([
      "MEETS_DEVICE_INTEGRITY",
    ]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a non-retryable 403", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(403, { error: { message: "forbidden" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.decodeIntegrityToken("com.example.app", { integrityToken: "t" })).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("surfaces a PlayIntegrityApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { error: { code: 400, message: "Invalid integrity token", status: "INVALID_ARGUMENT" } })
    );
    const client = makeClient(fetch);
    const err = await client
      .decodeIntegrityToken("com.example.app", { integrityToken: "bad" })
      .catch((caught: unknown) => caught);
    expect(err instanceof PlayIntegrityApiError).toBe(true);
    const apiError = err as PlayIntegrityApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.apiMessage).toBe("Invalid integrity token");
  });

  test("tolerates an empty 200 response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.decodeIntegrityToken("com.example.app", { integrityToken: "t" })).resolves.toBeUndefined();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://playintegrity.googleapis.com",
      "/v1/{packageName}:decodeIntegrityToken",
      { packageName: "com.example.app" },
      { fields: "tokenPayloadExternal", quotaUser: undefined }
    );
    expect(url).toBe(
      "https://playintegrity.googleapis.com/v1/com.example.app:decodeIntegrityToken?fields=tokenPayloadExternal"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://playintegrity.googleapis.com", "/v1/{packageName}", { packageName: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/x")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://playintegrity.googleapis.com", "/v1/{packageName}:decodeIntegrityToken")).toThrow(
      "Missing required path parameter: packageName"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://playintegrity.googleapis.com", "/v1/x", undefined, {
      callback: "a\r\nX-Injected: 1",
    });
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

  test("decode_integrity_token handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, PAYLOAD));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "decode_integrity_token",
      { packageName: "com.example.app", body: { integrityToken: "tok-9" } },
      client
    );
    expect(result).toEqual(PAYLOAD);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://playintegrity.googleapis.com/v1/com.example.app:decodeIntegrityToken");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ integrityToken: "tok-9" });
  });

  test("decode_integrity_token handler forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool(
      "decode_integrity_token",
      { packageName: "com.example.app", body: { integrityToken: "t" }, query: { "$.xgafv": "2" } },
      client
    );
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("decode_integrity_token");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ packageName: "com.example.app" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ packageName: "com.example.app", body: { integrityToken: "t" }, extra: true })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ packageName: "not a package", body: { integrityToken: "t" } }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ packageName: "com.example.app", body: { integrityToken: "t" } }).success
    ).toBe(true);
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
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("SDK_ENDPOINTS covers the Play Integrity decode operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "POST",
        path: "/v1/{packageName}:decodeIntegrityToken",
        operationId: "playintegrity.decodeIntegrityToken",
      },
    ]);
  });
});
