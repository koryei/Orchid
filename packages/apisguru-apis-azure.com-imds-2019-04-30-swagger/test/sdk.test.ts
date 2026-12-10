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
  test("getAttestedDocument sends api-version, nonce and the Metadata header", async () => {
    const payload = { encoding: "pkcs7", signature: "signed" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAttestedDocument({ nonce: "abcde12345" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://169.254.169.254");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("api-version")).toBe("2019-04-30");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getIdentityInfo decodes the tenant id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tenantId: "abd8daee-d393-4239-9377-883adda3d40f" })
    );
    const client = createClient({ fetch, apiVersion: "2018-10-01" });
    const info = await client.getIdentityInfo();
    expect(info.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/info");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getIdentityToken requires resource and forwards optional identity selectors", async () => {
    const token = {
      access_token: "dummytoken",
      expires_in: "3599",
      resource: "https://vault.azure.net",
    };
    const { fetch, calls } = mockFetch(() => json(token));
    const client = new OrchidClient({ fetch });
    const result = await client.getIdentityToken({
      resource: "https://vault.azure.net",
      clientId: "be5947ed",
      objectId: "obj-1",
      msiResId: "/subscriptions/1",
      authority: "https://login.microsoftonline.com/tenant",
      bypassCache: true,
    });
    expect(result).toEqual(token);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed");
    expect(url.searchParams.get("object_id")).toBe("obj-1");
    expect(url.searchParams.get("msi_res_id")).toBe("/subscriptions/1");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com/tenant");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
  });

  test("getInstanceMetadata decodes compute and network blocks", async () => {
    const payload = {
      compute: { location: "westus", name: "examplevmname", vmSize: "Standard_A3" },
      network: { interface: [{ macAddress: "00-15-5d-01" }] },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/metadata/" });
    const instance = await client.getInstanceMetadata();
    expect(instance.compute?.name).toBe("examplevmname");
    expect(instance.network?.interface?.[0]?.macAddress).toBe("00-15-5d-01");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/metadata/instance");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ tenantId: "t" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIdentityInfo()).resolves.toEqual({ tenantId: "t" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstanceMetadata().catch((err: unknown) => err);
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
    await expect(client.getIdentityInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInstanceMetadata({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/instance")).toThrow("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => json({ tenantId: "t" }));
    const poisoned = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(poisoned.getIdentityInfo()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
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

  test("identity_get_token handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "tok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "identity_get_token");
    if (!tool) {
      throw new Error("identity_get_token tool missing");
    }
    const invalid = await tool.handler({});
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ resource: "https://vault.azure.net", bypassCache: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"access_token":"tok"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("resource")).toBe("https://vault.azure.net");
  });

  test("instances_get_metadata reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("instances_get_metadata", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("attested_get_document rejects a non-alphanumeric nonce", async () => {
    const { fetch } = mockFetch(() => json({ encoding: "pkcs7" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("attested_get_document", { nonce: "bad nonce!" });
    expect(result.isError).toBe(true);
    const ok = await server.callTool("attested_get_document", { nonce: "abc123" });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
