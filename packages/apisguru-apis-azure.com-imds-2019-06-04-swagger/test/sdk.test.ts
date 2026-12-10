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
  compute: { name: "examplevmname", location: "westus", osType: "linux", vmSize: "Standard_A3" },
  network: {
    interface: [
      {
        ipv4: {
          ipAddress: [{ privateIpAddress: "10.0.0.4", publicIpAddress: "20.1.1.1" }],
          subnet: [{ address: "10.0.0.0", prefix: "24" }],
        },
        macAddress: "00-00-00-00-00-00",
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
  test("attestedGetDocument hits the attested path with api-version and nonce", async () => {
    const { fetch, calls } = mockFetch(() => json(ATTESTED));
    const client = new OrchidClient({ fetch });
    const result = await client.attestedGetDocument({ nonce: "abcde12345" });
    expect(result).toEqual(ATTESTED);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("http://169.254.169.254");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("api-version")).toBe("2019-06-04");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("identityGetInfo returns the tenant id and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_INFO));
    const client = createClient({
      fetch,
      baseUrl: "https://169.254.169.254/metadata",
      apiVersion: "2020-06-01",
    });
    const result = await client.identityGetInfo();
    expect(result.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/info");
    expect(url.searchParams.get("api-version")).toBe("2020-06-01");
  });

  test("identityGetToken forwards every identity selector query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_TOKEN));
    const client = new OrchidClient({ fetch });
    const result = await client.identityGetToken({
      resource: "https://vault.azure.net",
      client_id: "cid",
      object_id: "oid",
      msi_res_id: "msi",
      authority: "https://login.microsoftonline.com/tenant",
      bypass_cache: "true",
    });
    expect(result.access_token).toBe("dummytoken");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("cid");
    expect(url.searchParams.get("object_id")).toBe("oid");
    expect(url.searchParams.get("msi_res_id")).toBe("msi");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com/tenant");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
  });

  test("identityGetToken requires the resource parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_TOKEN));
    const client = new OrchidClient({ fetch });
    expect(() => client.identityGetToken({ resource: "" })).toThrow("Missing required parameter: resource");
    expect(calls).toHaveLength(0);
  });

  test("instancesGetMetadata parses nested compute and network metadata", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch });
    const result = await client.instancesGetMetadata();
    expect(result.compute?.name).toBe("examplevmname");
    expect(result.network?.interface?.[0]?.ipv4?.subnet?.[0]?.prefix).toBe("24");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/instance");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0" }) : json(INSTANCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.instancesGetMetadata()).resolves.toEqual(INSTANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.identityGetInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service_unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad_request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.attestedGetDocument()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.instancesGetMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://169.254.169.254/metadata" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json(INSTANCE)).fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(injected.instancesGetMetadata()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    expect(keys).toEqual([
      "GET /attested/document",
      "GET /identity/info",
      "GET /identity/oauth2/token",
      "GET /instance",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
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

  test("identity_get_token validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized_client" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_get_token", { client_id: "cid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("identity_get_token", { resource: "https://vault.azure.net" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("attested_get_document returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ATTESTED)).fetch }));
    const ok = await server.callTool("attested_get_document", { nonce: "abcde12345" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ATTESTED));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("identity_get_info handler serializes the SDK result", async () => {
    const { fetch, calls } = mockFetch(() => json(IDENTITY_INFO));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_get_info");
    if (!tool) {
      throw new Error("identity_get_info tool missing");
    }
    const result = await tool.handler({ apiVersion: "2019-06-04" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(IDENTITY_INFO));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/identity/info");
  });
});
