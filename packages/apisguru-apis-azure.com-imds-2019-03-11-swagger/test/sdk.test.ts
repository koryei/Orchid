import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AttestedData,
  type FetchLike,
  type IdentityInfoResponse,
  type IdentityTokenResponse,
  type Instance,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const ATTESTED: AttestedData = { encoding: "pkcs7", signature: "MIID2gYJKoZIhvcNAQcC" };

const IDENTITY_INFO: IdentityInfoResponse = { tenantId: "abd8daee-d393-4239-9377-883adda3d40f" };

const IDENTITY_TOKEN: IdentityTokenResponse = {
  access_token: "dummytoken",
  client_id: "be5947ed-3560-4afe-9504-59967a63f810",
  expires_in: "3599",
  expires_on: "1541705014",
  ext_expires_in: "262800",
  not_before: "1508961830",
  resource: "https://vault.azure.net",
  token_type: "Bearer",
};

const INSTANCE: Instance = {
  compute: {
    azEnvironment: "AzurePublicCloud",
    location: "westus",
    name: "examplevmname",
    osType: "linux",
    plan: { name: "planName", product: "planProduct", publisher: "planPublisher" },
    platformFaultDomain: "36",
    platformUpdateDomain: "42",
    publicKeys: [{ keyData: "ssh-rsa 0", path: "/home/user/.ssh/authorized_keys0" }],
    resourceGroupName: "macikgo-test-may-23",
    subscriptionId: "8d10da13-8125-4ba9-a717-bf7490507b3d",
    tags: "baz:bash;foo:bar",
    version: "15.05.22",
    vmId: "02aab8a4-74ef-476e-8182-f6d2ba4166a6",
    vmSize: "Standard_A3",
    zone: "",
  },
  network: {
    interface: [
      {
        ipv4: {
          ipAddress: [{ privateIpAddress: "10.0.0.4", publicIpAddress: "52.1.2.3" }],
          subnet: [{ address: "10.0.0.0", prefix: "24" }],
        },
        ipv6: { ipAddress: [{ privateIpAddress: "fe80::1" }] },
        macAddress: "000D3A123456",
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /attested/document",
      "GET /identity/info",
      "GET /identity/oauth2/token",
      "GET /instance",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("attestedGetDocument sends the nonce and Metadata header", async () => {
    const { fetch, calls } = mockFetch(() => json(ATTESTED));
    const client = new OrchidClient({ fetch });
    const result = await client.attestedGetDocument({ nonce: "abcde12345" });
    expect(result).toEqual(ATTESTED);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://169.254.169.254");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("api-version")).toBe("2019-03-11");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("identityGetInfo returns the tenant id and omits an absent nonce", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_INFO));
    const client = createClient({ fetch });
    const result = await client.identityGetInfo();
    expect(result.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/info");
    expect(url.searchParams.has("nonce")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2019-03-11");
  });

  test("identityGetToken forwards resource and identity selectors", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_TOKEN));
    const client = new OrchidClient({ fetch });
    const result = await client.identityGetToken({
      resource: "https://vault.azure.net",
      client_id: "be5947ed",
      bypass_cache: "true",
    });
    expect(result.access_token).toBe("dummytoken");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
    expect(url.searchParams.has("object_id")).toBe(false);
  });

  test("identityGetToken rejects an empty resource", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(IDENTITY_TOKEN)).fetch });
    await expect(client.identityGetToken({ resource: "" })).rejects.toThrow(
      "Missing required query parameter: resource"
    );
  });

  test("instancesGetMetadata parses the instance document", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch });
    const result = await client.instancesGetMetadata({ apiVersion: "2019-03-11" });
    expect(result.compute?.vmSize).toBe("Standard_A3");
    expect(result.network?.interface?.[0]?.macAddress).toBe("000D3A123456");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/instance");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(INSTANCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.instancesGetMetadata()).resolves.toEqual(INSTANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.identityGetInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.attestedGetDocument()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.instancesGetMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    const client = new OrchidClient({ baseUrl: "ftp://169.254.169.254/metadata" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "http://169.254.169.254/metadata" });
    expect(() => other.buildUrl("//evil.test/instance")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json(INSTANCE)).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.instancesGetMetadata()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.instancesGetMetadata({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain("GET /attested/document");
    expect(keys).toContain("GET /identity/info");
    expect(keys).toContain("GET /identity/oauth2/token");
    expect(keys).toContain("GET /instance");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("identity_get_token validates its required resource", async () => {
    const { fetch } = mockFetch(() => json(IDENTITY_TOKEN));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_get_token");
    if (!tool) {
      throw new Error("identity_get_token tool missing");
    }
    const invalid = await tool.handler({});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await tool.handler({ resource: "https://vault.azure.net" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IDENTITY_TOKEN));
  });

  test("instances_get_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(INSTANCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "instances_get_metadata");
    if (!tool) {
      throw new Error("instances_get_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INSTANCE));
  });

  test("attested_get_document rejects an over-long nonce", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ATTESTED)).fetch }));
    const invalid = await server.callTool("attested_get_document", { nonce: "x".repeat(33) });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("identity_get_info returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IDENTITY_INFO)).fetch }));
    const ok = await server.callTool("identity_get_info", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IDENTITY_INFO));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("identity_get_info reports HTTP failures as errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ error: "unauthorized" }, 401)).fetch }));
    const failure = await server.callTool("identity_get_info", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("attested_get_document serializes an empty 204 body as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("attested_get_document", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("GET");
  });
});
