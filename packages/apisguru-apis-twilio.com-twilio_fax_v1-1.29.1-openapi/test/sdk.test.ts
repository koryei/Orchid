import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const FAX_SID = `FX${"a".repeat(32)}`;
const MEDIA_SID = `ME${"b".repeat(32)}`;

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /v1/Faxes",
      "GET /v1/Faxes/{FaxSid}/Media",
      "DELETE /v1/Faxes/{FaxSid}/Media/{Sid}",
      "GET /v1/Faxes/{FaxSid}/Media/{Sid}",
      "DELETE /v1/Faxes/{Sid}",
      "GET /v1/Faxes/{Sid}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listFaxes forwards filters as query parameters", async () => {
    const body = { faxes: [{ sid: FAX_SID, status: "delivered" }], meta: { page: 0, page_size: 20 } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch });
    const result = await client.listFaxes({
      from: "+15551230000",
      to: "+15559990000",
      dateCreatedAfter: "2024-01-01T00:00:00Z",
      dateCreatedOnOrBefore: "2024-02-01T00:00:00Z",
      pageSize: 20,
    });
    expect(result.faxes?.[0]?.status).toBe("delivered");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://fax.twilio.com");
    expect(url.pathname).toBe("/v1/Faxes");
    expect(url.searchParams.get("From")).toBe("+15551230000");
    expect(url.searchParams.get("To")).toBe("+15559990000");
    expect(url.searchParams.get("DateCreatedAfter")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("DateCreatedOnOrBefore")).toBe("2024-02-01T00:00:00Z");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends HTTP Basic credentials from account SID and auth token", async () => {
    const { fetch, calls } = mockFetch(() => json({ media: [], meta: {} }));
    const client = createClient({ fetch, accountSid: "AC123", authToken: "secret" });
    await client.listFaxMedia({ faxSid: FAX_SID, pageSize: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/Faxes/${FAX_SID}/Media`);
    expect(url.searchParams.get("PageSize")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("fetchFax encodes the path parameter and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: FAX_SID, status: "queued", num_pages: 3 }));
    const client = new OrchidClient({ fetch });
    const fax = await client.fetchFax(FAX_SID);
    expect(fax.num_pages).toBe(3);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Faxes/${FAX_SID}`);
  });

  test("fetchFaxMedia and deleteFaxMedia target the nested media path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ sid: MEDIA_SID, content_type: "application/pdf" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const media = await client.fetchFaxMedia(FAX_SID, MEDIA_SID);
    expect(media.content_type).toBe("application/pdf");
    const deleted = await client.deleteFaxMedia(FAX_SID, MEDIA_SID);
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/Faxes/${FAX_SID}/Media/${MEDIA_SID}`);
  });

  test("deleteFax resolves on a 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteFax(FAX_SID)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/Faxes/${FAX_SID}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sid: FAX_SID })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchFax(FAX_SID)).resolves.toEqual({ sid: FAX_SID });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFaxes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchFax(FAX_SID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFaxes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listFaxes({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Faxes")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch }).fetchFax("")).rejects.toThrow("Missing path parameter Sid");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.listFaxes()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_fax handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: FAX_SID, status: "received" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_fax");
    if (!tool) {
      throw new Error("fetch_fax tool missing");
    }
    const result = await tool.handler({ sid: FAX_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ sid: FAX_SID, status: "received" });
    expect(calls).toHaveLength(1);
  });

  test("list_faxes handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_faxes", { pageSize: 5000 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_faxes", { from: "+15551230000" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tools report success text and reject malformed SIDs", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_fax", { sid: FAX_SID });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe(`Deleted fax ${FAX_SID}`);
    expect(calls[0]?.method).toBe("DELETE");
    const invalid = await server.callTool("delete_fax_media", { faxSid: FAX_SID, sid: "not-a-sid" });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
