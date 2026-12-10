import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BASE_PARAMS,
  DESCRIPTIONS,
  DESCRIPTIONS_PATH,
  DESCRIPTIONS_TEMPLATE,
  EMPTY_DESCRIPTIONS,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DESCRIPTIONS_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PolicyDescription_ListByService",
    ]);
  });
});

describe("OrchidClient", () => {
  test("policyDescriptionListByService hits the descriptions path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(DESCRIPTIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyDescriptionListByService(BASE_PARAMS);
    expect(result).toEqual(DESCRIPTIONS);
    expect(result.count).toBe(2);
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DESCRIPTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("forwards the scope query parameter and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(DESCRIPTIONS));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.policyDescriptionListByService({ ...BASE_PARAMS, scope: "Api" });
    expect(calls[0]?.url.searchParams.get("scope")).toBe("Api");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(EMPTY_DESCRIPTIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.policyDescriptionListByService(BASE_PARAMS);
    expect(result).toEqual(EMPTY_DESCRIPTIONS);
    expect(calls[0]?.url.searchParams.has("scope")).toBe(false);
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(DESCRIPTIONS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.policyDescriptionListByService(BASE_PARAMS);
    await client.policyDescriptionListByService(BASE_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(DESCRIPTIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).resolves.toEqual(DESCRIPTIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policyDescriptionListByService(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(DESCRIPTIONS_TEMPLATE, { ...BASE_PARAMS, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(DESCRIPTIONS_TEMPLATE, { ...BASE_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl(DESCRIPTIONS_TEMPLATE, { subscriptionId: "subid", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(DESCRIPTIONS_TEMPLATE, BASE_PARAMS)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(DESCRIPTIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.policyDescriptionListByService(BASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.policyDescriptionListByService(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${DESCRIPTIONS_TEMPLATE}`,
    ]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "PolicyDescription_ListByService",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_description_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DESCRIPTIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_description_list_by_service");
    if (!tool) {
      throw new Error("policy_description_list_by_service tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, scope: "Product" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DESCRIPTIONS));
    expect(calls[0]?.url.pathname).toBe(DESCRIPTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("scope")).toBe("Product");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const wrongEnum = await server.callTool("policy_description_list_by_service", {
      ...BASE_PARAMS,
      scope: "Unknown",
    });
    expect(wrongEnum.isError).toBe(true);
    const failure = await server.callTool("policy_description_list_by_service", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(EMPTY_DESCRIPTIONS)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(1);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-20"
    );
    expect(server.version).toBe("0.0.1");
  });
});
