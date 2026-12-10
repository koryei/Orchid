import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Transformation,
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

const TRANSFORMATION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}";

const TRANSFORMATION: Transformation = {
  id: "/subscriptions/56b5e0a9-b645-407d-99b0-c64f86013e3d/resourceGroups/sjrg4423/providers/Microsoft.StreamAnalytics/streamingjobs/sj8374/transformations/transformation952",
  name: "transformation952",
  properties: { query: "Select Id, Name from inputtest", streamingUnits: 6 },
  type: "Microsoft.StreamAnalytics/streamingjobs/transformations",
};

const PATH_PARAMS = {
  subscriptionId: "56b5e0a9-b645-407d-99b0-c64f86013e3d",
  resourceGroupName: "sjrg4423",
  jobName: "sj8374",
  transformationName: "transformation952",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${TRANSFORMATION_PATH}`,
      `PATCH ${TRANSFORMATION_PATH}`,
      `PUT ${TRANSFORMATION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("transformationsGet hits the transformation path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORMATION));
    const client = new OrchidClient({ fetch });
    const result = await client.transformationsGet(PATH_PARAMS);
    expect(result).toEqual(TRANSFORMATION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${PATH_PARAMS.subscriptionId}/resourcegroups/sjrg4423/providers/Microsoft.StreamAnalytics/streamingjobs/sj8374/transformations/transformation952`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("transformationsUpdate issues PATCH with If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORMATION));
    const client = createClient({ fetch });
    const body: Transformation = { properties: { query: "New query", streamingUnits: 6 } };
    const result = await client.transformationsUpdate({
      ...PATH_PARAMS,
      ifMatch: "fc6f7a9b-3eea-4589-8265-cc854ec25f5a",
      body,
    });
    expect(result).toEqual(TRANSFORMATION);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("fc6f7a9b-3eea-4589-8265-cc854ec25f5a");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("transformationsCreateOrReplace issues PUT with If-Match, If-None-Match and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORMATION, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.transformationsCreateOrReplace({
      ...PATH_PARAMS,
      ifMatch: "be3cfaa2-3d02-4624-92d7-a26766306c8b",
      ifNoneMatch: "*",
      body: TRANSFORMATION,
    });
    expect(result).toEqual(TRANSFORMATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("be3cfaa2-3d02-4624-92d7-a26766306c8b");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("encodes path parameters and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORMATION));
    const client = new OrchidClient({ fetch });
    await client.transformationsGet({ ...PATH_PARAMS, jobName: "job name/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/streamingjobs/job%20name%2F1/transformations/");
    expect(() => client.transformationsGet({ ...PATH_PARAMS, transformationName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TRANSFORMATION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.transformationsGet(PATH_PARAMS)).resolves.toEqual(TRANSFORMATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.transformationsGet(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.transformationsGet(PATH_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.transformationsGet(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and protocol-relative paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpsClient.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
    expect(httpsClient.buildUrl("/subscriptions", { "api-version": "2016-03-01" }).toString()).toBe(
      "https://management.azure.com/subscriptions?api-version=2016-03-01"
    );
  });

  test("rejects CRLF header injection before calling fetch", async () => {
    const injector = new OrchidClient({
      headers: { "X-Evil": "value\r\nX-Injected: 1" },
      fetch: () => Promise.reject(new Error("fetch must not be called")),
    });
    await expect(injector.transformationsGet(PATH_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.transformationsGet(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TRANSFORMATION_PATH}`,
      `PATCH ${TRANSFORMATION_PATH}`,
      `PUT ${TRANSFORMATION_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("transformations_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORMATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "transformations_get");
    if (!tool) {
      throw new Error("transformations_get tool missing");
    }
    const result = await tool.handler(PATH_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TRANSFORMATION));
    expect(calls[0]?.method).toBe("GET");
  });

  test("transformations_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transformations_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("transformations_update", {
      ...PATH_PARAMS,
      body: { properties: { query: "select 1" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("transformations_create_or_replace returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(TRANSFORMATION, 201)).fetch })
    );
    const ok = await server.callTool("transformations_create_or_replace", {
      ...PATH_PARAMS,
      ifNoneMatch: "*",
      body: TRANSFORMATION,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TRANSFORMATION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
