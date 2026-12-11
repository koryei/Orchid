import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  buildRequestUrl,
  createClient,
  encodeSegment,
  normalizeBaseUrl,
  resolveNextLink,
  resolvePath,
} from "../src/client";
import { ForeignNextLinkError } from "../src/pagination";
import { collectPages, iteratePages, type Page } from "../src/nextlink.patch";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ISSUES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("ApiManagementClient", () => {
  test("defaults to the Azure Resource Manager base URL and preview api-version", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
    expect(DEFAULT_API_VERSION).toBe("2023-03-01-preview");
    const client = createClient();
    const url = new URL(client.buildUrl(SDK_ENDPOINTS[1].path, { ...scope, issueId: "issue-1" }));
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/issues/issue-1`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("listIssues GETs the collection path with filter, top and skip query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "issue-1", properties: { title: "Boom" } }], count: 1 })
    );
    const client = new ApiManagementClient({ fetch, headers: { Authorization: "Bearer test" } });

    const res = await client.listIssues({ ...scope, filter: "state eq 'open'", top: 10, skip: 5 });

    expect(res.count).toBe(1);
    expect(res.value).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`${SERVICE_PATH}/issues`);
    expect(url.searchParams.get("$filter")).toBe("state eq 'open'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(call.headers.get("Authorization")).toBe("Bearer test");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getIssue returns the parsed issue contract", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "/issues/issue-1", name: "issue-1", properties: { state: "open", apiId: "api-1" } })
    );
    const client = new ApiManagementClient({ fetch });

    const issue = await client.getIssue({ ...scope, issueId: "issue-1" });

    expect(issue.name).toBe("issue-1");
    expect(issue.properties?.state).toBe("open");
    expect(new URL((calls[0] as RecordedCall).url).pathname).toBe(`${SERVICE_PATH}/issues/issue-1`);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ name: "issue-1" });
    });
    const client = new ApiManagementClient({ fetch, maxRetries: 2 });

    const issue = await client.getIssue({ ...scope, issueId: "issue-1" });

    expect(issue.name).toBe("issue-1");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiManagementError with the Azure error body on 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ResourceNotFound", message: "Issue not found" } }, 404)
    );
    const client = new ApiManagementClient({ fetch });

    let caught: unknown;
    try {
      await client.getIssue({ ...scope, issueId: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiManagementError);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error?: { code?: string } }).error?.code).toBe("ResourceNotFound");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 1 });

    await expect(client.listIssues(scope)).rejects.toBeInstanceOf(ApiManagementError);
    expect(calls).toHaveLength(2);
  });

  test("rejects path parameters containing traversal or separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch });

    await expect(client.getIssue({ ...scope, issueId: "../../secrets" })).rejects.toThrow(
      /unsafe characters/
    );
    await expect(client.getIssue({ ...scope, issueId: "a/b" })).rejects.toThrow(/unsafe characters/);
    await expect(client.getIssue({ ...scope, issueId: "" })).rejects.toThrow(/must not be empty/);
    expect(calls).toHaveLength(0);
  });

  test("follows nextLink across pages and refuses foreign origins", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.includes("page=2")) {
        return json({ value: [{ name: "issue-2" }] });
      }
      return json({
        value: [{ name: "issue-1" }],
        nextLink: `https://management.azure.com${SERVICE_PATH}/issues?page=2`,
      });
    });
    const client = new ApiManagementClient({ fetch });

    const all = await client.listAllIssues(scope);

    expect(all.map((i) => i.name)).toEqual(["issue-1", "issue-2"]);
    expect(calls).toHaveLength(2);

    const hostile = mockFetch(() => json({ value: [], nextLink: "https://evil.example.com/steal" }));
    const hostileClient = new ApiManagementClient({ fetch: hostile.fetch });
    await expect(hostileClient.listAllIssues(scope)).rejects.toThrow(/foreign origin/);
  });
});

