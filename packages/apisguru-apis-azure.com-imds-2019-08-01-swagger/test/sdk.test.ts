import { describe, expect, test } from "bun:test";
import { ApiError, ImdsClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const INSTANCE_PAYLOAD = {
  compute: {
    azEnvironment: "AZUREPUBLICCLOUD",
    location: "westus",
    name: "examplevmname",
    osType: "linux",
    vmId: "02aab8a4-74ef-476e-8182-f6d2ba4166a6",
    vmSize: "Standard_A3",
    tagsList: [{ name: "foo", value: "bar" }],
  },
  network: {
    interface: [{ ipv4: { ipAddress: [{ privateIpAddress: "10.0.0.4" }] }, macAddress: "00-00-00-00-00-00" }],
  },
};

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

describe("ImdsClient", () => {
  test("getInstance sends Metadata and api-version headers", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE_PAYLOAD));
    const client = new ImdsClient({ fetch });
    const instance = await client.getInstance();
    expect(instance.compute?.name).toBe("examplevmname");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://169.254.169.254");
    expect(url.pathname).toBe("/metadata/instance");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("getAttestedDocument forwards the nonce and a custom apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ encoding: "pkcs7", signature: "MIID2g" }));
    const client = createClient({ fetch });
    const attested = await client.getAttestedDocument({ nonce: "abcde12345", apiVersion: "2018-10-01" });
    expect(attested.encoding).toBe("pkcs7");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getIdentityInfo decodes the tenant id and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenantId: "abd8daee-d393-4239-9377-883adda3d40f" }));
    const client = new ImdsClient({ fetch, baseUrl: "https://example.test/metadata/" });
    const info = await client.getIdentityInfo();
    expect(info.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/metadata/identity/info");
  });

  test("getToken forwards resource, identity selectors and bypass_cache", async () => {
    const payload = { access_token: "dummytoken", expires_in: "3599", resource: "https://vault.azure.net" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImdsClient({ fetch });
    const token = await client.getToken({
      resource: "https://vault.azure.net",
      clientId: "be5947ed",
      objectId: "obj-1",
      msiResId: "msi-1",
      authority: "https://login.microsoftonline.com",
      bypassCache: true,
    });
    expect(token.access_token).toBe("dummytoken");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed");
    expect(url.searchParams.get("object_id")).toBe("obj-1");
    expect(url.searchParams.get("msi_res_id")).toBe("msi-1");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
  });

  test("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ImdsClient({ fetch });
    await client.getAttestedDocument({ nonce: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ tenantId: "t" })
    );
    const client = new ImdsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIdentityInfo()).resolves.toEqual({ tenantId: "t" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new ImdsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad request" }, 400));
    const client = new ImdsClient({ fetch, maxRetries: 3 });
    await expect(client.getToken({ resource: "" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ImdsClient({ fetch, maxRetries: 0 });
    await expect(client.getInstance()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ImdsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInstance({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const client = new ImdsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");
    const safe = new ImdsClient();
    expect(() => safe.buildUrl("//evil.test/instance")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ImdsClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getInstance()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const { fetch } = mockFetch(() => json(INSTANCE_PAYLOAD));
    const tools = createMcpTools(new ImdsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_instance_metadata");
    if (!tool) {
      throw new Error("get_instance_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.compute.vmSize).toBe("Standard_A3");
  });

  test("get_identity_token handler validates input and forwards resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "t" }));
    const server = createMcpServer(new ImdsClient({ fetch }));
    const invalid = await server.callTool("get_identity_token", { resource: 5 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_identity_token", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("get_identity_token", { resource: "https://vault.azure.net", bypassCache: true });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
  });

  test("get_attested_document handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new ImdsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_attested_document", { nonce: "abc123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ImdsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
