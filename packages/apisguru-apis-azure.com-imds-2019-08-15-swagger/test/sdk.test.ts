import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /attested/document",
      "GET /identity/info",
      "GET /identity/oauth2/token",
      "GET /instance",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getInstance hits /instance with the Metadata header and api-version", async () => {
    const payload = { compute: { location: "westus", name: "examplevmname", osType: "linux" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const instance = await client.getInstance();
    expect(instance.compute?.name).toBe("examplevmname");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://169.254.169.254");
    expect(url.pathname).toBe("/metadata/instance");
    expect(url.searchParams.get("api-version")).toBe("2019-08-15");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAttestedDocument forwards the nonce and apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ encoding: "pkcs7", signature: "MIID2g" }));
    const client = createClient({ fetch, baseUrl: "http://169.254.169.254/metadata/" });
    const attested = await client.getAttestedDocument({ nonce: "abcde12345", apiVersion: "2018-10-01" });
    expect(attested.encoding).toBe("pkcs7");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getIdentityInfo decodes the tenant id", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenantId: "abd8daee-d393-4239-9377-883adda3d40f" }));
    const client = new OrchidClient({ fetch });
    const info = await client.getIdentityInfo();
    expect(info.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/identity/info");
  });

  test("getIdentityToken sends every optional identity selector", async () => {
    const token = { access_token: "dummytoken", expires_in: "3599", token_type: "Bearer" };
    const { fetch, calls } = mockFetch(() => json(token));
    const client = new OrchidClient({ fetch });
    const result = await client.getIdentityToken({
      resource: "https://vault.azure.net",
      clientId: "be5947ed-3560-4afe-9504-59967a63f810",
      objectId: "object-1",
      msiResId: "/subscriptions/8d10da13",
      authority: "https://login.microsoftonline.com/tenant",
      bypassCache: true,
    });
    expect(result.access_token).toBe("dummytoken");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed-3560-4afe-9504-59967a63f810");
    expect(url.searchParams.get("object_id")).toBe("object-1");
    expect(url.searchParams.get("msi_res_id")).toBe("/subscriptions/8d10da13");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com/tenant");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0" }) : json({ tenantId: "t" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIdentityInfo()).resolves.toEqual({ tenantId: "t" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service_unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAttestedDocument()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getInstance()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInstance({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://169.254.169.254/metadata" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injected.getInstance()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_instance_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ compute: { vmId: "02aab8a4" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_instance_metadata");
    if (!tool) {
      throw new Error("get_instance_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"compute\":{\"vmId\":\"02aab8a4\"}}");
  });

  test("get_identity_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_identity_token", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_identity_token", { resource: "https://vault.azure.net" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_identity_info and get_attested_document run through the server", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/identity/info")
        ? json({ tenantId: "tenant-1" })
        : json({ encoding: "pkcs7", signature: "sig" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const info = await server.callTool("get_identity_info", {});
    expect(info.content[0]?.text).toBe("{\"tenantId\":\"tenant-1\"}");
    const attested = await server.callTool("get_attested_document", { nonce: "abc" });
    expect(attested.content[0]?.text).toBe("{\"encoding\":\"pkcs7\",\"signature\":\"sig\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
