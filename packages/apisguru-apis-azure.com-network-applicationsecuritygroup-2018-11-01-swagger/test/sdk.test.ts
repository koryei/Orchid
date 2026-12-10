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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  properties: { provisioningState: "Succeeded", resourceGuid: "00000000-0000-0000-0000-000000000000" },
  type: "Microsoft.Network/applicationSecurityGroups",
};

const ASG_LIST: ApplicationSecurityGroupListResult = { value: [ASG] };

const GROUP_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationSecurityGroupsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsListAll({ subscriptionId: "subid" });
    expect(result).toEqual(ASG_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationSecurityGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationSecurityGroupsList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = createClient({ fetch });
    const result = await client.applicationSecurityGroupsList({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
    });
    expect(result).toEqual(ASG_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/applicationSecurityGroups"
    );
  });

  test("applicationSecurityGroupsGet sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationSecurityGroupsGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("applicationSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    let received: string | null | undefined;
    const { fetch, calls } = mockFetch((_url, init) => {
      received = typeof init?.body === "string" ? init.body : undefined;
      return json(ASG, 201);
    });
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsCreateOrUpdate(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        applicationSecurityGroupName: "test-asg",
      },
      { location: "westus" }
    );
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(received).toBe(JSON.stringify({ location: "westus" }));
  });

  test("applicationSecurityGroupsUpdateTags issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsUpdateTags(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        applicationSecurityGroupName: "test-asg",
      },
      { tags: { tag1: "value1" } }
    );
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("applicationSecurityGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationSecurityGroupsDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("long-running PUT polls Azure-AsyncOperation until completion", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1) {
        return new Response(null, {
          status: 202,
          headers: {
            "Azure-AsyncOperation":
              "https://management.azure.com/operations/op1?api-version=2018-11-01",
          },
        });
      }
      if (call === 2) {
        expect(url.pathname).toBe("/operations/op1");
        return json({ status: "InProgress" }, 202, {
          "Azure-AsyncOperation":
            "https://management.azure.com/operations/op1?api-version=2018-11-01",
        });
      }
      return json(ASG);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxPolls: 5 });
    const result = await client.applicationSecurityGroupsCreateOrUpdate(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        applicationSecurityGroupName: "test-asg",
      },
      { location: "westus" }
    );
    expect(result).toEqual(ASG);
    expect(calls).toHaveLength(3);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASG)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.applicationSecurityGroupsGet({
        subscriptionId: "subid",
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
      .applicationSecurityGroupsListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.applicationSecurityGroupsGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        applicationSecurityGroupName: "missing",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.applicationSecurityGroupsListAll({ subscriptionId: "subid" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, unsupported protocols and cross-origin links", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/applicationSecurityGroups")
    ).toThrow("Unsupported protocol");
    expect(() => client.applicationSecurityGroupsListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const safeClient = new OrchidClient();
    expect(() => safeClient.nextPage("https://evil.test/next")).toThrow("URL origin mismatch");
    const url = safeClient.buildUrl(
      "/subscriptions/x/providers/Microsoft.Network/applicationSecurityGroups",
      { $skiptoken: undefined, top: 5 }
    );
    expect(url.searchParams.get("top")).toBe("5");
    expect(url.searchParams.has("$skiptoken")).toBe(false);
  });

  test("nextPage follows a spec nextLink", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.nextPage(
      "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/applicationSecurityGroups?api-version=2018-11-01&$skiptoken=abc"
    );
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skiptoken")).toBe("abc");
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
      client.applicationSecurityGroupsListAll(
        { subscriptionId: "subid" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}"
    );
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
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASG_LIST));
  });

  test("application_security_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_get", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("application_security_groups_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the body and returns serialized data", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ASG));
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(6);
  });

  test("update_tags and delete handlers reach the right methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASG)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("application_security_groups_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { tags: { tag1: "value1" } },
    });
    expect(patched.isError).toBeUndefined();
    expect(patched.content[0]?.text).toBe(JSON.stringify(ASG));
    const deleted = await server.callTool("application_security_groups_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("list by resource group works and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ASG_LIST)).fetch }));
    const ok = await server.callTool("application_security_groups_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(ok.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
