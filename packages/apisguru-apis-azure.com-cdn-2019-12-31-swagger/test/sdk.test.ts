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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const base = {
  subscriptionId: "subid",
  resourceGroupName: "RG",
  profileName: "profile1",
};

describe("SDK endpoint manifest", () => {
  test("declares one entry per OpenAPI operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(42);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(42);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}"
    );
  });
});

describe("OrchidClient", () => {
  test("profilesGet resolves path params, encodes them and appends api-version", async () => {
    const profile = { name: "profile1", location: "WestCentralUs" };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch, token: "token-123" });
    const result = await client.profilesGet(base);
    expect(result).toEqual(profile);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-31");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("profilesCreate sends a JSON body with the PUT verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "profile1" }, 201));
    const client = createClient({ fetch });
    const payload = { location: "WestCentralUs", sku: { name: "Standard_Verizon" } };
    const created = await client.profilesCreate(base, payload);
    expect(created).toEqual({ name: "profile1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("endpointsPurgeContent posts to the purge action and returns undefined on 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.endpointsPurgeContent(
      { ...base, endpointName: "endpoint1" },
      { contentPaths: ["/pictures/city.png"] }
    );
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1/purge"
    );
    expect(calls[0]?.body).toBe('{"contentPaths":["/pictures/city.png"]}');
  });

  test("customDomainsEnableCustomHttps omits the body when none is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www-someDomain-net" }, 202));
    const client = new OrchidClient({ fetch });
    await client.customDomainsEnableCustomHttps({
      ...base,
      endpointName: "endpoint1",
      customDomainName: "www-someDomain-net",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/customDomains/www-someDomain-net/enableCustomHttps")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("checkNameAvailability posts the request body to the provider path", async () => {
    const output = { nameAvailable: false, message: "Name not available", reason: "Name is already in use" };
    const { fetch, calls } = mockFetch(() => json(output));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability({
      name: "endpoint4899",
      type: "Microsoft.Cdn/Profiles/Endpoints",
    });
    expect(result).toEqual(output);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Cdn/checkNameAvailability");
    expect(calls[0]?.method).toBe("POST");
  });

  test("call rejects unknown operation ids and missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Nope_Unknown")).rejects.toThrow("Unknown operationId: Nope_Unknown");
    expect(() => OrchidClient.resolvePath("/subscriptions/{subscriptionId}", {})).toThrow(
      'Missing path parameter "subscriptionId"'
    );
    expect(
      OrchidClient.resolvePath("/subscriptions/{subscriptionId}/x", { subscriptionId: "a b/c" })
    ).toBe("/subscriptions/a%20b%2Fc/x");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.edgeNodesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow(
      "HTTP 401 for GET /providers/Microsoft.Cdn/operations"
    );
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Cdn/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(42);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(42);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call for a path-parameterised tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "origins_list_by_endpoint");
    if (!tool) {
      throw new Error("origins_list_by_endpoint tool missing");
    }
    const result = await tool.handler({ ...base, endpointName: "endpoint1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/endpoints/endpoint1/origins")).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("handler forwards a JSON body for body-carrying operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ isValid: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("validate_probe", {
      subscriptionId: "subid",
      body: { probeURL: "https://example.test/a.png" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"isValid":true}');
    expect(calls[0]?.body).toBe('{"probeURL":"https://example.test/a.png"}');
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_get", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(42);
  });
});
