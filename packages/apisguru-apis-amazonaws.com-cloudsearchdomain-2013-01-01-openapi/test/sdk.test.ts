import { describe, expect, test } from "bun:test";
import {
  CloudSearchApiError,
  CloudSearchDomainClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  splitEndpointPath,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://search-movies-abc123.us-east-1.cloudsearch.amazonaws.com";

describe("CloudSearchDomainClient", () => {
  test("defaults to the regional endpoint and honours baseUrl and region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe("https://cloudsearchdomain.us-east-1.amazonaws.com");
    expect(createClient().buildUrl("/2013-01-01/search")).toBe(
      "https://cloudsearchdomain.us-east-1.amazonaws.com/2013-01-01/search"
    );
    expect(
      new CloudSearchDomainClient({ region: "eu-west-1" }).buildUrl("/2013-01-01/search")
    ).toBe("https://cloudsearchdomain.eu-west-1.amazonaws.com/2013-01-01/search");
    expect(new CloudSearchDomainClient({ baseUrl: `${BASE}/` }).buildUrl("/x")).toBe(`${BASE}/x`);
  });

  test("search sends a GET with the documented query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        status: { timems: 3, rid: "rid-1" },
        hits: { found: 2, start: 0, hit: [{ id: "doc-1", fields: { title: ["Alien"] } }] },
        facets: { genre: { buckets: [{ value: "sci-fi", count: 2 }] } },
      })
    );
    const client = new CloudSearchDomainClient({
      baseUrl: BASE,
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 sig" },
    });

    const res = await client.search({
      q: "alien",
      qParser: "lucene",
      size: 5,
      start: 10,
      sort: "year desc",
      partial: true,
      fq: "genre:'sci-fi'",
    });

    expect(res.hits?.found).toBe(2);
    expect(res.hits?.hit?.[0]?.id).toBe("doc-1");
    expect(res.facets?.genre?.buckets?.[0]?.value).toBe("sci-fi");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/2013-01-01/search`);
    expect(url.searchParams.get("q")).toBe("alien");
    expect(url.searchParams.get("format")).toBe("sdk");
    expect(url.searchParams.get("pretty")).toBe("true");
    expect(url.searchParams.get("q.parser")).toBe("lucene");
    expect(url.searchParams.get("size")).toBe("5");
    expect(url.searchParams.get("start")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("year desc");
    expect(url.searchParams.get("partial")).toBe("true");
    expect(url.searchParams.get("fq")).toBe("genre:'sci-fi'");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(call.body).toBeUndefined();
  });

  test("suggest passes q, suggester and size", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        status: { timems: 1, rid: "rid-2" },
        suggest: {
          query: "ali",
          found: 1,
          suggestions: [{ suggestion: "alien", score: 3, id: "doc-1" }],
        },
      })
    );
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch });

    const res = await client.suggest({ q: "ali", suggester: "title_suggester", size: 3 });

    expect(res.suggest?.suggestions?.[0]?.suggestion).toBe("alien");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/2013-01-01/suggest");
    expect(url.searchParams.get("q")).toBe("ali");
    expect(url.searchParams.get("suggester")).toBe("title_suggester");
    expect(url.searchParams.get("size")).toBe("3");
    expect(url.searchParams.get("format")).toBe("sdk");
    expect(url.searchParams.get("pretty")).toBe("true");
  });

  test("uploadDocuments POSTs the batch with the document Content-Type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "success", adds: 2, deletes: 1, warnings: [{ message: "partial batch" }] })
    );
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch });

    const res = await client.uploadDocuments({
      documents: '[{"id":"1","fields":{"title":"Alien"}}]',
      contentType: "application/json",
    });

    expect(res.adds).toBe(2);
    expect(res.deletes).toBe(1);
    expect(res.warnings?.[0]?.message).toBe("partial batch");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(call.url).pathname).toBe("/2013-01-01/documents/batch");
    expect(new URL(call.url).searchParams.get("format")).toBe("sdk");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.documents).toBe('[{"id":"1","fields":{"title":"Alien"}}]');
  });

  test("splitEndpointPath separates the path template from its parameter names", () => {
    expect(splitEndpointPath("/2013-01-01/search")).toEqual({
      pathname: "/2013-01-01/search",
      params: [],
    });
    expect(splitEndpointPath("/2013-01-01/search#format=sdk&pretty=true&q")).toEqual({
      pathname: "/2013-01-01/search",
      params: ["format", "pretty", "q"],
    });
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = new CloudSearchDomainClient({ baseUrl: BASE });
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ status: { timems: 2 }, hits: { found: 0 } });
    });
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch, maxRetries: 2 });

    const res = await client.search({ q: "alien" });

    expect(res.hits?.found).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("throws CloudSearchApiError with the parsed body on a 480 SearchException", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Invalid query syntax" }, 480)
    );
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch });

    let caught: unknown;
    try {
      await client.search({ q: "broken(" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudSearchApiError);
    const apiError = caught as CloudSearchApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("Invalid query syntax");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch, maxRetries: 1 });

    await expect(client.suggest({ q: "ali", suggester: "title" })).rejects.toBeInstanceOf(
      CloudSearchApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the request exceeds the timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudSearchDomainClient({
      baseUrl: BASE,
      fetch,
      timeoutMs: 1,
      maxRetries: 0,
    });

    await expect(client.search({ q: "alien" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudSearchDomainClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.uploadDocuments({ documents: "[{}]", contentType: "application/json" })
    ).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the three OpenAPI operations exactly once each", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(3);
    expect(keys).toEqual(
      new Set([
        "GET /2013-01-01/search#format=sdk&pretty=true&q",
        "GET /2013-01-01/suggest#format=sdk&pretty=true&q&suggester",
        "POST /2013-01-01/documents/batch#format=sdk&Content-Type",
      ])
    );
  });

  test("every endpoint path resolves onto the domain origin", () => {
    const client = new CloudSearchDomainClient({ baseUrl: BASE });
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path, { q: "x" }));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path.split("#")[0] ?? "");
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas accept valid payloads and reject invalid ones", () => {
    expect(findTool("Search")?.inputSchema.safeParse({ q: "alien" }).success).toBe(true);
    expect(findTool("Search")?.inputSchema.safeParse({ q: "" }).success).toBe(false);
    expect(
      findTool("Search")?.inputSchema.safeParse({ q: "alien", qParser: "regex" }).success
    ).toBe(false);
    expect(
      findTool("Suggest")?.inputSchema.safeParse({ q: "ali", suggester: "bad-name" }).success
    ).toBe(false);
    expect(
      findTool("Suggest")?.inputSchema.safeParse({ q: "ali", suggester: "title_suggester" }).success
    ).toBe(true);
    expect(
      findTool("UploadDocuments")?.inputSchema.safeParse({ documents: "[{}]" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: { timems: 1 }, suggest: { query: "ali", found: 0, suggestions: [] } })
    );
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch });

    const res = await callTool(
      "Suggest",
      { q: "ali", suggester: "title_suggester" },
      client
    );

    expect((res as { suggest?: { query?: string } }).suggest?.query).toBe("ali");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/2013-01-01/suggest");
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudSearchDomainClient({ baseUrl: BASE, fetch });

    await expect(callTool("UploadDocuments", { documents: "[{}]" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
