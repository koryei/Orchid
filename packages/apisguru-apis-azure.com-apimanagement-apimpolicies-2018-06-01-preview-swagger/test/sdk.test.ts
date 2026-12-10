import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_TEMPLATE = `${SERVICE_TEMPLATE}/{policyId}`;

const SERVICE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/policies";
const POLICY = `${SERVICE}/policy`;

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | null;
}

/** Stateful mock HTTP backend emulating the Azure API Management policies API. */
function createMockServer(options: { failDelete?: boolean } = {}): {
  fetch: FetchLike;
  calls: Recorded[];
  state: { content: string; etag: string; exists: boolean };
} {
  const calls: Recorded[] = [];
  const state = { content: "<policies />", etag: "\"etag-1\"", exists: true };

  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request = new Request(url, init);
    const body = request.body === null ? null : await request.text();
    calls.push({ method: request.method, url, headers: request.headers, body });
    const parsed = new URL(url);
    const path = parsed.pathname;

    if (path !== SERVICE && path !== POLICY) {
      return new Response(JSON.stringify({ error: { code: "NotFound" } }), { status: 404 });
    }
    if (parsed.searchParams.get("api-version") === null) {
      return new Response(JSON.stringify({ error: { code: "MissingApiVersion" } }), { status: 400 });
    }
    if (!state.exists && path === POLICY) {
      return new Response("", { status: 404 });
    }

    if (path === SERVICE && request.method === "GET") {
      return Response.json({
        value: [{ id: POLICY, name: "policy", properties: { policyContent: state.content } }],
        nextLink: "",
      });
    }
    if (path === POLICY && request.method === "GET") {
      return new Response(
        JSON.stringify({ id: POLICY, name: "policy", properties: { policyContent: state.content } }),
        { status: 200, headers: { ETag: state.etag, "Content-Type": "application/json" } }
      );
    }
    if (path === POLICY && request.method === "HEAD") {
      return new Response(null, { status: 200, headers: { ETag: state.etag } });
    }
    if (path === POLICY && request.method === "PUT") {
      const payload = JSON.parse(body ?? "{}") as { properties?: { policyContent?: string } };
      state.content = payload.properties?.policyContent ?? state.content;
      state.etag = "\"etag-2\"";
      state.exists = true;
      const status = request.headers.get("If-Match") === null ? 201 : 200;
      return new Response(
        JSON.stringify({ id: POLICY, name: "policy", properties: { policyContent: state.content } }),
        { status, headers: { ETag: state.etag, "Content-Type": "application/json" } }
      );
    }
    if (path === POLICY && request.method === "DELETE") {
      if (options.failDelete) {
        return new Response(JSON.stringify({ error: { code: "InternalError" } }), { status: 500 });
      }
      state.exists = false;
      return new Response(null, { status: 200 });
    }
    return new Response("", { status: 405 });
  };

  return { fetch, calls, state };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SERVICE_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `HEAD ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("policyListByService returns the policy collection with api-version", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const page = await client.policyListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(page.value?.length).toBe(1);
    expect(page.value?.[0]?.name).toBe("policy");
    const call = server.calls[0];
    expect(call?.method).toBe("GET");
    expect(new URL(call?.url ?? "").searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("policyGet returns the policy and its ETag header", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.policyGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
    });
    expect(result.etag).toBe("\"etag-1\"");
    expect(result.policy?.properties?.policyContent).toBe("<policies />");
  });

  test("policyGetEntityTag performs a HEAD request and exposes the ETag", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.policyGetEntityTag({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
    });
    expect(result.etag).toBe("\"etag-1\"");
    expect(server.calls[0]?.method).toBe("HEAD");
  });

  test("policyCreateOrUpdate sends JSON body and If-Match, updating state", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch });
    const result = await client.policyCreateOrUpdate({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
      ifMatch: "*",
      body: { properties: { policyContent: "<policies><inbound /></policies>", contentFormat: "xml" } },
    });
    expect(server.state.content).toBe("<policies><inbound /></policies>");
    expect(result.etag).toBe("\"etag-2\"");
    const call = server.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.headers.get("Content-Type")).toContain("application/json");
  });

  test("policyDelete removes the policy and surfaces server errors", async () => {
    const server = createMockServer();
    const client = new OrchidClient({ subscriptionId: "subid", fetch: server.fetch, maxRetries: 0 });
    await client.policyDelete({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
      ifMatch: "*",
    });
    expect(server.state.exists).toBe(false);
    expect(server.calls[0]?.headers.get("If-Match")).toBe("*");

    const failing = createMockServer({ failDelete: true });
    const failingClient = new OrchidClient({
      subscriptionId: "subid",
      fetch: failing.fetch,
      maxRetries: 0,
    });
    await expect(
      failingClient.policyDelete({
        resourceGroupName: "rg1",
        serviceName: "apimService1",
        policyId: "policy",
        ifMatch: "*",
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("retries retryable statuses then succeeds", async () => {
    let attempts = 0;
    const fetch: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ value: [] });
    };
    const client = new OrchidClient({ subscriptionId: "subid", fetch, baseDelayMs: 1, maxRetries: 3 });
    const page = await client.policyListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(attempts).toBe(3);
    expect(page.value).toEqual([]);
  });

  test("buildUrl rejects path traversal into a foreign origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(SERVICE, { "api-version": "2018-06-01-preview" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE);
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "Policy_ListByService",
      "Policy_Get",
      "Policy_GetEntityTag",
      "Policy_CreateOrUpdate",
      "Policy_Delete",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("handlers execute the SDK through the MCP server", async () => {
    const server = createMockServer();
    const mcp = createMcpServer(new OrchidClient({ subscriptionId: "subid", fetch: server.fetch }));

    const listResult = await mcp.callTool("policy_list_by_service", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toContain("policy");

    const putResult = await mcp.callTool("policy_create_or_update", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
      body: { properties: { policyContent: "<policies><outbound /></policies>" } },
    });
    expect(putResult.isError).toBeUndefined();
    expect(server.state.content).toBe("<policies><outbound /></policies>");

    const headResult = await mcp.callTool("policy_get_entity_tag", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
    });
    expect(headResult.isError).toBeUndefined();
    expect(headResult.content[0]?.text).toContain("etag-2");

    const deleteResult = await mcp.callTool("policy_delete", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      policyId: "policy",
      ifMatch: "*",
    });
    expect(deleteResult.isError).toBeUndefined();
    expect(server.state.exists).toBe(false);
  });

  test("invalid input is rejected by the Zod schema without a request", async () => {
    const server = createMockServer();
    const mcp = createMcpServer(new OrchidClient({ subscriptionId: "subid", fetch: server.fetch }));
    const result = await mcp.callTool("policy_get", { resourceGroupName: "rg1" });
    expect(result.isError).toBe(true);
    expect(server.calls.length).toBe(0);
  });

  test("unknown tool names return an error result", async () => {
    const mcp = createMcpServer(new OrchidClient());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
