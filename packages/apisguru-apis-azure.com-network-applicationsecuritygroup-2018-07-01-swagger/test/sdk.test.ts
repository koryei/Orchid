import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationSecurityGroupsClient,
  PATH_ITEM,
  PATH_LIST_ALL,
  PATH_LIST_BY_GROUP,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const ASG = "test-asg";

const sampleGroup = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationSecurityGroups/${ASG}`,
  location: "westus",
  name: ASG,
  type: "Microsoft.Network/applicationSecurityGroups",
  properties: { provisioningState: "Succeeded", resourceGuid: "resource-guid" },
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${PATH_LIST_ALL}`,
        `GET ${PATH_LIST_BY_GROUP}`,
        `DELETE ${PATH_ITEM}`,
        `GET ${PATH_ITEM}`,
        `PUT ${PATH_ITEM}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("ApplicationSecurityGroups_"))).toBe(
      true
    );
  });

  test("expandPath fills and encodes template parameters", () => {
    expect(expandPath("/subscriptions/{subscriptionId}/x", { subscriptionId: "a b" })).toBe(
      "/subscriptions/a%20b/x"
    );
    expect(() => expandPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
  });
});

describe("ApplicationSecurityGroupsClient", () => {
  test("listAll GETs the subscription collection with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGroup] }));
    const client = new ApplicationSecurityGroupsClient({ fetch, accessToken: "secret-token" });
    const result = await client.listAll(SUB);

    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list scopes the collection to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2018-07-01" });
    const result = await client.list(SUB, RG);

    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationSecurityGroups`
    );
  });

  test("get returns a single application security group", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const client = new ApplicationSecurityGroupsClient({ fetch });
    const group = await client.get(SUB, RG, ASG);

    expect(group.name).toBe(ASG);
    expect(group.properties?.provisioningState).toBe("Succeeded");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationSecurityGroups/${ASG}`
    );
  });

  test("createOrUpdate PUTs a JSON body with If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup, 201));
    const client = new ApplicationSecurityGroupsClient({ fetch });
    const created = await client.createOrUpdate(
      SUB,
      RG,
      ASG,
      { location: "westus", properties: {} },
      { ifMatch: "etag-1" }
    );

    expect(created.name).toBe(ASG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("delete tolerates an empty 204 response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApplicationSecurityGroupsClient({ fetch });
    const result = await client.delete(SUB, RG, ASG);

    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApplicationSecurityGroupsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError without retrying a 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ApplicationSecurityGroupsClient({ fetch, maxRetries: 3 });
    const error = await client.get(SUB, RG, ASG).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "missing" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApplicationSecurityGroupsClient({ fetch, maxRetries: 0 });
    await expect(client.listAll(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApplicationSecurityGroupsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and cross-origin paths", () => {
    const client = new ApplicationSecurityGroupsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const sameOrigin = new ApplicationSecurityGroupsClient({ baseUrl: "https://example.test/api" });
    expect(sameOrigin.buildUrl("/subscriptions", { "api-version": "2018-07-01" }).toString()).toBe(
      "https://example.test/api/subscriptions?api-version=2018-07-01"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ApplicationSecurityGroupsClient({
      fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.listAll(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleGroup));
    const tools = createMcpTools(new ApplicationSecurityGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(ASG);
  });

  test("delete tool reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("application_security_groups_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("list_all tool validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-applicationsecuritygroup-2018-07-01-swagger"
    );
  });
});
