import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CloudKmsClient, CloudKmsApiError, SDK_ENDPOINTS, buildUrl, encodeResourceName } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): CloudKmsClient {
  return new CloudKmsClient({
    baseUrl: "https://cloudkms.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const KEY = "projects/demo/locations/global/keyRings/ring/cryptoKeys/key";

describe("CloudKmsClient", () => {
  test("listLocations issues a bearer-authenticated GET on the locations path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ locationId: "global" }] }));
    const client = makeClient(fetch);
    const res = await client.listLocations("projects/demo");
    expect(res.locations).toEqual([{ locationId: "global" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://cloudkms.googleapis.com/v1/projects/demo/locations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getImportJob interpolates a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "job-1", state: "ACTIVE" }));
    const client = makeClient(fetch);
    const job = await client.getImportJob("projects/demo/locations/global/keyRings/ring/importJobs/job-1");
    expect(job.state).toBe("ACTIVE");
    expect(calls[0]?.url).toBe(
      "https://cloudkms.googleapis.com/v1/projects/demo/locations/global/keyRings/ring/importJobs/job-1"
    );
  });

  test("encrypt sends a JSON body and returns the ciphertext", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { ciphertext: "Y2lwaGVy", name: KEY, protectionLevel: "HSM" })
    );
    const client = makeClient(fetch);
    const res = await client.encrypt(KEY, { plaintext: "aGVsbG8=", plaintextCrc32c: "12345" });
    expect(res.ciphertext).toBe("Y2lwaGVy");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://cloudkms.googleapis.com/v1/${KEY}:encrypt`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ plaintext: "aGVsbG8=", plaintextCrc32c: "12345" });
  });

  test("decrypt forwards additional authenticated data", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { plaintext: "aGVsbG8=", usedPrimary: true }));
    const client = makeClient(fetch);
    const res = await client.decrypt(KEY, { ciphertext: "Y2lwaGVy", additionalAuthenticatedData: "YWFk" });
    expect(res.usedPrimary).toBe(true);
    expect(calls[0]?.url).toBe(`https://cloudkms.googleapis.com/v1/${KEY}:decrypt`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ciphertext: "Y2lwaGVy", additionalAuthenticatedData: "YWFk" });
  });

  test("listCryptoKeys serialises query parameters onto the URL", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { cryptoKeys: [], totalSize: 0 }));
    const client = makeClient(fetch);
    await client.listCryptoKeys("projects/demo/locations/global/keyRings/ring", {
      pageSize: 25,
      filter: "purpose:ENCRYPT_DECRYPT",
      pageToken: undefined,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/keyRings/ring/cryptoKeys");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("purpose:ENCRYPT_DECRYPT");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("createCryptoKey sends both body and query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: KEY, purpose: "ENCRYPT_DECRYPT" }));
    const client = makeClient(fetch);
    const created = await client.createCryptoKey(
      "projects/demo/locations/global/keyRings/ring",
      { purpose: "ENCRYPT_DECRYPT" },
      { cryptoKeyId: "key", skipInitialVersionCreation: true }
    );
    expect(created.purpose).toBe("ENCRYPT_DECRYPT");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("cryptoKeyId")).toBe("key");
    expect(url.searchParams.get("skipInitialVersionCreation")).toBe("true");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ purpose: "ENCRYPT_DECRYPT" });
  });

  test("destroyCryptoKeyVersion tolerates a body-less request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: KEY, state: "DESTROY_SCHEDULED" }));
    const client = makeClient(fetch);
    const res = await client.destroyCryptoKeyVersion(`${KEY}/cryptoKeyVersions/1`);
    expect(res.state).toBe("DESTROY_SCHEDULED");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("getPublicKey returns a PEM public key", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { pem: "-----BEGIN PUBLIC KEY-----", algorithm: "EC_SIGN_P256_SHA256" }));
    const client = makeClient(fetch);
    const pk = await client.getPublicKey(`${KEY}/cryptoKeyVersions/1`);
    expect(pk.algorithm).toBe("EC_SIGN_P256_SHA256");
    expect(calls[0]?.url).toBe(`https://cloudkms.googleapis.com/v1/${KEY}/cryptoKeyVersions/1/publicKey`);
  });

  test("getIamPolicy maps the dotted requestedPolicyVersion query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    await client.getIamPolicy(KEY, { "options.requestedPolicyVersion": 3 });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v1/${KEY}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { keyRings: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listKeyRings("projects/demo/locations/global");
    expect(res.keyRings).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "quota" } }, { "Retry-After": "1" })
        : jsonResponse(200, { ekmConnections: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.listEkmConnections("projects/demo/locations/global");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CloudKmsApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Key not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.listCryptoKeys("projects/demo/locations/global/keyRings/missing").catch((e: unknown) => e);
    expect(err instanceof CloudKmsApiError).toBe(true);
    const apiError = err as CloudKmsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Key not found");
  });

  test("does not retry a non-retryable 400 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { error: { message: "bad request" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.macSign(KEY, { data: "ZGF0YQ==" })).rejects.toBeInstanceOf(CloudKmsApiError);
    expect(calls).toHaveLength(1);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new CloudKmsClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("aborted");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new CloudKmsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/demo");
    await client.listLocations("projects/demo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes resource name segments while preserving separators", () => {
    const url = buildUrl("https://cloudkms.googleapis.com", "/v1/{name}:encrypt", { name: "projects/a b/keys/k" }, { alt: "json", fields: undefined });
    expect(url).toBe("https://cloudkms.googleapis.com/v1/projects/a%20b/keys/k:encrypt?alt=json");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects/../admin" })).toThrow();
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects/./admin" })).toThrow();
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects//admin" })).toThrow();
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects/%2e%2e" })).toThrow();
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects\\admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "projects/demo" })).toThrow();
  });

  test("rejects header injection through CRLF in path values", () => {
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", { name: "projects/demo\r\nX-Injected: 1" })).toThrow();
  });

  test("throws when a required path parameter is missing", () => {
    expect(() => buildUrl("https://cloudkms.googleapis.com", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("encodeResourceName keeps slash separated segments intact", () => {
    expect(encodeResourceName("projects/p/locations/l/keyRings/r")).toBe("projects/p/locations/l/keyRings/r");
    expect(() => encodeResourceName("")).toThrow();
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

  test("list_key_rings handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { keyRings: [{ name: "ring" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_key_rings", { parent: "projects/demo/locations/global" }, client);
    expect(result).toEqual({ keyRings: [{ name: "ring" }] });
    expect(calls[0]?.url).toBe("https://cloudkms.googleapis.com/v1/projects/demo/locations/global/keyRings");
  });

  test("encrypt handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ciphertext: "Y2lwaGVy" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("encrypt", { name: KEY, body: { plaintext: "aGVsbG8=" } }, client);
    expect(result).toEqual({ ciphertext: "Y2lwaGVy" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ plaintext: "aGVsbG8=" });
  });

  test("generate_random_bytes handler forwards length and protection level", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: "cmFuZG9t", dataCrc32c: "7" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "generate_random_bytes",
      { location: "projects/demo/locations/us-central1", body: { lengthBytes: 32, protectionLevel: "HSM" } },
      client
    );
    expect(result).toEqual({ data: "cmFuZG9t", dataCrc32c: "7" });
    expect(calls[0]?.url).toBe("https://cloudkms.googleapis.com/v1/projects/demo/locations/us-central1:generateRandomBytes");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ lengthBytes: 32, protectionLevel: "HSM" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_public_key");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: KEY, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: KEY }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("test_iam_permissions handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["cloudkms.cryptoKeys.get"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_iam_permissions",
      { resource: KEY, body: { permissions: ["cloudkms.cryptoKeys.get"] } },
      client
    );
    expect(result).toEqual({ permissions: ["cloudkms.cryptoKeys.get"] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://cloudkms.googleapis.com/v1/${KEY}:testIamPermissions`);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.startsWith("cloudkms.")).toBe(true);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
    expect(SDK_ENDPOINTS).toHaveLength(31);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-cloudkms-v1-openapi", "test"))).toBe(true);
  });
});
