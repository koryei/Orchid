import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { PIPELINE_TEMPLATES, PIPELINE_TEMPLATES_PATH } from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers });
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PIPELINE_TEMPLATES_PATH}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect([...ids]).toEqual(["PipelineTemplates_List"]);
  });
});

describe("OrchidClient", () => {
  test("pipelineTemplatesList hits the documented path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE_TEMPLATES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.pipelineTemplatesList();
    expect(result).toEqual(PIPELINE_TEMPLATES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PIPELINE_TEMPLATES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("resolves an async token lazily and honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE_TEMPLATES));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.pipelineTemplatesList({ apiVersion: "2018-08-01-preview" });
    expect(result.value?.[0]?.id).toBe("ms-portal-extension-nodejsAppOnWindowsWebApp");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("buildUrl encodes parameters and rejects unsafe or incomplete templates", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers", { subscriptionId: "sub 1" }, {
      "api-version": "2018-08-01-preview",
      filter: undefined,
    });
    expect(url.pathname).toBe("/subscriptions/sub%201/providers");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Missing required path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers")).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(PIPELINE_TEMPLATES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.pipelineTemplatesList()).resolves.toEqual(PIPELINE_TEMPLATES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.pipelineTemplatesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.pipelineTemplatesList()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.pipelineTemplatesList()).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.pipelineTemplatesList()).resolves.toBeUndefined();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.pipelineTemplatesList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PIPELINE_TEMPLATES));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.pipelineTemplatesList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${PIPELINE_TEMPLATES_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ apiVersion: "not-a-version" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("pipeline_templates_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PIPELINE_TEMPLATES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pipeline_templates_list");
    if (!tool) {
      throw new Error("pipeline_templates_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PIPELINE_TEMPLATES));
    expect(calls[0]?.url.pathname).toBe(PIPELINE_TEMPLATES_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pipeline_templates_list", { scope: "Tenant" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pipeline_templates_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const { fetch } = mockFetch(() => json(PIPELINE_TEMPLATES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("pipeline_templates_list");
  });
});
