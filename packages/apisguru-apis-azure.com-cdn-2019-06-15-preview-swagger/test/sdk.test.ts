import { describe, expect, test } from "bun:test";
import {
  API_OPS,
  ApiError,
  CdnClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpDef,
} from "../src/client";
import { endpointFor } from "../src/endpoints.part";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "subid";
const RG = "RG";
const PROFILE = "profile1";
const ENDPOINT = "endpoint1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys: string[] = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("GET /providers/Microsoft.Cdn/edgenodes");
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("API_OPS is the single source of truth for the manifest", () => {
    expect(Object.keys(API_OPS).length).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      const match: OpDef | undefined = Object.values(API_OPS).find((op) => op[2] === entry.operationId);
      expect(String(match?.[0])).toBe(entry.method);
      expect(String(match?.[1])).toBe(entry.path);
    }
  });

  test("endpoint registry resolves operations by id", () => {
    expect(endpointFor("Profiles_List")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles"
    );
    expect(endpointFor("Profiles_List")?.method).toBe("GET");
    expect(endpointFor("Nope_Nope")).toBeUndefined();
  });
});

describe("CdnClient", () => {
  test("listProfiles issues GET with api-version and returns the ARM envelope", async () => {
    const page = { value: [{ name: PROFILE, location: "WestCentralUs" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new CdnClient({ fetch });
    const result = await client.listProfiles(SUB);
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Cdn/profiles`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-15-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProfile sends a PUT with JSON body and content type", async () => {
    const payload = { location: "WestCentralUs", sku: { name: "Standard_Verizon" } };
    const { fetch, calls } = mockFetch(() => json({ ...payload, name: PROFILE }, 201));
    const client = createClient({ fetch, token: "bearer-value" });
    const created = await client.createProfile(
      { subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE },
      payload
    );
    expect(created.name).toBe(PROFILE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("deleteProfile tolerates 202 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new CdnClient({ fetch });
    await expect(
      client.deleteProfile({ subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("path parameters are URL-encoded and query overrides are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CdnClient({ fetch });
    await client.request(
      API_OPS.getCustomDomain,
      {
        subscriptionId: SUB,
        resourceGroupName: "rg one",
        profileName: PROFILE,
        endpointName: ENDPOINT,
        customDomainName: "www.someDomain.net",
      },
      { query: { extra: "value" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%20one/");
    expect(url.pathname).toContain("/customDomains/www.someDomain.net");
    expect(url.searchParams.get("extra")).toBe("value");
    expect(url.searchParams.get("api-version")).toBe("2019-06-15-preview");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new CdnClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEdgeNodes()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new CdnClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new CdnClient({ fetch, maxRetries: 3 });
    await expect(
      client.getEndpoint({ subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE, endpointName: ENDPOINT })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CdnClient({ fetch, maxRetries: 0 });
    await expect(client.listEdgeNodes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CdnClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and keeps same-origin paths", () => {
    const client = new CdnClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Cdn/operations")).toThrow("Unsupported protocol");
    const other = new CdnClient({ baseUrl: "https://management.azure.com/base" });
    expect(other.buildUrl("/providers/Microsoft.Cdn/operations").origin).toBe("https://management.azure.com");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(35);
    const keys: string[] = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(35);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Standard_Verizon" }] }));
    const tools = createMcpTools(new CdnClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "EdgeNodes_List");
    if (!tool) {
      throw new Error("EdgeNodes_List tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Standard_Verizon\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("handler forwards path params and body then reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new CdnClient({ fetch }));
    const failure = await server.callTool("profiles_create", {
      pathParams: { subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE },
      body: { location: "WestCentralUs" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("{\"location\":\"WestCentralUs\"}");
  });

  test("handler reports missing required path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new CdnClient({ fetch }));
    const result = await server.callTool("profiles_get", { pathParams: { subscriptionId: SUB } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("resourceGroupName");
  });

  test("handler rejects invalid input shapes", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new CdnClient({ fetch }));
    const result = await server.callTool("profiles_list", { pathParams: { subscriptionId: 42 } });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CdnClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });

  test("listTools mirrors the tool catalogue", () => {
    const server = createMcpServer(new CdnClient());
    const listed = server.listTools();
    expect(listed.map((entry) => entry.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
    expect(listed.every((entry) => entry.description.length > 0)).toBe(true);
  });
});
