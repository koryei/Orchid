import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const ASG: ApplicationSecurityGroup = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg",
  location: "westus",
  name: "test-asg",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
  type: "Microsoft.Network/applicationSecurityGroups",
};

const ASG_LIST: ApplicationSecurityGroupListResult = {
  value: [ASG],
  nextLink: "https://management.azure.com/next",
};

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const ITEM_PATH = `${LIST_PATH}/{applicationSecurityGroupName}`;
const ITEM_URL =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${LIST_ALL_PATH}`,
      `GET ${LIST_PATH}`,
      `DELETE ${ITEM_PATH}`,
      `GET ${ITEM_PATH}`,
      `PATCH ${ITEM_PATH}`,
      `PUT ${ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationSecurityGroupsListAll hits the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsListAll({ subscriptionId: "sub" });
    expect(result).toEqual(ASG_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/applicationSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationSecurityGroupsList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = createClient({ fetch });
    const result = await client.applicationSecurityGroupsList({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      apiVersion: "2019-07-01",
    });
    expect(result).toEqual(ASG_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/applicationSecurityGroups"
    );
  });

  test("applicationSecurityGroupsGet sends the bearer token on the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationSecurityGroupsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_URL);
  });

  test("applicationSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { location: "westus" },
    });
    expect(result.name).toBe("test-asg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("applicationSecurityGroupsUpdateTags issues PATCH with the tags object", async () => {
    const tagged: ApplicationSecurityGroup = { ...ASG, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsUpdateTags({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("applicationSecurityGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASG)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.applicationSecurityGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        applicationSecurityGroupName: "test-asg",
      })
    ).resolves.toEqual(ASG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .applicationSecurityGroupsListAll({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and unsafe paths", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(LIST_ALL_PATH)).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("//evil.test/providers/Microsoft.Network")).toThrow(
      "Unsafe path rejected (SSRF blocked)"
    );
    expect(() => httpsClient.buildUrl("/subscriptions/sub\\..\\..\\secrets")).toThrow(
      "Unsafe path rejected (SSRF blocked)"
    );
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.applicationSecurityGroupsList({ subscriptionId: "", resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const crlfClient = new OrchidClient({
      headers: { "X-Test": "a\r\nInjected: 1" },
      maxRetries: 0,
      fetch: mockFetch(() => json(ASG_LIST)).fetch,
    });
    await expect(crlfClient.applicationSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.applicationSecurityGroupsListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(`GET ${LIST_ALL_PATH}`);
    expect(keys).toContain(`GET ${LIST_PATH}`);
    expect(keys).toContain(`PUT ${ITEM_PATH}`);
    expect(keys).toContain(`DELETE ${ITEM_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("application_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ASG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_list_all");
    if (!tool) {
      throw new Error("application_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASG_LIST));
  });

  test("application_security_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text ?? "").toContain("Invalid input");
    const failure = await server.callTool("application_security_groups_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(failure.isError).toBe(true);
    expect((failure.content[0]?.text ?? "").startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { location: "westus", properties: { provisioningState: "Succeeded" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ASG));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("application_security_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_delete");
    if (!tool) {
      throw new Error("application_security_groups_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
