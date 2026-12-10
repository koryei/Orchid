import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const FIELD_ID = "3f1a0b0e-7a1e-4a4d-9c55-1f0d2f1b7c11";
const BOUNDARY_ID = "2c9e8f10-1b2a-4c3d-8e9f-0a1b2c3d4e5f";
const EXPORT_ID = "5d6e7f80-9a0b-4c1d-8e2f-3a4b5c6d7e8f";
const UPLOAD_ID = "8a9b0c1d-2e3f-4a5b-9c6d-7e8f9a0b1c2d";
const ACTIVITY_ID = "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d";
const ATTACHMENT_ID = "4c5d6e7f-8a90-4b1c-9d2e-3f4a5b6c7d8e";
const RESOURCE_OWNER_ID = "7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b";
const FARM_ORG_ID = "6d7e8f90-1a2b-4c3d-9e4f-5a6b7c8d9e0f";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /v4/boundaries");
    expect(keys).toContain("GET /v4/fields");
    expect(keys).toContain("GET /v4/fields/all");
    expect(keys).toContain("PUT /v4/uploads/{uploadId}");
    expect(keys).toHaveLength(26);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fetchFields sends paging headers and the field-name filter", async () => {
    const payload = { results: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1", apiKey: "partner-key" });
    const result = await client.fetchFields({ xLimit: 5, xNextToken: "next-1", fieldName: "Back" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://platform.climate.com");
    expect(url.pathname).toBe("/v4/fields");
    expect(url.searchParams.get("fieldName")).toBe("Back");
    expect(calls[0]?.headers.get("X-Limit")).toBe("5");
    expect(calls[0]?.headers.get("X-Next-Token")).toBe("next-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("partner-key");
  });

  test("fetchAllFields and fetchFieldById target their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    await client.fetchAllFields({ xLimit: 100 });
    await client.fetchFieldById(FIELD_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v4/fields/all");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v4/fields/${FIELD_ID}`);
    expect(calls[1]?.headers.get("Accept")).toBe("application/json");
  });

  test("postUpload serialises the JSON body and recipient header", async () => {
    const { fetch, calls } = mockFetch(() => json(UPLOAD_ID, 201));
    const client = new OrchidClient({ fetch });
    const id = await client.postUpload(
      {
        contentType: "application/vnd.climate.as-planted.zip",
        md5: "rL0Y20zC+Fzt72VPzMSk2A==",
        length: 1024,
        metadata: { fileName: "planting.zip" },
      },
      { recipientEmail: "grower@example.com" }
    );
    expect(id).toBe(UPLOAD_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Recipient-Email")).toBe("grower@example.com");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      contentType: "application/vnd.climate.as-planted.zip",
      md5: "rL0Y20zC+Fzt72VPzMSk2A==",
      length: 1024,
      metadata: { fileName: "planting.zip" },
    });
  });

  test("fetchExportContentsById returns binary metadata with range headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 206,
          headers: { "Content-Range": "bytes 0-3/4", "X-Next-Token": "tok" },
        })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.fetchExportContentsById(EXPORT_ID, {
      accept: "application/octet-stream,application/json",
      range: "bytes=0-3",
    });
    expect(response.status).toBe(206);
    expect(response.contentRange).toBe("bytes 0-3/4");
    expect(response.nextToken).toBe("tok");
    expect(response.body.byteLength).toBe(4);
    expect(calls[0]?.headers.get("Range")).toBe("bytes=0-3");
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream,application/json");
  });

  test("chunkedUpload sends the Content-Range header and raw body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.chunkedUpload(UPLOAD_ID, new Uint8Array([7, 8, 9]), {
      contentRange: "bytes 0-2/3",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v4/uploads/${UPLOAD_ID}`);
    expect(calls[0]?.headers.get("Content-Range")).toBe("bytes 0-2/3");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("fetchFarmOrganizationByTypeAndId interpolates both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: FARM_ORG_ID, name: "Back Forty", type: "farm" }));
    const client = new OrchidClient({ fetch });
    const org = await client.fetchFarmOrganizationByTypeAndId("farm", FARM_ORG_ID);
    expect(org.name).toBe("Back Forty");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v4/farmOrganizations/farm/${FARM_ORG_ID}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "Too Many Requests" }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchOperations()).resolves.toEqual({ results: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "busy" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getResourceOwner(RESOURCE_OWNER_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "busy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchBoundaryById(BOUNDARY_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchFields()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchScoutingObservations({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "https://platform.climate.com" });
    await expect(client.fetchFieldById("../admin")).rejects.toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v4/fields")).toThrow(
      "Unsupported protocol"
    );
  });

  test("validates the X-Limit header range", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ results: [] })).fetch });
    await expect(client.fetchFields({ xLimit: 0 })).rejects.toThrow("between 1 and 100");
    await expect(client.fetchFields({ xLimit: 101 })).rejects.toThrow("between 1 and 100");
  });

  test("rejects header values containing CRLF", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ results: [] })).fetch });
    await expect(client.fetchFields({ xNextToken: "bad\r\nInjected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("layer list endpoints forward filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch });
    await client.fetchHarvestActivities({
      occurredAfter: "2016-05-13T00:00:00Z",
      occurredBefore: "2016-06-13T00:00:00Z",
      updatedAfter: "2016-05-20T00:00:00Z",
      resourceOwnerId: RESOURCE_OWNER_ID,
      xLimit: 50,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/layers/asHarvested");
    expect(url.searchParams.get("occurredAfter")).toBe("2016-05-13T00:00:00Z");
    expect(url.searchParams.get("occurredBefore")).toBe("2016-06-13T00:00:00Z");
    expect(url.searchParams.get("updatedAfter")).toBe("2016-05-20T00:00:00Z");
    expect(url.searchParams.get("resourceOwnerId")).toBe(RESOURCE_OWNER_ID);
    expect(calls[0]?.headers.get("X-Limit")).toBe("50");
  });

  test("attachment contents download targets the nested path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([255, 216]), { status: 200 }));
    const client = new OrchidClient({ fetch });
    const response = await client.fetchScoutingObservationAttachmentContents(ATTACHMENT_ID, ACTIVITY_ID);
    expect(response.status).toBe(200);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/v4/layers/scoutingObservations/${ATTACHMENT_ID}/attachments/${ACTIVITY_ID}/contents`
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_fields handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_fields");
    if (!tool) {
      throw new Error("fetch_fields tool missing");
    }
    const result = await tool.handler({ xLimit: 10, fieldName: "Back" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"results\":[]}");
    expect(calls[0]?.headers.get("X-Limit")).toBe("10");
  });

  test("fetch_boundary_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_boundary_by_id", { boundaryId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_boundary_by_id", { boundaryId: BOUNDARY_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("chunked_upload decodes base64 and sends the byte payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "chunked_upload");
    if (!tool) {
      throw new Error("chunked_upload tool missing");
    }
    const result = await tool.handler({
      uploadId: UPLOAD_ID,
      contentRange: "bytes 0-2/3",
      data: Buffer.from([1, 2, 3]).toString("base64"),
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ uploadId: UPLOAD_ID, accepted: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Range")).toBe("bytes 0-2/3");
  });

  test("fetch_export_contents_by_id summarises the binary response", async () => {
    const { fetch } = mockFetch(
      () => new Response(new Uint8Array([9, 9, 9]), { status: 206, headers: { "Content-Range": "bytes 0-2/3" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("fetch_export_contents_by_id", { exportId: EXPORT_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 206,
      contentRange: "bytes 0-2/3",
      nextToken: null,
      byteLength: 3,
    });
  });

  test("post_upload forwards the upload request body", async () => {
    const { fetch, calls } = mockFetch(() => json(UPLOAD_ID, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("post_upload", {
      contentType: "application/vnd.climate.as-harvested.zip",
      md5: "rL0Y20zC+Fzt72VPzMSk2A==",
      length: 42,
    });
    expect(result.content[0]?.text).toBe(UPLOAD_ID);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      contentType: "application/vnd.climate.as-harvested.zip",
      md5: "rL0Y20zC+Fzt72VPzMSk2A==",
      length: 42,
    });
  });

  test("unknown tools return an error result", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
