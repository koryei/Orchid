import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  CloudSearchClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ParamValue,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

const createDomainXml =
  "<CreateDomainResponse><CreateDomainResult><DomainStatus>" +
  "<DomainName>movies</DomainName><DomainId>123456789012/movies</DomainId>" +
  "<RequiresIndexDocuments>false</RequiresIndexDocuments></DomainStatus>" +
  "</CreateDomainResult></CreateDomainResponse>";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation (26 actions x GET/POST)", () => {
    expect(SDK_ENDPOINTS).toHaveLength(52);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(26);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "POST")).toHaveLength(26);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/#Action=BuildSuggesters",
      operationId: "GET_BuildSuggesters",
    });
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/#Action="))).toBe(true);
    expect(
      SDK_ENDPOINTS.every((e) => e.operationId === `${e.method}_${e.path.slice("/#Action=".length)}`)
    ).toBe(true);
  });
});

describe("CloudSearchClient", () => {
  test("GET sends Action and Version plus query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml(createDomainXml));
    const client = new CloudSearchClient({ fetch });
    const result = await client.get("CreateDomain", { DomainName: "movies" });
    expect(result.status).toBe(200);
    expect(result.contentType).toBe("text/xml");
    expect(result.body).toContain("movies");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudsearch.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("Action")).toBe("CreateDomain");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(url.searchParams.get("DomainName")).toBe("movies");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("text/xml");
    expect(calls[0]?.body).toBeNull();
  });

  test("POST serializes parameters into an XML request body", async () => {
    const { fetch, calls } = mockFetch(() => xml(createDomainXml));
    const client = createClient({ fetch, region: "eu-west-1" });
    await client.post("CreateDomain", { DomainName: "movies" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudsearch.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("DomainName")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/xml");
    expect(calls[0]?.body).toBe(
      "<CreateDomainRequest><DomainName>movies</DomainName></CreateDomainRequest>"
    );
  });

  test("serializes list parameters and structured options", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeDomainsResponse/>"));
    const client = new CloudSearchClient({ fetch });
    await client.get("DescribeDomains", { DomainNames: ["movies", "books"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("DomainNames")).toEqual(["movies", "books"]);

    await client.get("DefineIndexField", {
      DomainName: "movies",
      IndexField: { IndexFieldName: "title", IndexFieldType: "text" },
    });
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("IndexField")).toBe(
      JSON.stringify({ IndexFieldName: "title", IndexFieldType: "text" })
    );
  });

  test("validates required parameters and domain names before sending", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new CloudSearchClient({ fetch });
    const empty: Record<string, ParamValue> = {};
    await expect(client.invoke("IndexDocuments", empty)).rejects.toThrow(
      "IndexDocuments requires parameter DomainName"
    );
    await expect(client.get("DeleteDomain", { DomainName: "A" })).rejects.toThrow(
      "Invalid DomainName"
    );
    expect(calls).toHaveLength(0);
  });

  test("buildUrl keeps requests same-origin and rejects unsupported protocols", () => {
    const client = new CloudSearchClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("ListDomainNames");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("Action")).toBe("ListDomainNames");
    const insecure = new CloudSearchClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("ListDomainNames")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml("<ok/>"));
    const client = new CloudSearchClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.get("ListDomainNames")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("slow down", 429) : xml("<ok/>")
    );
    const client = new CloudSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get("ListDomainNames");
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Error>down</Error>", 503));
    const client = new CloudSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("ListDomainNames").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toContain("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx error responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Error>invalid</Error>", 483));
    const client = new CloudSearchClient({ fetch, maxRetries: 3 });
    const error = await client
      .get("DeleteDomain", { DomainName: "movies" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(483);
    }
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudSearchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.get("ListDomainNames", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(52);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toContain("GET /#Action=DefineSuggester");
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toContain(
      "POST /#Action=UpdateServiceAccessPolicies"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml(createDomainXml));
    const tools = createMcpTools(new CloudSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_create_domain");
    if (!tool) {
      throw new Error("post_create_domain tool missing");
    }
    const result = await tool.handler({ DomainName: "movies" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").body).toContain("movies");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => xml("<Error>denied</Error>", 480));
    const server = createMcpServer(new CloudSearchClient({ fetch }));
    const invalid = await server.callTool("get_index_documents", {});
    expect(invalid.isError).toBe(true);
    const badName = await server.callTool("get_index_documents", { DomainName: "Bad Name" });
    expect(badName.isError).toBe(true);
    const failure = await server.callTool("get_index_documents", { DomainName: "movies" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new CloudSearchClient({ fetch: mockFetch(() => xml("<ok/>")).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(52);
  });
});
