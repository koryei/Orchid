/**
 * Stateful mock HTTP tests for the Cloud Directory SDK and MCP tools.
 */
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  API_PREFIX,
  CloudDirectoryApiError,
  CloudDirectoryClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  splitPathFragment,
} from "../src/index";

interface Captured {
  method: string;
  url: string;
  headers: Headers;
  body: string;
}

type Responder = (request: Captured, attempt: number) => Response | Promise<Response>;

function jsonResponse(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  requests: Captured[];
} {
  const requests: Captured[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      method: init?.method ?? "GET",
      url: input instanceof URL ? input.toString() : String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    };
    requests.push(captured);
    return responder(captured, requests.length);
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, requests };
}

const DIRECTORY_ARN = "arn:aws:clouddirectory:us-east-1:123456789012:directory/Ab1Cd";

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS lists every operation with a unique method and path", () => {
    expect(SDK_ENDPOINTS.length).toBe(66);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(66);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith(API_PREFIX)).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
  });

  test("MCP_TOOLS covers exactly the same (method, path) pairs as SDK_ENDPOINTS", () => {
    expect(MCP_TOOLS.length).toBe(66);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(66);
    for (const key of mcpKeys) {
      expect(sdkKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema).toBeInstanceOf(z.ZodType);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("data-partition fragments are stripped from the wire path", () => {
    expect(splitPathFragment("/object/facets#x-amz-data-partition")).toEqual({
      pathname: "/object/facets",
      fragment: "x-amz-data-partition",
    });
    expect(splitPathFragment("/tags")).toEqual({ pathname: "/tags", fragment: "" });
  });
});

describe("SDK transport", () => {
  test("createDirectory sends the directory ARN header and JSON body", async () => {
    const mock = mockFetch(() =>
      jsonResponse({
        DirectoryArn: DIRECTORY_ARN,
        Name: "example",
        ObjectIdentifier: "obj-1",
        AppliedSchemaArn: "arn:aws:clouddirectory:us-east-1:123456789012:schema/1.0",
      })
    );
    const client = new CloudDirectoryClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await client.createDirectory(
      { Name: "example" },
      { directoryArn: DIRECTORY_ARN }
    );
    expect(result.Name).toBe("example");
    const request = mock.requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.url).toBe(`https://example.test${API_PREFIX}/directory/create`);
    expect(request?.headers.get("x-amz-data-partition")).toBe(DIRECTORY_ARN);
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ Name: "example" });
  });

  test("read operations forward pagination params and the consistency header", async () => {
    const mock = mockFetch(() => jsonResponse({ Children: { child: "obj-2" }, NextToken: "t1" }));
    const client = createClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await client.listObjectChildren(
      { ObjectReference: { Selector: "/root" }, MaxResults: 5, NextToken: "t0" },
      { directoryArn: DIRECTORY_ARN, consistencyLevel: "SERIALIZABLE" }
    );
    expect(result.NextToken).toBe("t1");
    const url = new URL(mock.requests[0]?.url ?? "");
    expect(url.pathname).toBe(`${API_PREFIX}/object/children`);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t0");
    expect(mock.requests[0]?.headers.get("x-amz-consistency-level")).toBe("SERIALIZABLE");
    expect(mock.requests[0]?.method).toBe("POST");
  });

  test("retries retryable statuses and then succeeds", async () => {
    const mock = mockFetch((_request, attempt) =>
      attempt < 3
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" })
        : jsonResponse({ Tags: [] })
    );
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: mock.fetch,
      maxRetries: 3,
    });
    const result = await client.listTagsForResource({ ResourceArn: DIRECTORY_ARN });
    expect(result.Tags).toEqual([]);
    expect(mock.requests.length).toBe(3);
  });

  test("throws a typed error carrying status and body for non-retryable failures", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "no such directory" }, 404));
    const client = new CloudDirectoryClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const error = await client
      .getDirectory({}, { directoryArn: DIRECTORY_ARN })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CloudDirectoryApiError);
    const apiError = error as CloudDirectoryApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ message: "no such directory" });
  });

  test("empty responses resolve to undefined without throwing", async () => {
    const mock = mockFetch(() => new Response(null, { status: 200 }));
    const client = new CloudDirectoryClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await client.detachTypedLink(
      {
        TypedLinkSpecifier: {
          TypedLinkFacet: {
            SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0",
            TypedLinkName: "friend",
          },
          SourceObjectReference: { Selector: "/a" },
          TargetObjectReference: { Selector: "/b" },
          IdentityAttributeValues: [],
        },
      },
      { directoryArn: DIRECTORY_ARN }
    );
    expect(result).toBeUndefined();
  });

  test("an aborted signal rejects the in-flight request", async () => {
    const controller = new AbortController();
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const requestSignal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        const fail = (): void => reject(new Error("aborted"));
        if (requestSignal?.aborted === true) {
          fail();
          return;
        }
        requestSignal?.addEventListener("abort", fail);
        setTimeout(() => controller.abort(), 5);
      });
    }) as typeof globalThis.fetch;
    const client = new CloudDirectoryClient({
      baseUrl: "https://example.test",
      fetch: fetchImpl,
      maxRetries: 0,
      signal: controller.signal,
    });
    const error = await client.listDirectories({}, {}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });
});

describe("MCP tools", () => {
  test("callTool validates input and dispatches to the SDK", async () => {
    const mock = mockFetch(() =>
      jsonResponse({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" })
    );
    const client = new CloudDirectoryClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await callTool("CreateSchema", { Name: "dev-schema" }, client);
    expect(result).toEqual({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" });
    expect(mock.requests[0]?.url).toBe(`https://example.test${API_PREFIX}/schema/create`);
    expect(mock.requests[0]?.method).toBe("PUT");
  });

  test("directory-scoped tool moves the ARN into the header, not the body", async () => {
    const mock = mockFetch(() => jsonResponse({ Directory: { Name: "example" } }));
    const client = new CloudDirectoryClient({ baseUrl: "https://example.test", fetch: mock.fetch });
    const result = await callTool("GetDirectory", { directoryArn: DIRECTORY_ARN }, client);
    expect(result).toEqual({ Directory: { Name: "example" } });
    expect(mock.requests[0]?.headers.get("x-amz-data-partition")).toBe(DIRECTORY_ARN);
    expect(JSON.parse(mock.requests[0]?.body ?? "{}")).toEqual({});
  });

  test("tool rejects input that violates its strict schema", async () => {
    const tool = MCP_TOOLS.find((t) => t.name === "CreateSchema");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ Name: "invalid name with spaces" });
    expect(parsed?.success).toBe(false);
    const ok = tool?.inputSchema.safeParse({ Name: "valid-name" });
    expect(ok?.success).toBe(true);
  });

  test("callTool rejects unknown tool names", async () => {
    const error = await callTool("DoesNotExist", {}).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unknown MCP tool");
  });
});
