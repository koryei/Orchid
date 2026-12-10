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
  test("covers every OpenAPI operation exactly once", () => {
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
  test("getAttestedDocument sends Metadata and api-version headers/params", async () => {
    const payload = { encoding: "pkcs7", signature: "abc" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAttestedDocument({ nonce: "abcde12345" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
  });

  test("getIdentityInfo returns the tenant id", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenantId: "abd8daee-d393-4239-9377-883adda3d40f" }));
    const client = createClient({ fetch });
    const info = await client.getIdentityInfo();
    expect(info.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/identity/info");
  });

  test("getIdentityToken forwards resource, identity selectors and bypass_cache", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "dummytoken", expires_in: "3599" }));
    const client = new OrchidClient({ fetch });
    const token = await client.getIdentityToken({
      resource: "https://vault.azure.net",
      clientId: "be5947ed-3560-4afe-9504-59967a63f810",
      objectId: "obj-1",
      msiResId: "/subscriptions/1",
      authority: "https://login.microsoftonline.com/tenant",
      bypassCache: true,
    });
    expect(token.access_token).toBe("dummytoken");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed-3560-4afe-9504-59967a63f810");
    expect(url.searchParams.get("object_id")).toBe("obj-1");
    expect(url.searchParams.get("msi_res_id")).toBe("/subscriptions/1");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com/tenant");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("getIdentityToken requires a resource", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getIdentityToken({ resource: "" })).rejects.toThrow("resource is required");
  });

  test("getInstance decodes compute and network metadata", async () => {
    const payload = {
      compute: { name: "examplevmname", location: "westus", vmSize: "Standard_A3" },
      network: { interface: [{ macAddress: "00-00-00-00-00-00", ipv4: { ipAddress: [{ privateIpAddress: "10.0.0.4" }] } }] },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "http://127.0.0.1:8080/metadata/" });
    const instance = await client.getInstance();
    expect(instance.compute?.name).toBe("examplevmname");
    expect(instance.network?.interface?.[0]?.ipv4?.ipAddress?.[0]?.privateIpAddress).toBe("10.0.0.4");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://127.0.0.1:8080");
    expect(url.pathname).toBe("/metadata/instance");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ tenantId: "t1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIdentityInfo()).resolves.toEqual({ tenantId: "t1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad_request" }, 400));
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

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test/metadata" });
    expect(httpsClient.buildUrl("/instance").toString()).toBe("https://example.test/metadata/instance");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getInstance()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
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
    const { fetch } = mockFetch(() => json({ compute: { name: "vm1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "instances_get_metadata");
    if (!tool) {
      throw new Error("instances_get_metadata tool missing");
    }
    const result = await tool.handler({ apiVersion: "2019-06-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"compute\":{\"name\":\"vm1\"}}");
  });

  test("identity_get_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad_request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("identity_get_token", { resource: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("identity_get_token", { resource: "https://vault.azure.net" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("attested and identity info tools return serialized payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/attested/document")
        ? json({ encoding: "pkcs7", signature: "sig" })
        : json({ tenantId: "tenant" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const attested = await server.callTool("attested_get_document", { nonce: "abc123" });
    expect(attested.content[0]?.text).toBe("{\"encoding\":\"pkcs7\",\"signature\":\"sig\"}");
    const info = await server.callTool("identity_get_info", {});
    expect(info.content[0]?.text).toBe("{\"tenantId\":\"tenant\"}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
