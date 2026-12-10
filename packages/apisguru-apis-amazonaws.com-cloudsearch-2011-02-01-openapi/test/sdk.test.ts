import { describe, expect, test } from "bun:test";
import {
  ACTIONS,
  CloudSearchApiError,
  CloudSearchClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  encodeParams,
  resolveSameOrigin,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responses: Array<{ status?: number; body?: string; headers?: Record<string, string> }>
): { fetch: typeof globalThis.fetch; calls: Captured[] } {
  const calls: Captured[] = [];
  let index = 0;
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const text = request.body === null ? undefined : await request.text();
    calls.push({ url: request.url, method: request.method, headers: request.headers, body: text });
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return new Response(next?.body ?? "<ok/>", {
      status: next?.status ?? 200,
      headers: next?.headers,
    });
  }) as typeof globalThis.fetch;
  return { fetch: impl, calls };
}

describe("SDK client", () => {
  test("default base URL targets the CloudSearch configuration endpoint", () => {
    expect(DEFAULT_BASE_URL).toBe("https://cloudsearch.us-east-1.amazonaws.com");
    const client = new CloudSearchClient();
    expect(client.buildUrl("/")).toBe("https://cloudsearch.us-east-1.amazonaws.com/");
  });

  test("createDomain sends a GET AWS Query request with Action and Version", async () => {
    const mock = mockFetch([{ body: "<CreateDomainResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });
    const xml = await client.createDomain({ DomainName: "movies" });

    expect(xml).toBe("<CreateDomainResponse/>");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toContain("Action=CreateDomain");
    expect(call?.url).toContain("Version=2011-02-01");
    expect(call?.url).toContain("DomainName=movies");
    expect(call?.headers.get("accept")).toBe("text/xml");
  });

  test("POST dispatch sends a form-encoded body instead of query parameters", async () => {
    const mock = mockFetch([{ body: "<DeleteDomainResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });
    await client.dispatch("POST", "DeleteDomain", { DomainName: "movies" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(call?.body).toContain("Action=DeleteDomain");
    expect(call?.body).toContain("Version=2011-02-01");
    expect(call?.body).toContain("DomainName=movies");
  });

  test("describeDomains repeats array parameters and omits empty values", async () => {
    const mock = mockFetch([{ body: "<DescribeDomainsResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });
    await client.describeDomains({ DomainNames: ["movies", "books"] });
    await client.describeDomains({});

    const first = new URL(mock.calls[0]?.url ?? "https://x.dev/");
    expect(first.searchParams.getAll("DomainNames")).toEqual(["movies", "books"]);
    const second = new URL(mock.calls[1]?.url ?? "https://x.dev/");
    expect(second.searchParams.getAll("DomainNames")).toEqual([]);
    expect(second.searchParams.get("Action")).toBe("DescribeDomains");
  });

  test("retries a 503 response and then succeeds", async () => {
    const mock = mockFetch([
      { status: 503, body: "busy" },
      { body: "<DescribeDomainsResponse/>" },
    ]);
    const client = new CloudSearchClient({ fetch: mock.fetch, maxRetries: 1 });
    const result = await client.describeDomains();

    expect(result).toBe("<DescribeDomainsResponse/>");
    expect(mock.calls).toHaveLength(2);
  });

  test("throws CloudSearchApiError for a non-retryable failure", async () => {
    const mock = mockFetch([{ status: 400, body: "<ErrorResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });

    const failure = client.updateDefaultSearchField({
      DomainName: "movies",
      DefaultSearchField: "title",
    });
    await expect(failure).rejects.toBeInstanceOf(CloudSearchApiError);
    await expect(failure).rejects.toMatchObject({ status: 400, body: "<ErrorResponse/>" });
  });

  test("resolveSameOrigin rejects foreign origins and backslash smuggling", () => {
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "//evil.example/path")).toThrow();
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "/a\\b")).toThrow();
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "/")).toBe(`${DEFAULT_BASE_URL}/`);
  });

  test("encodeParams flattens nested objects and keeps booleans readable", () => {
    const encoded = encodeParams({
      Action: "DefineIndexField",
      IndexField: { IndexFieldName: "title", IndexFieldType: "text" },
      MultiAZ: false,
    });
    expect(encoded).toContain("IndexField.IndexFieldName=title");
    expect(encoded).toContain("IndexField.IndexFieldType=text");
    expect(encoded).toContain("MultiAZ=false");
    expect(encoded).toContain("Action=DefineIndexField");
  });
});

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every action over GET and POST", () => {
    expect(ACTIONS).toHaveLength(22);
    expect(SDK_ENDPOINTS).toHaveLength(44);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const action of ACTIONS) {
      expect(keys.has(`GET /#Action=${action}`)).toBe(true);
      expect(keys.has(`POST /#Action=${action}`)).toBe(true);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(44);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(listTools()).toHaveLength(44);
  });
});

describe("MCP server", () => {
  test("GET_DescribeDomains handler validates input and calls the SDK", async () => {
    const mock = mockFetch([{ body: "<DescribeDomainsResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });
    const tool = findTool("GET_DescribeDomains");
    expect(tool).toBeDefined();

    const result = await callTool("GET_DescribeDomains", { DomainNames: ["movies"] }, client);

    expect(result).toBe("<DescribeDomainsResponse/>");
    const url = new URL(mock.calls[0]?.url ?? "https://x.dev/");
    expect(url.searchParams.get("Action")).toBe("DescribeDomains");
    expect(url.searchParams.getAll("DomainNames")).toEqual(["movies"]);
  });

  test("POST_UpdateAvailabilityOptions sends a boolean query parameter", async () => {
    const mock = mockFetch([{ body: "<UpdateAvailabilityOptionsResponse/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });

    await callTool(
      "POST_UpdateAvailabilityOptions",
      { DomainName: "movies", MultiAZ: true },
      client
    );

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toContain("MultiAZ=true");
    expect(call?.body).toContain("DomainName=movies");
  });

  test("handler rejects invalid input against the strict Zod schema", async () => {
    const mock = mockFetch([{ body: "<ok/>" }]);
    const client = new CloudSearchClient({ fetch: mock.fetch });
    const tool = findTool("GET_DeleteIndexField");
    expect(tool).toBeDefined();

    await expect(tool?.handler({ DomainName: "movies" }, client)).rejects.toThrow();
    expect(mock.calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("GET_NotARealAction", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
