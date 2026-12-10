import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ContentKeyPolicy,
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

const base = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "contoso",
  accountName: "contosomedia",
};

const policy: ContentKeyPolicy = {
  id: "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/contoso/providers/Microsoft.Media/mediaservices/contosomedia/contentKeyPolicies/PolicyWithMultipleOptions",
  name: "PolicyWithMultipleOptions",
  type: "Microsoft.Media/mediaservices/contentKeyPolicies",
  properties: {
    description: "A policy with multiple options.",
    options: [{ name: "ClearKeyOption", policyOptionId: "caf1e28c-8288-4301-8c46-c0f9312c512f" }],
    policyId: "ed7f3d1b-cfa7-4181-b966-e0b3027eec3a",
  },
};

const TEMPLATE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";

const policyBase = `/subscriptions/${base.subscriptionId}/resourceGroups/${base.resourceGroupName}/providers/Microsoft.Media/mediaServices/${base.accountName}/contentKeyPolicies`;

const EXPECTED_ENDPOINTS = [
  `GET ${TEMPLATE_BASE}`,
  `DELETE ${TEMPLATE_BASE}/{contentKeyPolicyName}`,
  `GET ${TEMPLATE_BASE}/{contentKeyPolicyName}`,
  `PATCH ${TEMPLATE_BASE}/{contentKeyPolicyName}`,
  `PUT ${TEMPLATE_BASE}/{contentKeyPolicyName}`,
  `POST ${TEMPLATE_BASE}/{contentKeyPolicyName}/getPolicyPropertiesWithSecrets`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ContentKeyPolicies_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listContentKeyPolicies sends api-version and OData query params", async () => {
    const collection = { value: [policy], "@odata.nextLink": "https://next" };
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.listContentKeyPolicies({
      ...base,
      filter: "properties/lastModified gt 2016-06-01",
      top: 5,
      orderby: "properties/lastModified",
    });
    expect(result).toEqual(collection);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(policyBase);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(url.searchParams.get("$filter")).toBe("properties/lastModified gt 2016-06-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("properties/lastModified");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getContentKeyPolicy encodes the policy name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch });
    const result = await client.getContentKeyPolicy({ ...base, contentKeyPolicyName: "Policy With Space" });
    expect(result).toEqual(policy);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${policyBase}/Policy%20With%20Space`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
  });

  test("createOrUpdateContentKeyPolicy sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { options: [{ name: "ClearKeyOption" }] } };
    const result = await client.createOrUpdateContentKeyPolicy(
      { ...base, contentKeyPolicyName: "PolicyCreatedWithMultipleOptions", apiVersion: "2019-05-01-preview" },
      body
    );
    expect(result).toEqual(policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01-preview");
  });

  test("updateContentKeyPolicy uses PATCH and returns the updated policy", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    const result = await client.updateContentKeyPolicy(
      { ...base, contentKeyPolicyName: "PolicyWithClearKeyOptionAndTokenRestriction" },
      { properties: { description: "Updated Policy", options: [] } }
    );
    expect(result.name).toBe("PolicyWithMultipleOptions");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteContentKeyPolicy resolves on a 204 NoContent response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteContentKeyPolicy({ ...base, contentKeyPolicyName: "PolicyWithPlayReadyOptionAndOpenRestriction" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getPolicyPropertiesWithSecrets POSTs to the secrets path", async () => {
    const secrets = { ...policy.properties, options: [], policyId: "ed7f3d1b-cfa7-4181-b966-e0b3027eec3a" };
    const { fetch, calls } = mockFetch(() => json(secrets));
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicyPropertiesWithSecrets({
      ...base,
      contentKeyPolicyName: "PolicyWithMultipleOptions",
    });
    expect(result).toEqual(secrets);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${policyBase}/PolicyWithMultipleOptions/getPolicyPropertiesWithSecrets`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(policy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getContentKeyPolicy({ ...base, contentKeyPolicyName: "P" })).resolves.toEqual(policy);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getContentKeyPolicy({ ...base, contentKeyPolicyName: "P" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getContentKeyPolicy({ ...base, contentKeyPolicyName: "P" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listContentKeyPolicies(base)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContentKeyPolicies(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const injectable = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(injectable.listContentKeyPolicies(base)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [policy] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_key_policies_list");
    if (!tool) {
      throw new Error("content_key_policies_list tool missing");
    }
    const result = await tool.handler(base);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [policy] });
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("content_key_policies_get", { ...base });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_key_policies_get", { ...base, contentKeyPolicyName: "P" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete handlers round-trip through the client", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(policy, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("content_key_policies_create_or_update", {
      ...base,
      contentKeyPolicyName: "PolicyCreatedWithMultipleOptions",
      body: { properties: { options: [] } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("content_key_policies_delete", {
      ...base,
      contentKeyPolicyName: "PolicyCreatedWithMultipleOptions",
    });
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
