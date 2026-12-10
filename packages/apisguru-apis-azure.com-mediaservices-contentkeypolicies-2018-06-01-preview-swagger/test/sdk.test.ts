import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const accountPath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  accountName: "media-1",
};

const policyPath = { ...accountPath, contentKeyPolicyName: "policy-1" };

const policyBody = {
  properties: {
    description: "A policy",
    options: [
      {
        name: "ClearKeyOption",
        configuration: {
          "@odata.type": "#Microsoft.Media.ContentKeyPolicyClearKeyConfiguration",
        },
        restriction: { "@odata.type": "#Microsoft.Media.ContentKeyPolicyOpenRestriction" },
      },
    ],
  },
};

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("lists content key policies with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ id: "/policies/1", name: "policy-1" }], "@odata.nextLink": null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.ContentKeyPolicies_List({
      path: accountPath,
      query: { "$top": 5, "$orderby": "properties/lastModified" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Media/mediaServices/media-1/contentKeyPolicies"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("properties/lastModified");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("ContentKeyPolicies_Get", {
        path: {
          subscriptionId: "s",
          resourceGroupName: "r",
          accountName: "n",
          contentKeyPolicyName: "",
        },
      })
    ).rejects.toThrow(/Missing path parameter "contentKeyPolicyName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "/policies/1", name: "policy-1" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.ContentKeyPolicies_Get({ path: policyPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.ContentKeyPolicies_Get({ path: policyPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.ContentKeyPolicies_Delete({ path: policyPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies for create-or-update and returns the created policy", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "policy-1", properties: {} }, 201));
    const client = createClient({ fetch });
    const response = await client.ContentKeyPolicies_CreateOrUpdate({
      path: policyPath,
      body: policyBody,
    });
    expect(response.status).toBe(201);
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual(policyBody);
  });

  it("posts to the secrets endpoint and parses the returned properties", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ description: "with secrets", options: [], policyId: "abc" })
    );
    const client = createClient({ fetch });
    const response = await client.ContentKeyPolicies_GetPolicyPropertiesWithSecrets({
      path: policyPath,
    });
    expect((response.data as { policyId: string }).policyId).toBe("abc");
    expect(requests[0]?.method).toBe("POST");
    expect(
      new URL(requests[0]?.url ?? "").pathname.endsWith(
        "/contentKeyPolicies/policy-1/getPolicyPropertiesWithSecrets"
      )
    ).toBe(true);
  });

  it("handles a 204 No Content delete response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const response = await client.ContentKeyPolicies_Delete({ path: policyPath });
    expect(response.status).toBe(204);
    expect(response.ok).toBe(true);
    expect(response.data).toBeUndefined();
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.ContentKeyPolicies_Get({ path: policyPath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.ContentKeyPolicies_Get({ path: policyPath }),
      client.ContentKeyPolicies_List({ path: accountPath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "mediaservices_content_key_policies_list",
      {
        path: accountPath,
        query: { filter: "properties/lastModified gt 2016-06-01", top: 3 },
      }
    );
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/mediaServices/media-1/contentKeyPolicies")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("properties/lastModified gt 2016-06-01");
    expect(url.searchParams.get("$top")).toBe("3");
  });

  it("forwards body payloads for the update tool", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "policy-1" }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("mediaservices_content_key_policies_update", {
      path: policyPath,
      body: policyBody,
    });
    expect(requests[0]?.method).toBe("PATCH");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual(policyBody);
  });

  it("forwards the api-version override to the secrets tool", async () => {
    const { fetch, requests } = mockFetch(() => json({ options: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("mediaservices_content_key_policies_get_policy_properties_with_secrets", {
      path: policyPath,
      query: { apiVersion: "2018-06-01-preview" },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(requests[0]?.method).toBe("POST");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "ContentKeyPolicies_Get");
    expect(getTool).toBeDefined();
    await expect(getTool?.handler({ path: policyPath, query: { top: 1 } })).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "ContentKeyPolicies_List");
    await expect(listTool?.handler({ path: accountPath, unexpected: true })).rejects.toThrow();
    const updateTool = MCP_TOOLS.find((tool) => tool.operationId === "ContentKeyPolicies_Update");
    await expect(
      updateTool?.handler({ path: policyPath, body: { properties: { options: "nope" } } })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("mediaservices_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