describe("url helpers", () => {
  test("encodeSegment validates and encodes", () => {
    expect(encodeSegment("issueId", "issue-1")).toBe("issue-1");
    expect(() => encodeSegment("issueId", "..")).toThrow(/unsafe/);
    expect(() => encodeSegment("issueId", "a b")).toThrow(/unsafe/);
    expect(() => encodeSegment("issueId", "")).toThrow(/empty/);
  });

  test("resolvePath substitutes every placeholder", () => {
    expect(resolvePath("/a/{b}/c/{d}", { b: "1", d: "2" })).toBe("/a/1/c/2");
    expect(() => resolvePath("/a/{b}", {})).toThrow(/Missing path parameter/);
  });

  test("appendQuery skips undefined values", () => {
    const url = new URL("https://example.com/x");
    appendQuery(url, { a: 1, b: undefined, c: "z" });
    expect(url.searchParams.get("a")).toBe("1");
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.get("c")).toBe("z");
  });

  test("buildRequestUrl keeps the configured path prefix and appends query params", () => {
    expect(buildRequestUrl("https://management.azure.com/prefix", "/a/{b}", { b: "1" }, { x: "y" })).toBe(
      "https://management.azure.com/prefix/a/1?x=y"
    );
    expect(() =>
      buildRequestUrl("https://management.azure.com", "/a/{b}", { b: "../escape" })
    ).toThrow(/unsafe/);
  });
});

describe("base url normalization", () => {
  test("strips query, fragment and trailing slashes", () => {
    expect(normalizeBaseUrl("https://management.azure.com/?x=1#frag")).toBe(
      "https://management.azure.com"
    );
    expect(normalizeBaseUrl("https://management.azure.com/prefix///")).toBe(
      "https://management.azure.com/prefix"
    );
  });

  test("rejects malformed and non-http(s) URLs", () => {
    expect(() => normalizeBaseUrl("not-a-url")).toThrow(/Invalid base URL/);
    expect(() => normalizeBaseUrl("file:///etc/passwd")).toThrow(/http or https/);
  });
});

describe("pagination", () => {
  test("resolveNextLink returns undefined for empty links", () => {
    expect(resolveNextLink("https://management.azure.com", undefined)).toBeUndefined();
    expect(resolveNextLink("https://management.azure.com", "")).toBeUndefined();
  });

  test("resolveNextLink resolves relative links on the same origin", () => {
    expect(resolveNextLink("https://management.azure.com", "/next?page=2")).toBe(
      "https://management.azure.com/next?page=2"
    );
  });

  test("resolveNextLink rejects a foreign origin with a typed error", () => {
    let caught: unknown;
    try {
      resolveNextLink("https://management.azure.com", "https://evil.example.com/x");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ForeignNextLinkError);
    expect((caught as ForeignNextLinkError).nextLink).toBe("https://evil.example.com/x");
  });

  test("iteratePages yields every item lazily and collectPages gathers them", async () => {
    const pages: Record<string, Page<string>> = {
      "https://management.azure.com/p1": { value: ["a", "b"], nextLink: "/p2" },
      "https://management.azure.com/p2": { value: ["c"] },
    };
    const fetched: string[] = [];
    const fetchPage = async (url: string): Promise<Page<string>> => {
      fetched.push(url);
      return pages[url] ?? {};
    };

    const seen: string[] = [];
    for await (const item of iteratePages(
      "https://management.azure.com",
      "https://management.azure.com/p1",
      fetchPage
    )) {
      seen.push(item);
    }
    expect(seen).toEqual(["a", "b", "c"]);
    expect(fetched).toEqual(["https://management.azure.com/p1", "https://management.azure.com/p2"]);

    fetched.length = 0;
    expect(
      await collectPages("https://management.azure.com", "https://management.azure.com/p1", fetchPage)
    ).toEqual(["a", "b", "c"]);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the two GET operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${ISSUES_TEMPLATE}`,
      `GET ${ISSUES_TEMPLATE}/{issueId}`,
    ]);
    expect(SDK_ENDPOINTS[0].operationId).toBe("Issue_ListByService");
    expect(SDK_ENDPOINTS[1].operationId).toBe("Issue_Get");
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
      expect(typeof tool.inputSchema.safeParse).toBe("function");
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

  test("input schemas reject invalid payloads", () => {
    const getIssue = findTool("issue_get");
    expect(getIssue).toBeDefined();
    expect(getIssue?.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(getIssue?.inputSchema.safeParse({ ...scope, issueId: "issue-1" }).success).toBe(true);
    const listTool = findTool("issue_list_by_service");
    expect(listTool?.inputSchema.safeParse({ ...scope, top: -1 }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse(scope).success).toBe(true);
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "issue-1", properties: { state: "open" } })
    );
    const client = new ApiManagementClient({ fetch });

    const res = await callTool("issue_get", { ...scope, issueId: "issue-1" }, client);

    expect((res as { name?: string }).name).toBe("issue-1");
    expect(new URL((calls[0] as RecordedCall).url).pathname).toBe(`${SERVICE_PATH}/issues/issue-1`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch });

    await expect(callTool("issue_get", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
