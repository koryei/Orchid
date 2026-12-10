import { describe, expect, it } from "bun:test";
import {
  ApiError,
  IapClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  resourceNameSchema,
  tunnelDestGroupSchema,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const destGroup = { cidrs: ["10.0.0.0/8"], fqdns: ["app.example.com"], name: "my-group" };

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}:iapSettings",
      "PATCH /v1/{name}:iapSettings",
      "POST /v1/{name}:resetSecret",
      "POST /v1/{name}:validateAttributeExpression",
      "GET /v1/{parent}/brands",
      "POST /v1/{parent}/brands",
      "GET /v1/{parent}/destGroups",
      "POST /v1/{parent}/destGroups",
      "GET /v1/{parent}/identityAwareProxyClients",
      "POST /v1/{parent}/identityAwareProxyClients",
      "POST /v1/{resource}:getIamPolicy",
      "POST /v1/{resource}:setIamPolicy",
      "POST /v1/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("IapClient", () => {
  it("gets a TunnelDestGroup and encodes the resource name segments", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(destGroup));
    const client = createClient({ baseUrl: "https://iap.example.test", token: "oauth-token", fetch });

    const group = await client.getTunnelDestGroup(
      "projects/123/iap_tunnel/locations/us/destGroups/g-1",
    );

    expect(group.name).toBe("my-group");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://iap.example.test/v1/projects/123/iap_tunnel/locations/us/destGroups/g-1",
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  it("patches IAP settings with an update mask and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "projects/1/iap_web" }));
    const client = createClient({ baseUrl: "https://iap.example.test", fetch });

    const settings = await client.updateIapSettings(
      "projects/1/iap_web",
      { name: "projects/1/iap_web", accessSettings: { corsSettings: { allowHttpOptions: true } } },
      { updateMask: "access_settings.cors_settings" },
    );

    expect(settings.name).toBe("projects/1/iap_web");
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.url).toContain("/v1/projects/1/iap_web:iapSettings");
    expect(call?.url).toContain("updateMask=access_settings.cors_settings");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}").accessSettings.corsSettings.allowHttpOptions).toBe(true);
  });

  it("lists tunnel dest groups with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ nextPageToken: "t2", tunnelDestGroups: [destGroup] }),
    );
    const client = createClient({ baseUrl: "https://iap.example.test", apiKey: "api-key", fetch });

    const page = await client.listTunnelDestGroups("projects/123/iap_tunnel/locations/-", {
      pageSize: 50,
      pageToken: "t1",
    });

    expect(page.nextPageToken).toBe("t2");
    expect(page.tunnelDestGroups?.[0]?.fqdns).toEqual(["app.example.com"]);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/123/iap_tunnel/locations/-/destGroups");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("api-key");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  it("posts an IAM policy request to the :setIamPolicy endpoint", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ version: 3, bindings: [] }));
    const client = createClient({ baseUrl: "https://iap.example.test", fetch });

    const policy = await client.setIamPolicy("projects/1/iap_web/applications/2", {
      policy: { version: 3, bindings: [{ role: "roles/iap.httpsResourceAccessor", members: ["user:a@b.c"] }] },
    });

    expect(policy.version).toBe(3);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/1/iap_web/applications/2:setIamPolicy");
    expect(calls[0]?.method).toBe("POST");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "backend unavailable" } }), { status: 503 })
        : jsonResponse({ brands: [] }),
    );
    const client = createClient({ baseUrl: "https://iap.example.test", fetch, baseDelayMs: 1 });

    const brands = await client.listBrands("projects/123");

    expect(brands.brands).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ identityAwareProxyClients: [], nextPageToken: "n2" }),
    );
    const client = createClient({ baseUrl: "https://iap.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listIdentityAwareProxyClients("projects/1/brands/2");

    expect(page.nextPageToken).toBe("n2");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "permission denied" } }), {
        status: 403,
      }),
    );
    const client = createClient({ baseUrl: "https://iap.example.test", fetch, baseDelayMs: 1 });

    const error = await client.deleteTunnelDestGroup("projects/1/iap_tunnel/locations/us/destGroups/g").catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("permission denied");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new IapClient({
      baseUrl: "https://iap.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getIapSettings("projects/1/iap_web").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });

    const error = await client.listBrands("projects/1").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal in resource names", async () => {
    const client = createClient({ baseUrl: "https://iap.example.test" });

    const error = await client.getTunnelDestGroup("projects/1/../../etc").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(destGroup));
    const client = createClient({ baseUrl: "https://iap.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("update_tunnel_dest_group", {
      name: "projects/1/iap_tunnel/locations/us/destGroups/g",
      body: { fqdns: ["a.example.com"] },
      updateMask: "fqdns",
    });

    expect(result).toEqual(destGroup);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ fqdns: ["a.example.com"] });
    expect(calls[0]?.url).toContain("updateMask=fqdns");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://iap.example.test", fetch });

    const error = await callTool(client, "list_tunnel_dest_groups", {
      parent: "projects/1",
      pageSize: 5000,
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://iap.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates resource names and tunnel dest group payloads", () => {
    expect(resourceNameSchema.safeParse("projects/1/brands/2").success).toBe(true);
    expect(resourceNameSchema.safeParse("projects//brands").success).toBe(false);
    expect(resourceNameSchema.safeParse("projects/../brands").success).toBe(false);
    expect(tunnelDestGroupSchema.safeParse({ cidrs: ["10.0.0.0/8"] }).success).toBe(true);
    expect(tunnelDestGroupSchema.safeParse({ cidrs: [1] }).success).toBe(false);
  });
});
