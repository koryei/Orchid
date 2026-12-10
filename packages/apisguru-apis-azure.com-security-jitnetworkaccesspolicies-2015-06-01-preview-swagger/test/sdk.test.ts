import { describe, expect, test } from "bun:test";
import {
  ApiError,
  JitNetworkAccessPoliciesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JitNetworkAccessPolicy,
  type JitNetworkAccessPolicyInitiateRequest,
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
const RESOURCE_GROUP = "myRg1";
const LOCATION = "westeurope";
const POLICY_NAME = "default";
const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies";
const POLICY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/jitNetworkAccessPolicies`;
const POLICY_ID = `${POLICY_PATH}/${POLICY_NAME}`;

const POLICY: JitNetworkAccessPolicy = {
  id: POLICY_ID,
  kind: "Basic",
  location: LOCATION,
  name: POLICY_NAME,
  type: "Microsoft.Security/locations/jitNetworkAccessPolicies",
  properties: {
    provisioningState: "Succeeded",
    virtualMachines: [
      {
        id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`,
        ports: [{ allowedSourceAddressPrefix: "*", maxRequestAccessDuration: "PT3H", number: 22, protocol: "*" }],
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      `GET ${POLICY_TEMPLATE}`,
      `DELETE ${POLICY_TEMPLATE}/{jitNetworkAccessPolicyName}`,
      `GET ${POLICY_TEMPLATE}/{jitNetworkAccessPolicyName}`,
      `PUT ${POLICY_TEMPLATE}/{jitNetworkAccessPolicyName}`,
      `POST ${POLICY_TEMPLATE}/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("JitNetworkAccessPoliciesClient", () => {
  test("list targets the management host with api-version and decodes the JSON payload", async () => {
    const payload = { value: [POLICY], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new JitNetworkAccessPoliciesClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/jitNetworkAccessPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByRegion and listByResourceGroupAndRegion fill every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByRegion(SUBSCRIPTION, LOCATION);
    await client.listByResourceGroupAndRegion(SUBSCRIPTION, RESOURCE_GROUP, LOCATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/jitNetworkAccessPolicies`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("get and createOrUpdate address the policy resource and send a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, POLICY_NAME)).resolves.toEqual(POLICY);
    await expect(
      client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, POLICY_NAME, POLICY)
    ).resolves.toEqual(POLICY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(POLICY);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(POLICY_ID);
  });

  test("remove tolerates 204 responses and initiate posts the request body", async () => {
    const request: JitNetworkAccessPolicyInitiateRequest = {
      justification: "testing a new version of the product",
      virtualMachines: [
        {
          id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`,
          ports: [{ endTimeUtc: "2018-07-12T09:53:03Z", number: 3389 }],
        },
      ],
    };
    const accepted = { requestor: "barbara@contoso.com", startTimeUtc: "2018-07-12T08:53:03Z", virtualMachines: [] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(accepted, 202)
    );
    const client = createClient({ fetch });
    await expect(client.remove(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, POLICY_NAME)).resolves.toBeUndefined();
    await expect(
      client.initiate(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, POLICY_NAME, "initiate", request)
    ).resolves.toEqual(accepted);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${POLICY_ID}/initiate`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(request);
  });

  test("retries 429 honouring Retry-After then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new JitNetworkAccessPoliciesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new JitNetworkAccessPoliciesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new JitNetworkAccessPoliciesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", LOCATION, POLICY_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new JitNetworkAccessPoliciesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new JitNetworkAccessPoliciesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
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

  test("jit_network_access_policies_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [POLICY] }));
    const tools = createMcpTools(new JitNetworkAccessPoliciesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jit_network_access_policies_list");
    if (!tool) {
      throw new Error("jit_network_access_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [POLICY] });
  });

  test("jit_network_access_policies_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new JitNetworkAccessPoliciesClient({ fetch }));
    const invalid = await server.callTool("jit_network_access_policies_get", {
      subscriptionId: "not-a-guid",
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      jitNetworkAccessPolicyName: POLICY_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("jit_network_access_policies_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      jitNetworkAccessPolicyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("jit_network_access_policies_initiate forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ requestor: "barbara@contoso.com" }, 202));
    const server = createMcpServer(new JitNetworkAccessPoliciesClient({ fetch }));
    const result = await server.callTool("jit_network_access_policies_initiate", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      jitNetworkAccessPolicyName: POLICY_NAME,
      jitNetworkAccessPolicyInitiateType: "initiate",
      body: {
        virtualMachines: [
          {
            id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1`,
            ports: [{ endTimeUtc: "2018-07-12T09:53:03Z", number: 3389 }],
          },
        ],
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_ID}/initiate`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
