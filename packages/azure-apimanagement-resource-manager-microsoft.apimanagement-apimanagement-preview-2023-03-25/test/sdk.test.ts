import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type PolicyFragmentContract,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

const SUB_ID = "subid";
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "apimService1";
const FRAGMENT_ID = "fragment1";

const FRAGMENTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policyFragments`;
const FRAGMENT_PATH = `${FRAGMENTS_PATH}/${FRAGMENT_ID}`;
const REFERENCES_PATH = `${FRAGMENT_PATH}/listReferences`;

const FRAGMENTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";
const FRAGMENT_TEMPLATE = `${FRAGMENTS_TEMPLATE}/{id}`;
const REFERENCES_TEMPLATE = `${FRAGMENT_TEMPLATE}/listReferences`;

const VALUE = "<fragment>\r\n  <set-header name=\"x\" exists-action=\"override\">\r\n    <value>1</value>\r\n  </set-header>\r\n</fragment>";

const FRAGMENT: PolicyFragmentContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policyFragments/${FRAGMENT_ID}`,
  name: FRAGMENT_ID,
  type: "Microsoft.ApiManagement/service/policyFragments",
  properties: { description: "fragment", format: "rawxml", value: VALUE },
};

const FRAGMENT_PAGE = { nextLink: "", value: [FRAGMENT] };
const REFERENCE_PAGE = { nextLink: "", value: [{ id: `${FRAGMENT.id}/policy`, name: "policy" }] };

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const ITEM_SCOPE = { ...SCOPE, id: FRAGMENT_ID } as const;

