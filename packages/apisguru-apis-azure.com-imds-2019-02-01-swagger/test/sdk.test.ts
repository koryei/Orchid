import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InstanceMetadataClient,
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
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const instancePayload = {
  compute: {
    azEnvironment: "AzurePublicCloud",
    location: "westus",
    name: "examplevmname",
    osType: "linux",
    vmSize: "Standard_A3",
    publicKeys: [{ keyData: "ssh-rsa 0", path: "/home/user/.ssh/authorized_keys0" }],
  },
  network: {
    interface: [
      {
        macAddress: "00-11-22-33-44-55",
        ipv4: {
          ipAddress: [{ privateIpAddress: "10.0.0.4", publicIpAddress: "20.0.0.4" }],
          subnet: [{ address: "10.0.0.0", prefix: "24" }],
        },
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /attested/document",
      "GET /identity/info",
      "GET /identity/oauth2/token",
      "GET /instance",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Attested_GetDocument",
      "Identity_GetInfo",
      "Identity_GetToken",
      "Instances_GetMetadata",
    ]);
  });
});

describe("InstanceMetadataClient", () => {
  test("getInstanceMetadata hits /instance with the Metadata header", async () => {
    const { fetch, calls } = mockFetch(() => json(instancePayload));
    const client = new InstanceMetadataClient({ fetch });
    const instance = await client.getInstanceMetadata();
    expect(instance.compute?.name).toBe("examplevmname");
    expect(instance.network?.interface?.[0]?.ipv4?.subnet?.[0]?.prefix).toBe("24");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://169.254.169.254");
    expect(url.pathname).toBe("/metadata/instance");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Metadata")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAttestedDocument forwards the nonce and the API version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ encoding: "pkcs7", signature: "MIID" }));
    const client = createClient({ fetch });
    const attested = await client.getAttestedDocument({ nonce: "abcde12345", apiVersion: "2018-10-01" });
    expect(attested.encoding).toBe("pkcs7");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/attested/document");
    expect(url.searchParams.get("nonce")).toBe("abcde12345");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("getIdentityInfo reads the tenant id", async () => {
    const { fetch, calls } = mockFetch(() => json({ tenantId: "abd8daee-d393-4239-9377-883adda3d40f" }));
    const client = new InstanceMetadataClient({ fetch });
    const info = await client.getIdentityInfo();
    expect(info.tenantId).toBe("abd8daee-d393-4239-9377-883adda3d40f");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/identity/info");
  });

  test("getIdentityToken encodes every optional identity selector", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "token", expires_in: "3599" }));
    const client = new InstanceMetadataClient({ fetch });
    const token = await client.getIdentityToken({
      resource: "https://vault.azure.net",
      clientId: "be5947ed",
      authority: "https://login.microsoftonline.com",
      bypassCache: true,
    });
    expect(token.access_token).toBe("token");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/metadata/identity/oauth2/token");
    expect(url.searchParams.get("resource")).toBe("https://vault.azure.net");
    expect(url.searchParams.get("client_id")).toBe("be5947ed");
    expect(url.searchParams.get("authority")).toBe("https://login.microsoftonline.com");
    expect(url.searchParams.get("bypass_cache")).toBe("true");
    expect(url.searchParams.has("object_id")).toBe(false);
    await expect(client.getIdentityToken({ resource: "  " })).rejects.toThrow("resource is required");
    await expect(
      client.getIdentityToken({ resource: "https://vault.azure.net", bypassCache: false })
    ).rejects.toThrow("bypass_cache");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(instancePayload)
    );
    const client = new InstanceMetadataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInstanceMetadata()).resolves.toEqual(instancePayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new InstanceMetadataClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstanceMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new InstanceMetadataClient({ fetch, maxRetries: 3 });
    await expect(client.getIdentityInfo()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new InstanceMetadataClient({ fetch, maxRetries: 0 });
    await expect(client.getInstanceMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal and keeps custom headers", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new InstanceMetadataClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getIdentityInfo({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection, bad protocols and relative paths", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new InstanceMetadataClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.getIdentityInfo()).rejects.toThrow("Invalid value for header X-Bad");
    const emptyMetadata = new InstanceMetadataClient({ fetch, metadata: "" });
    await expect(emptyMetadata.getIdentityInfo()).rejects.toThrow("Invalid value for header Metadata");
    expect(() => new InstanceMetadataClient({ baseUrl: "ftp://example.test" }).buildUrl("/instance")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new InstanceMetadataClient().buildUrl("instance")).toThrow("must be absolute");
  });

  test("normalizes the base path and drops empty query values", () => {
    const client = new InstanceMetadataClient({ baseUrl: "https://example.test/metadata/" });
    expect(client.buildUrl("/instance").toString()).toBe(
      "https://example.test/metadata/instance"
    );
    expect(client.buildUrl("/instance", { "api-version": "2019-02-01", nonce: "" }).toString()).toBe(
      "https://example.test/metadata/instance?api-version=2019-02-01"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_instance_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(instancePayload));
    const tools = createMcpTools(new InstanceMetadataClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_instance_metadata");
    if (!tool) {
      throw new Error("get_instance_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").compute.name).toBe("examplevmname");
  });

  test("get_identity_token validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new InstanceMetadataClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_identity_token", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const conflicting = await server.callTool("get_identity_token", {
      resource: "https://vault.azure.net",
      clientId: "a",
      objectId: "b",
    });
    expect(conflicting.isError).toBe(true);
    const failure = await server.callTool("get_identity_token", { resource: "https://vault.azure.net" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_attested_document rejects a non-alphanumeric nonce", async () => {
    const { fetch, calls } = mockFetch(() => json({ encoding: "pkcs7", signature: "x" }));
    const server = createMcpServer(new InstanceMetadataClient({ fetch }));
    const invalid = await server.callTool("get_attested_document", { nonce: "bad nonce!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_attested_document", { nonce: "abc123" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").encoding).toBe("pkcs7");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new InstanceMetadataClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-imds-2019-02-01-swagger");
    expect(server.version).toBe("2019-02-01");
  });
});
