import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VMExtension,
  type VMExtensionParameters,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const LIST_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension";

const VERSION_PATH = `${LIST_PATH}/publishers/{publisher}/types/{type}/versions/{version}`;

const RESOLVED_LIST_PATH =
  "/subscriptions/sub-1/providers/Microsoft.Compute.Admin/locations/local/artifactTypes/VMExtension";

const RESOLVED_VERSION_PATH = `${RESOLVED_LIST_PATH}/publishers/Microsoft/types/MicroExtension/versions/0.2.0`;

const SAMPLE: VMExtension = {
  id: RESOLVED_VERSION_PATH,
  location: "local",
  name: "0.2.0",
  type: "Microsoft.Compute.Admin/locations/artifactTypes/VMExtension/publishers/types/versions/",
  properties: {
    computeRole: "N/A",
    isSystemExtension: false,
    provisioningState: "Succeeded",
    supportMultipleExtensions: true,
    vmOsType: "Linux",
    vmScaleSetEnabled: false,
  },
};

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  location: "local",
  publisher: "Microsoft",
  type: "MicroExtension",
  version: "0.2.0",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LIST_PATH}`,
      `DELETE ${VERSION_PATH}`,
      `GET ${VERSION_PATH}`,
      `PUT ${VERSION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("vmExtensionsList hits the list path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.vmExtensionsList({ subscriptionId: "sub-1", location: "local" });
    expect(result).toEqual([SAMPLE]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(RESOLVED_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("vmExtensionsGet resolves the version path and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch });
    const result = await client.vmExtensionsGet({ ...PATH_PARAMS, apiVersion: "2019-08-08-preview" });
    expect(result).toEqual(SAMPLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(RESOLVED_VERSION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("vmExtensionsCreate sends the JSON body with content-type", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const body: VMExtensionParameters = {
      properties: { vmOsType: "Linux", isSystemExtension: false },
    };
    await client.vmExtensionsCreate({ ...PATH_PARAMS, body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_VERSION_PATH);
  });

  test("vmExtensionsDelete tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.vmExtensionsDelete(PATH_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RESOLVED_VERSION_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([SAMPLE])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.vmExtensionsList({ subscriptionId: "sub-1", location: "local" })
    ).resolves.toEqual([SAMPLE]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.vmExtensionsGet(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vmExtensionsDelete(PATH_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.vmExtensionsList({ subscriptionId: "sub-1", location: "local" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.vmExtensionsList(
        { subscriptionId: "sub-1", location: "local" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const params = { subscriptionId: "sub-1", location: "local" };
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(LIST_PATH, params)).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl(LIST_PATH, { subscriptionId: "..", location: "local" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl(LIST_PATH, { location: "local" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(
      client.vmExtensionsList({ subscriptionId: "sub-1", location: "local" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(
      [`GET ${LIST_PATH}`, `DELETE ${VERSION_PATH}`, `GET ${VERSION_PATH}`, `PUT ${VERSION_PATH}`].sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vm_extensions_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vm_extensions_list");
    if (!tool) {
      throw new Error("vm_extensions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1", location: "local" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([SAMPLE]));
    expect(calls).toHaveLength(1);
  });

  test("vm_extensions_create handler sends the body and returns the created image", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vm_extensions_create", {
      ...PATH_PARAMS,
      body: { properties: { vmOsType: "Windows" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE));
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { vmOsType: "Windows" } }));
  });

  test("vm_extensions_delete handler reports the deleted version", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vm_extensions_delete", PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, version: "0.2.0" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("vm_extensions_get", { ...PATH_PARAMS, apiVersion: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vm_extensions_get", PATH_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
