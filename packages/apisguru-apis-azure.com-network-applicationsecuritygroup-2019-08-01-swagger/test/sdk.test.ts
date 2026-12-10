import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASG,
  ASG_LIST,
  ASG_NAME,
  COLLECTION_PATH,
  COLLECTION_TEMPLATE,
  ITEM_PATH,
  ITEM_TEMPLATE,
  RESOURCE_GROUP,
  SUB_ID,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ITEM_PARAMS = { resourceGroupName: RESOURCE_GROUP, applicationSecurityGroupName: ASG_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listAllApplicationSecurityGroups hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllApplicationSecurityGroups();
    expect(result).toEqual(ASG_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listApplicationSecurityGroups scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listApplicationSecurityGroups(RESOURCE_GROUP);
    expect(result.value?.[0]?.name).toBe(ASG_NAME);
    expect(calls[0]?.url.pathname).toBe(COLLECTION_PATH);
  });

  test("getApplicationSecurityGroup interpolates resource group and group name", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getApplicationSecurityGroup(ITEM_PARAMS);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(ITEM_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateApplicationSecurityGroup sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateApplicationSecurityGroup(ITEM_PARAMS, {
      location: "westus",
      properties: {},
    });
    expect(created.name).toBe(ASG_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("updateApplicationSecurityGroupTags uses PATCH and delete tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASG)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateApplicationSecurityGroupTags(ITEM_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("westus");
    const deleted = await client.deleteApplicationSecurityGroup(ITEM_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ASG)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplicationSecurityGroup(ITEM_PARAMS)).resolves.toEqual(ASG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllApplicationSecurityGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getApplicationSecurityGroup(ITEM_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listAllApplicationSecurityGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/groups")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllApplicationSecurityGroups({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getApplicationSecurityGroup(ITEM_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("application_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ASG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_list_all");
    if (!tool) {
      throw new Error("application_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASG_LIST));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("application_security_groups_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_security_groups_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationSecurityGroupName: ASG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update_tags and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(ASG)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationSecurityGroupName: ASG_NAME,
    };
    const created = await server.callTool("application_security_groups_create_or_update", {
      ...base,
      parameters: { location: "westus", tags: { a: "b" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ASG_NAME);
    const updated = await server.callTool("application_security_groups_update_tags", {
      ...base,
      parameters: { tags: { tag1: "value1" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("application_security_groups_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("list tool dispatches to the resource group collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(ASG_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("application_security_groups_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(COLLECTION_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
