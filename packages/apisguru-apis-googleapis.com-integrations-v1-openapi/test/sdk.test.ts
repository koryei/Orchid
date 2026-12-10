import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { IntegrationsClient, IntegrationsApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): IntegrationsClient {
  return new IntegrationsClient({
    baseUrl: "https://integrations.googleapis.com",
    accessToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("IntegrationsClient", () => {
  test("connectorPlatformRegionsEnumerate issues an authenticated GET", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { regions: ["us-central1"] }));
    const client = makeClient(fetch);
    const result = await client.connectorPlatformRegionsEnumerate();
    expect(result).toEqual({ regions: ["us-central1"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://integrations.googleapis.com/v1/connectorPlatformRegions:enumerate");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getSfdcChannel interpolates a slash-bearing resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "channels/1" }));
    const client = makeClient(fetch);
    const result = await client.getSfdcChannel("projects/p/locations/l/sfdcInstances/i/sfdcChannels/c");
    expect(result).toEqual({ name: "channels/1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://integrations.googleapis.com/v1/projects/p/locations/l/sfdcInstances/i/sfdcChannels/c"
    );
  });

  test("listExecutions forwards filter parameters and array queries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { executions: [] }));
    const client = makeClient(fetch);
    await client.listExecutions("projects/p/locations/l", {
      filter: 'workflow_name="wf"',
      "filterParams.taskStatuses": ["SUCCEEDED", "FAILED"],
      pageSize: 5,
      refreshAcl: true,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/p/locations/l/executions");
    expect(url.searchParams.get("filter")).toBe('workflow_name="wf"');
    expect(url.searchParams.getAll("filterParams.taskStatuses")).toEqual(["SUCCEEDED", "FAILED"]);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("refreshAcl")).toBe("true");
  });

  test("createIntegrationVersion sends a JSON body plus query flags", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "versions/1" }));
    const client = makeClient(fetch);
    const created = await client.createIntegrationVersion(
      "projects/p/locations/l/integrations/i",
      { description: "draft" },
      { newIntegration: true }
    );
    expect(created).toEqual({ name: "versions/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ description: "draft" });
    expect(String(calls[0]?.url)).toContain("newIntegration=true");
  });

  test("deleteSfdcChannel tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteSfdcChannel("projects/p/locations/l/sfdcInstances/i/sfdcChannels/c")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { regions: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.connectorPlatformRegionsEnumerate();
    expect(result).toEqual({ regions: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces an IntegrationsApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Channel not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getSfdcChannel("projects/p/locations/l/sfdcInstances/i/sfdcChannels/missing").catch(
      (caught: unknown) => caught
    );
    expect(err instanceof IntegrationsApiError).toBe(true);
    const apiError = err as IntegrationsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Channel not found");
  });

  test("refreshes the bearer token through getAccessToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new IntegrationsClient({
      fetch,
      maxRetries: 0,
      getAccessToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getClient("projects/p/locations/l");
    await client.getClientMetadata("projects/p");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters per segment and appends query strings", () => {
    const url = buildUrl(
      "https://integrations.googleapis.com",
      "/v1/{parent}/authConfigs",
      { parent: "projects/p 1/locations/l" },
      { pageSize: 10, filter: undefined }
    );
    expect(url).toBe("https://integrations.googleapis.com/v1/projects/p%201/locations/l/authConfigs?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://integrations.googleapis.com", "/v1/{name}", { name: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/connectorPlatformRegions:enumerate")).toThrow();
  });

  test("rejects CRLF injection in query values via encoding", () => {
    const url = buildUrl("https://integrations.googleapis.com", "/v1/callback:generateToken", undefined, {
      state: "a\r\nX-Injected: 1",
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

  test("list_integrations handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { integrations: [{ name: "i/1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_integrations", { parent: "projects/p/locations/l" }, client);
    expect(result).toEqual({ integrations: [{ name: "i/1" }] });
    expect(calls[0]?.url).toBe("https://integrations.googleapis.com/v1/projects/p/locations/l/integrations");
  });

  test("create_auth_config handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "authConfigs/1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_auth_config",
      { parent: "projects/p/locations/l", body: { displayName: "acme" }, clientCertificatePassphrase: "secret" },
      client
    );
    expect(result).toEqual({ name: "authConfigs/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ displayName: "acme" });
    expect(String(calls[0]?.url)).toContain("clientCertificate.passphrase=secret");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_client");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("callback_generate_token handler is parameterless-capable and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { message: "ok" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("callback_generate_token", {}, client);
    expect(result).toEqual({ message: "ok" });
    expect(calls[0]?.url).toBe("https://integrations.googleapis.com/v1/callback:generateToken");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-integrations-v1-openapi", "test"))).toBe(true);
  });
});