function respondJson(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function startServer(
  handler: (call: Recorded, index: number) => Response | Promise<Response>
): MockServer {
  const calls: Recorded[] = [];
  const server: Server<undefined> = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const call: Recorded = {
        url,
        method: request.method,
        headers: request.headers,
        body: body && body.length > 0 ? body : undefined,
      };
      calls.push(call);
      return handler(call, calls.length);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://localhost:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${FRAGMENTS_TEMPLATE}`,
      `DELETE ${FRAGMENT_TEMPLATE}`,
      `GET ${FRAGMENT_TEMPLATE}`,
      `HEAD ${FRAGMENT_TEMPLATE}`,
      `PUT ${FRAGMENT_TEMPLATE}`,
      `POST ${REFERENCES_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PolicyFragment_ListByService",
      "PolicyFragment_Delete",
      "PolicyFragment_Get",
      "PolicyFragment_GetEntityTag",
      "PolicyFragment_CreateOrUpdate",
      "PolicyFragment_ListReferences",
    ]);
  });
});

describe("OrchidClient against a local mock HTTP server", () => {
  test("listPolicyFragments hits the fragments path with api-version and auth headers", async () => {
    const mock = startServer(() => respondJson(FRAGMENT_PAGE));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, accessToken: "token-123" });
    const result = await client.listPolicyFragments({ ...SCOPE, top: 10 });
    expect(result).toEqual(FRAGMENT_PAGE);
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe(FRAGMENTS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.has("$filter")).toBe(false);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getPolicyFragment forwards the format query parameter", async () => {
    const mock = startServer(() => respondJson(FRAGMENT));
    const client = createClient({ baseUrl: mock.baseUrl });
    const result = await client.getPolicyFragment({ ...ITEM_SCOPE, format: "rawxml" });
    expect(result.properties?.value).toBe(VALUE);
    expect(mock.calls[0]?.url.pathname).toBe(FRAGMENT_PATH);
    expect(mock.calls[0]?.url.searchParams.get("format")).toBe("rawxml");
  });

  test("getPolicyFragmentEntityTag returns the ETag header", async () => {
    const mock = startServer(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const result = await client.getPolicyFragmentEntityTag(ITEM_SCOPE);
    expect(result).toEqual({ etag: "\"abc\"", status: 200 });
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdatePolicyFragment sends If-Match and a JSON body", async () => {
    const mock = startServer(() => respondJson(FRAGMENT, 201));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const body = { properties: { format: "xml", value: "<fragment />" } } as const;
    const result = await client.createOrUpdatePolicyFragment({ ...ITEM_SCOPE, ifMatch: "\"old\"", body });
    expect(result.name).toBe(FRAGMENT_ID);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("\"old\"");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("deletePolicyFragment returns status and forwards If-Match", async () => {
    const mock = startServer(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const result = await client.deletePolicyFragment({ ...ITEM_SCOPE, ifMatch: "*" });
    expect(result).toEqual({ etag: null, status: 200 });
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("listPolicyFragmentReferences posts to the listReferences path", async () => {
    const mock = startServer(() => respondJson(REFERENCE_PAGE));
    const client = new OrchidClient({ baseUrl: mock.baseUrl });
    const result = await client.listPolicyFragmentReferences({ ...ITEM_SCOPE, top: 5, skip: 0 });
    expect(result.value?.[0]?.name).toBe("policy");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url.pathname).toBe(REFERENCES_PATH);
    expect(mock.calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const mock = startServer((_call, index) =>
      index === 1
        ? respondJson({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : respondJson(FRAGMENT_PAGE)
    );
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyFragments(SCOPE)).resolves.toEqual(FRAGMENT_PAGE);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const mock = startServer(() => respondJson({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyFragments(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const mock = startServer(() => respondJson({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 3 });
    await expect(client.getPolicyFragment(ITEM_SCOPE)).rejects.toThrow("HTTP 404");
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const mock = startServer(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    await expect(client.listPolicyFragments(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and CRLF header injection", async () => {
    const mock = startServer(() => respondJson(FRAGMENT_PAGE));
    const client = new OrchidClient({ baseUrl: mock.baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    expect(() => client.buildUrl(FRAGMENT_TEMPLATE, { ...ITEM_SCOPE, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(FRAGMENT_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(FRAGMENTS_TEMPLATE, SCOPE)).toThrow(
      "Unsupported protocol"
    );
    await expect(client.listPolicyFragments(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${FRAGMENTS_TEMPLATE}`,
      `GET ${FRAGMENT_TEMPLATE}`,
      `HEAD ${FRAGMENT_TEMPLATE}`,
      `PUT ${FRAGMENT_TEMPLATE}`,
      `DELETE ${FRAGMENT_TEMPLATE}`,
      `POST ${REFERENCES_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_fragment_list_by_service handler executes the SDK call", async () => {
    const mock = startServer(() => respondJson(FRAGMENT_PAGE));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "policy_fragment_list_by_service");
    if (!tool) {
      throw new Error("policy_fragment_list_by_service tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FRAGMENT_PAGE));
    expect(mock.calls[0]?.url.pathname).toBe(FRAGMENTS_PATH);
  });

  test("policy_fragment_create_or_update handler forwards body and If-Match", async () => {
    const mock = startServer(() => respondJson(FRAGMENT));
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.baseUrl }));
    const tool = tools.find((entry) => entry.name === "policy_fragment_create_or_update");
    if (!tool) {
      throw new Error("policy_fragment_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...ITEM_SCOPE,
      ifMatch: "\"tag\"",
      body: { properties: { format: "rawxml", value: "<fragment />" } },
    });
    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("\"tag\"");
    expect(JSON.parse(mock.calls[0]?.body ?? "null")).toEqual({
      properties: { format: "rawxml", value: "<fragment />" },
    });
  });

  test("callTool dispatches entity tag, delete and references handlers", async () => {
    const mock = startServer((call) => {
      if (call.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag\"" } });
      }
      if (call.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return respondJson(REFERENCE_PAGE);
    });
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const head = await server.callTool("policy_fragment_get_entity_tag", ITEM_SCOPE);
    expect(head.isError).toBeUndefined();
    expect(head.content[0]?.text).toBe(JSON.stringify({ etag: "\"etag\"", status: 200 }));
    const del = await server.callTool("policy_fragment_delete", { ...ITEM_SCOPE, ifMatch: "*" });
    expect(del.isError).toBeUndefined();
    const refs = await server.callTool("policy_fragment_list_references", ITEM_SCOPE);
    expect(refs.isError).toBeUndefined();
    expect(mock.calls.map((call) => call.method)).toEqual(["HEAD", "DELETE", "POST"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const mock = startServer(() => respondJson({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const invalid = await server.callTool("policy_fragment_get", { ...ITEM_SCOPE, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const wrongEnum = await server.callTool("policy_fragment_get", { ...ITEM_SCOPE, format: "json" });
    expect(wrongEnum.isError).toBe(true);
    const failure = await server.callTool("policy_fragment_get", ITEM_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mock = startServer(() => respondJson(FRAGMENT_PAGE));
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(6);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-25"
    );
    expect(server.version).toBe("0.0.1");
  });
});
