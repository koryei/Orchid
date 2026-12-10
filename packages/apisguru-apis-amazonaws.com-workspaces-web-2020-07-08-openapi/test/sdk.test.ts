import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkSpacesWebClient,
  createClient,
  type FetchLike,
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const portalArn = "arn:aws:workspaces-web:us-east-1:123456789012:portal/11111111-2222-3333-4444-555555555555";
const browserSettingsArn = "arn:aws:workspaces-web:us-east-1:123456789012:browserSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const trustStoreArn = "arn:aws:workspaces-web:us-east-1:123456789012:trustStore/99999999-8888-7777-6666-555555555555";
const userSettingsArn = "arn:aws:workspaces-web:us-east-1:123456789012:userSettings/12121212-3434-5656-7878-909090909090";
const thumbprint = "a".repeat(64);

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(58);
    expect(SDK_ENDPOINTS).toHaveLength(58);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("PUT /portals/{portalArn}/browserSettings#browserSettingsArn");
    expect(keys).toContain("GET /trustStores/{trustStoreArn}/certificate#thumbprint");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(keys).toContain("PATCH /userSettings/{userSettingsArn}");
  });
});

describe("WorkSpacesWebClient", () => {
  test("createPortal posts the JSON body to /portals", async () => {
    const payload = { portalArn, portalEndpoint: "example.workspaces-web.com" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WorkSpacesWebClient({ fetch });
    const result = await client.createPortal({ displayName: "support", tags: [{ Key: "env", Value: "test" }] });
    expect(result.portalArn).toBe(portalArn);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://workspaces-web.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/portals");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "support",
      tags: [{ Key: "env", Value: "test" }],
    });
  });

  test("listBrowserSettings sends pagination query parameters", async () => {
    const payload = { browserSettings: [{ browserSettingsArn }], nextToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listBrowserSettings({ maxResults: 10, nextToken: "token-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://workspaces-web.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("token-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("associateBrowserSettings puts the ARN in the query on the hashed path", async () => {
    const { fetch, calls } = mockFetch(() => json({ portalArn, browserSettingsArn }));
    const client = new WorkSpacesWebClient({ fetch });
    const result = await client.associateBrowserSettings({ portalArn, browserSettingsArn });
    expect(result.browserSettingsArn).toBe(browserSettingsArn);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/portals/${encodeURIComponent(portalArn)}/browserSettings`);
    expect(url.hash).toBe("#browserSettingsArn");
    expect(url.searchParams.get("browserSettingsArn")).toBe(browserSettingsArn);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("updateUserSettings patches path parameters and the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ userSettings: { userSettingsArn } }));
    const client = new WorkSpacesWebClient({ fetch });
    const result = await client.updateUserSettings({
      userSettingsArn,
      copyAllowed: "Enabled",
      disconnectTimeoutInMinutes: 30,
    });
    expect(result.userSettings?.userSettingsArn).toBe(userSettingsArn);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/userSettings/${encodeURIComponent(userSettingsArn)}`);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      copyAllowed: "Enabled",
      disconnectTimeoutInMinutes: 30,
    });
  });

  test("untagResource appends array query values on the #tagKeys path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkSpacesWebClient({ fetch });
    await client.untagResource({ resourceArn: portalArn, tagKeys: ["team", "env"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(portalArn)}`);
    expect(url.hash).toBe("#tagKeys");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("tagResource posts tags and listTagsForResource reads them back", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}) : json({ tags: [{ Key: "team", Value: "search" }] })
    );
    const client = new WorkSpacesWebClient({ fetch });
    await client.tagResource({ resourceArn: portalArn, tags: [{ Key: "team", Value: "search" }] });
    const result = await client.listTagsForResource({ resourceArn: portalArn });
    expect(result.tags).toEqual([{ Key: "team", Value: "search" }]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      tags: [{ Key: "team", Value: "search" }],
    });
    expect(calls[1]?.method).toBe("GET");
  });

  test("getTrustStoreCertificate forwards the thumbprint query parameter", async () => {
    const payload = { certificate: { thumbprint }, trustStoreArn };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WorkSpacesWebClient({ fetch });
    const result = await client.getTrustStoreCertificate({ trustStoreArn, thumbprint });
    expect(result.certificate?.thumbprint).toBe(thumbprint);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/trustStores/${encodeURIComponent(trustStoreArn)}/certificate`);
    expect(url.hash).toBe("#thumbprint");
    expect(url.searchParams.get("thumbprint")).toBe(thumbprint);
  });

  test("createNetworkSettings posts arrays and resolves the ARN", async () => {
    const networkSettingsArn = "arn:aws:workspaces-web:us-east-1:123456789012:networkSettings/00000000-1111-2222-3333-444444444444";
    const { fetch, calls } = mockFetch(() => json({ networkSettingsArn }));
    const client = new WorkSpacesWebClient({ fetch });
    const result = await client.createNetworkSettings({
      vpcId: "vpc-1234abcd",
      subnetIds: ["subnet-12345678", "subnet-87654321"],
      securityGroupIds: ["sg-12345678"],
    });
    expect(result.networkSettingsArn).toBe(networkSettingsArn);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      vpcId: "vpc-1234abcd",
      subnetIds: ["subnet-12345678", "subnet-87654321"],
      securityGroupIds: ["sg-12345678"],
    });
  });

  test("deletePortal resolves to undefined on an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new WorkSpacesWebClient({ fetch });
    await expect(client.deletePortal({ portalArn })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/portals/${encodeURIComponent(portalArn)}`);
  });

  test("merges constructor, per-call and dynamic auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
      getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=test",
    });
    await client.listTagsForResource(
      { resourceArn: portalArn },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new WorkSpacesWebClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/portals/{portalArn}", { portalArn }, { maxResults: 5 });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/portals/${encodeURIComponent(portalArn)}`);
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("rejects unsupported protocols, missing and unsafe path parameters", () => {
    const client = new WorkSpacesWebClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new WorkSpacesWebClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/portals/{portalArn}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildUrl("/portals/{portalArn}", { portalArn: "../../x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.buildUrl("/portals/{portalArn}", { portalArn: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ tags: [] }));
    const client = new WorkSpacesWebClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tags: [] })
    );
    const client = new WorkSpacesWebClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTagsForResource({ resourceArn: portalArn })).resolves.toEqual({ tags: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "down" }, 503)
    );
    const client = new WorkSpacesWebClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPortals().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ThrottlingException");
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 481)
    );
    const client = new WorkSpacesWebClient({ fetch, maxRetries: 3 });
    const error = await client.getTrustStore({ trustStoreArn }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
      expect(error.message).toContain("ResourceNotFoundException");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WorkSpacesWebClient({ fetch, maxRetries: 0 });
    await expect(client.listPortals()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WorkSpacesWebClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPortals({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_portal handler executes the SDK call", async () => {
    const payload = { portalArn };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new WorkSpacesWebClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_portal");
    if (!tool) {
      throw new Error("create_portal tool missing");
    }
    const result = await tool.handler({ displayName: "support" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("list_trust_store_certificates handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ certificateList: [] }));
    const tools = createMcpTools(new WorkSpacesWebClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_trust_store_certificates");
    if (!tool) {
      throw new Error("list_trust_store_certificates tool missing");
    }
    const result = await tool.handler({ trustStoreArn, maxResults: 5, nextToken: "abc" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("abc");
  });

  test("delete handlers report success text", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new WorkSpacesWebClient({ fetch }));
    const removed = await server.callTool("delete_portal", { portalArn });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("ok");
    const untagged = await server.callTool("untag_resource", {
      resourceArn: portalArn,
      tagKeys: ["team"],
    });
    expect(untagged.isError).toBeUndefined();
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "AccessDeniedException" }, 482));
    const server = createMcpServer(new WorkSpacesWebClient({ fetch }));
    const invalid = await server.callTool("get_portal", { portalArn: "abc" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("list_tags_for_resource", {
      resourceArn: portalArn,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("list_tags_for_resource", { resourceArn: portalArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("482:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new WorkSpacesWebClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(58);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi");
    expect(server.version).toBe("2020-07-08");
  });
});
