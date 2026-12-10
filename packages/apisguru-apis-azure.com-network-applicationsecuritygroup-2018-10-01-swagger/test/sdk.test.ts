import { describe, expect, test } from "bun:test";
import {
  ApplicationSecurityGroupsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationSecurityGroup,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const ASG_NAME = "test-asg";
const ITEM_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups/${ASG_NAME}`;

const ASG: ApplicationSecurityGroup = {
  id: ITEM_PATH,
  location: "westus",
  name: ASG_NAME,
  type: "Microsoft.Network/applicationSecurityGroups",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApplicationSecurityGroupsClient", () => {
  test("listAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [ASG], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationSecurityGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/applicationSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list scopes the request to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("get returns the parsed application security group", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const client = new ApplicationSecurityGroupsClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, ASG_NAME);
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdate sends a JSON body on PUT and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, ASG_NAME, ASG);
    expect(result).toEqual(ASG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASG);
  });

  test("delete reports 202 as accepted and 204 as completed", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response("", {
            status: 202,
            headers: {
              "Azure-AsyncOperation": `https://management.azure.com${ITEM_PATH}?api-version=2018-10-01`,
              "Retry-After": "10",
            },
          })
        : new Response(null, { status: 204 })
    );
    const client = new ApplicationSecurityGroupsClient({ fetch });
    const accepted = await client.delete(SUBSCRIPTION, RESOURCE_GROUP, ASG_NAME);
    expect(accepted.accepted).toBe(true);
    expect(accepted.status).toBe(202);
    expect(accepted.retryAfter).toBe("10");
    expect(accepted.azureAsyncOperation?.includes(ASG_NAME)).toBe(true);

    const completed = await client.delete(SUBSCRIPTION, RESOURCE_GROUP, ASG_NAME);
    expect(completed.accepted).toBe(false);
    expect(completed.status).toBe(204);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [ASG] })
    );
    const client = new ApplicationSecurityGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll(SUBSCRIPTION)).resolves.toEqual({ value: [ASG] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ApplicationSecurityGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, ASG_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new ApplicationSecurityGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", ASG_NAME)).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ApplicationSecurityGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ApplicationSecurityGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [ASG] }));
    const tools = createMcpTools(new ApplicationSecurityGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [ASG] });
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      applicationSecurityGroupName: ASG_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationSecurityGroupName: ASG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch }));
    const result = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationSecurityGroupName: ASG_NAME,
      body: ASG,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASG);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("delete tool returns the long-running operation envelope", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ApplicationSecurityGroupsClient({ fetch }));
    const result = await server.callTool("application_security_groups_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      applicationSecurityGroupName: ASG_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ accepted: false, status: 204 });
  });
});
