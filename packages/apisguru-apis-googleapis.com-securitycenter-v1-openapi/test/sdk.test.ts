import { describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  SDK_ENDPOINTS,
  SecurityCenterApiError,
  SecurityCenterClient,
  buildUrl,
  callMcpTool,
  encodeResourceName,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type Responder = (req: RecordedRequest, index: number) => Response;

type FetchImpl = (input: URL | RequestInfo, init?: RequestInit) => Promise<Response>;

/** Adapts a plain fetch implementation to Bun's `fetch` type (which also carries `preconnect`). */
function asFetch(impl: FetchImpl): typeof globalThis.fetch {
  const withPreconnect = Object.assign(impl, {
    preconnect: (_url: string | URL): void => undefined,
  });
  return withPreconnect as unknown as typeof globalThis.fetch;
}

function mockClient(
  responder: Responder,
  options: Partial<ConstructorParameters<typeof SecurityCenterClient>[0]> = {}
): { client: SecurityCenterClient; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetchImpl = asFetch(async (input, init) => {
    const request = new Request(input as string, init);
    const text = request.body ? await request.text() : undefined;
    const recorded: RecordedRequest = {
      method: request.method,
      url: request.url,
      headers: request.headers,
      body: text,
    };
    requests.push(recorded);
    return responder(recorded, requests.length - 1);
  });
  const client = new SecurityCenterClient({
    baseUrl: "https://securitycenter.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    baseDelayMs: 1,
    ...options,
  });
  return { client, requests };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(34);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1/{parent}/findings");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(keys).toContain("PATCH /v1/{name}");
  });

  test("exposes one MCP tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS_BY_NAME.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("URL construction", () => {
  test("substitutes resource names while preserving hierarchy separators", () => {
    const url = buildUrl(
      "https://securitycenter.googleapis.com",
      "/v1/{parent}/findings",
      { parent: "organizations/123/sources/-" },
      { pageSize: 5, filter: "state=\"ACTIVE\"", pageToken: undefined }
    );
    expect(url).toBe(
      "https://securitycenter.googleapis.com/v1/organizations/123/sources/-/findings?pageSize=5&filter=state%3D%22ACTIVE%22"
    );
  });

  test("rejects traversal segments, empty segments and backslashes", () => {
    expect(() => encodeResourceName("organizations/../secrets")).toThrow();
    expect(() => encodeResourceName("../etc/passwd")).toThrow();
    expect(() => encodeResourceName("organizations//sources")).toThrow();
    expect(() => encodeResourceName("organizations\\123")).toThrow();
    expect(() => encodeResourceName("")).toThrow();
    expect(() => encodeResourceName("organizations/12\r\n3")).toThrow();
  });

  test("rejects a missing path parameter and non-http protocols", () => {
    expect(() => buildUrl("https://securitycenter.googleapis.com", "/v1/{parent}/assets")).toThrow(
      /Missing required path parameter/
    );
    expect(() => buildUrl("file:///etc/passwd", "/v1/{parent}/assets", { parent: "projects/1" })).toThrow(
      /Unsupported protocol/
    );
  });
});

