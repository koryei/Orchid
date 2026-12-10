import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ANNOTATIONS_PATH,
  ANNOTATIONS_TEMPLATE,
  ANNOTATION,
  ANNOTATION_ID,
  ANNOTATION_LIST,
  ANNOTATION_PARAMS,
  ANNOTATION_PATH,
  COMPONENT,
  CREATED_ANNOTATIONS,
  END,
  RANGE,
  RESOURCE_GROUP,
  RESOURCE_NAME,
  START,
  SUB_ID,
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${ANNOTATIONS_TEMPLATE}`,
      `PUT ${ANNOTATIONS_TEMPLATE}`,
      `DELETE ${ANNOTATIONS_TEMPLATE}/{annotationId}`,
      `GET ${ANNOTATIONS_TEMPLATE}/{annotationId}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId))).toEqual(
      new Set(["Annotations_List", "Annotations_Create", "Annotations_Delete", "Annotations_Get"])
    );
  });
});

describe("OrchidClient", () => {
  test("listAnnotations sends start and end query parameters with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ANNOTATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAnnotations(COMPONENT, RANGE);
    expect(result).toEqual(ANNOTATION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ANNOTATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("start")).toBe(START);
    expect(calls[0]?.url.searchParams.get("end")).toBe(END);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createAnnotation PUTs the annotation as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_ANNOTATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createAnnotation(COMPONENT, ANNOTATION);
    expect(created).toEqual(CREATED_ANNOTATIONS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(ANNOTATIONS_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ANNOTATION);
  });

  test("getAnnotation interpolates the annotation id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CREATED_ANNOTATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const found = await client.getAnnotation(ANNOTATION_PARAMS);
    expect(found[0]?.Id).toBe(ANNOTATION_ID);
    expect(calls[0]?.url.pathname).toBe(ANNOTATION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteAnnotation targets the annotation path and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteAnnotation(ANNOTATION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ANNOTATION_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ANNOTATION_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAnnotations(COMPONENT, RANGE)).resolves.toEqual(ANNOTATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAnnotation(ANNOTATION_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getAnnotation(ANNOTATION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAnnotations(COMPONENT, RANGE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl(ANNOTATIONS_TEMPLATE, { resourceGroupName: "../other", resourceName: RESOURCE_NAME })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl(ANNOTATIONS_TEMPLATE, { resourceGroupName: RESOURCE_GROUP, resourceName: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl(ANNOTATIONS_TEMPLATE, { resourceGroupName: "", resourceName: RESOURCE_NAME })
    ).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() =>
      ftpClient.buildUrl(ANNOTATIONS_TEMPLATE, { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME })
    ).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ANNOTATION_LIST));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listAnnotations(COMPONENT, RANGE);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("annotations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ANNOTATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "annotations_list");
    if (!tool) {
      throw new Error("annotations_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      start: START,
      end: END,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ANNOTATION_LIST));
  });

  test("annotations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("annotations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("annotations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      annotationId: ANNOTATION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("annotations_create and annotations_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CREATED_ANNOTATIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const created = await server.callTool("annotations_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      annotation: ANNOTATION,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "[]")[0].Id).toBe(ANNOTATION_ID);
    const deleted = await server.callTool("annotations_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      annotationId: ANNOTATION_ID,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
