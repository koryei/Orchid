import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InformationProtectionPoliciesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type InformationProtectionPolicy,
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

const SCOPE = "/providers/Microsoft.Management/managementGroups/148059f7-faf3-49a6-ba35-85122112291e";

const CUSTOM_POLICY: InformationProtectionPolicy = {
  id: `${SCOPE}/providers/Microsoft.Security/informationProtectionPolicies/custom`,
  name: "custom",
  type: "Microsoft.Security/informationProtectionPolicies",
  properties: {
    informationTypes: {
      "3bf35491-99b8-41f2-86d5-c1200a7df658": {
        custom: true,
        displayName: "Custom",
        enabled: true,
        keywords: [{ canBeNumeric: true, custom: true, pattern: "%custom%" }],
        order: 1400,
        recommendedLabelId: "7aa516c7-5a53-4857-bc6e-6808c6acd542",
      },
    },
    labels: {
      "1345da73-bc5a-4a8f-b7dd-3820eb713da8": { displayName: "Public", enabled: true, order: 100 },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies",
      "GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      "PUT /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("InformationProtectionPoliciesClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [CUSTOM_POLICY], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new InformationProtectionPoliciesClient({ fetch, token: "secret-token" });
    const result = await client.list(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SCOPE}/providers/Microsoft.Security/informationProtectionPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get keeps the multi-segment scope as a path and encodes the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json(CUSTOM_POLICY));
    const client = createClient({ fetch });
    const result = await client.get(SCOPE, "custom");
    expect(result).toEqual(CUSTOM_POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${SCOPE}/providers/Microsoft.Security/informationProtectionPolicies/custom`
    );
  });

  test("createOrUpdate sends a JSON body with PUT and returns the created policy", async () => {
    const { fetch, calls } = mockFetch(() => json(CUSTOM_POLICY, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(SCOPE, "custom", CUSTOM_POLICY);
    expect(created).toEqual(CUSTOM_POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CUSTOM_POLICY);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new InformationProtectionPoliciesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.list(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new InformationProtectionPoliciesClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.list(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get("/subscriptions/../secrets", "custom")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [CUSTOM_POLICY] }));
    const tools = createMcpTools(new InformationProtectionPoliciesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "information_protection_policies_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [CUSTOM_POLICY] });
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new InformationProtectionPoliciesClient({ fetch }));
    const invalid = await server.callTool("information_protection_policies_get", {
      scope: "",
      informationProtectionPolicyName: "custom",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("information_protection_policies_get", {
      scope: SCOPE,
      informationProtectionPolicyName: "custom",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(CUSTOM_POLICY));
    const server = createMcpServer(new InformationProtectionPoliciesClient({ fetch }));
    const result = await server.callTool("information_protection_policies_create_or_update", {
      scope: SCOPE,
      informationProtectionPolicyName: "custom",
      body: { name: "custom", properties: { labels: {} } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "custom",
      properties: { labels: {} },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