describe("SDK transport", () => {
  test("listFindings sends an authorized GET with query parameters", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ listFindingsResults: [], totalSize: 0 }));
    const result = await client.listFindings("organizations/42/sources/-", { pageSize: 10, orderBy: "name" });
    expect(result).toEqual({ listFindingsResults: [], totalSize: 0 });
    expect(requests.length).toBe(1);
    const sent = requests[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(sent?.url).toBe(
      "https://securitycenter.googleapis.com/v1/organizations/42/sources/-/findings?pageSize=10&orderBy=name"
    );
    expect(sent?.body).toBeUndefined();
  });

  test("createFinding posts a JSON body with the findingId query parameter", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ name: "organizations/42/sources/7/findings/abc" }));
    const created = await client.createFinding(
      "organizations/42/sources/7",
      { category: "XSS", state: "ACTIVE" },
      { findingId: "abc" }
    );
    expect(created).toEqual({ name: "organizations/42/sources/7/findings/abc" });
    const sent = requests[0];
    expect(sent?.method).toBe("POST");
    expect(sent?.headers.get("Content-Type")).toBe("application/json");
    expect(sent?.url).toBe("https://securitycenter.googleapis.com/v1/organizations/42/sources/7/findings?findingId=abc");
    expect(JSON.parse(sent?.body ?? "{}")).toEqual({ category: "XSS", state: "ACTIVE" });
  });

  test("deleteCustomModule returns the empty body of a successful delete", async () => {
    const { client, requests } = mockClient(() => new Response("", { status: 200 }));
    const result = await client.deleteCustomModule("projects/9/securityHealthAnalyticsSettings/customModules/5");
    expect(result).toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.url).toBe(
      "https://securitycenter.googleapis.com/v1/projects/9/securityHealthAnalyticsSettings/customModules/5"
    );
  });

  test("retries 503 responses with backoff and then succeeds", async () => {
    const { client, requests } = mockClient((_req, index) =>
      index === 0 ? jsonResponse({ error: { code: 503 } }, 503) : jsonResponse({ assets: [] })
    );
    const result = await client.listAssets("projects/1");
    expect(result).toEqual({ assets: [] });
    expect(requests.length).toBe(2);
  });

  test("honours Retry-After on 429 and surfaces the API error after retries", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ error: { code: 429 } }, 429, { "Retry-After": "0" }));
    await expect(client.listSources("projects/1")).rejects.toBeInstanceOf(SecurityCenterApiError);
    expect(requests.length).toBe(3);
    let caught: unknown;
    try {
      await client.listSources("projects/1");
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof SecurityCenterApiError).toBe(true);
    expect(caught instanceof SecurityCenterApiError ? caught.status : 0).toBe(429);
  });

  test("does not retry a 404 and reports the parsed error body", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ error: { code: 404, message: "Not found" } }, 404));
    let caught: unknown;
    try {
      await client.getEffectiveCustomModule("projects/1/securityHealthAnalyticsSettings/effectiveCustomModules/2");
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof SecurityCenterApiError).toBe(true);
    expect(caught instanceof SecurityCenterApiError ? caught.status : 0).toBe(404);
    expect(caught instanceof SecurityCenterApiError ? caught.body : undefined).toEqual({
      error: { code: 404, message: "Not found" },
    });
    expect(requests.length).toBe(1);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = asFetch(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );
    const client = new SecurityCenterClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listMuteConfigs("projects/1")).rejects.toThrow(/aborted/);
  });

  test("refreshes the token through getToken before each request", async () => {
    let issued = 0;
    const { client, requests } = mockClient(() => jsonResponse({}), {
      token: undefined,
      getToken: () => `token-${++issued}`,
    });
    await client.listNotificationConfigs("projects/1");
    await client.listNotificationConfigs("projects/1");
    expect(requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("rejects header values containing CR or LF", async () => {
    const { client } = mockClient(() => jsonResponse({}), { headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listValuedResources("organizations/1")).rejects.toThrow(/CR or LF/);
  });
});

describe("MCP tool handlers", () => {
  test("list_assets validates input and calls the SDK", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ listAssetsResults: [] }));
    const output = await callMcpTool("list_assets", { parent: "organizations/1", query: { pageSize: 3 } }, client);
    expect(output).toEqual({ listAssetsResults: [] });
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.url).toBe("https://securitycenter.googleapis.com/v1/organizations/1/assets?pageSize=3");
  });

  test("set_finding_state forwards the validated body", async () => {
    const { client, requests } = mockClient(() => jsonResponse({ name: "organizations/1/sources/2/findings/3" }));
    const tool = MCP_TOOLS_BY_NAME.get("set_finding_state");
    expect(tool).toBeDefined();
    const output = await tool?.handler(
      { name: "organizations/1/sources/2/findings/3", body: { state: "INACTIVE" } },
      client
    );
    expect(output).toEqual({ name: "organizations/1/sources/2/findings/3" });
    expect(requests[0]?.body).toBe(JSON.stringify({ state: "INACTIVE" }));
    expect(requests[0]?.url).toBe("https://securitycenter.googleapis.com/v1/organizations/1/sources/2/findings/3:setState");
  });

  test("strict schemas reject unknown arguments and malformed values", async () => {
    const { client } = mockClient(() => jsonResponse({}));
    await expect(callMcpTool("list_assets", { parent: "organizations/1", unexpected: true }, client)).rejects.toThrow();
    await expect(callMcpTool("list_assets", { parent: "" }, client)).rejects.toThrow();
    await expect(
      callMcpTool("list_assets", { parent: "organizations/1", query: { pageSize: -4 } }, client)
    ).rejects.toThrow();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow(/Unknown MCP tool/);
  });

  test("every MCP tool executes against a mock transport", async () => {
    const { client } = mockClient(() => jsonResponse({ ok: true }));
    for (const tool of MCP_TOOLS) {
      const pathParams: Record<string, string> = {};
      for (const key of ["name", "parent", "resource"]) {
        if (tool.path.includes(`{${key}}`)) {
          pathParams[key] = `projects/1/${key}s/2`;
        }
      }
      const args: Record<string, unknown> = { ...pathParams };
      if (tool.inputSchema.safeParse(args).success === false) {
        args.body = {};
      }
      const result = await tool.handler(args, client);
      expect(result).toEqual({ ok: true });
    }
  });
});
