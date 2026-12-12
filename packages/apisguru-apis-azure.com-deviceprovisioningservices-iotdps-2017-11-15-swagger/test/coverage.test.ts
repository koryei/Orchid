import { describe, expect, test } from "bun:test";
import { IotDpsClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(payload: unknown = {}): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SAMPLE: Record<string, string> = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  provisioningServiceName: "dps1",
  certificateName: "cert",
  keyName: "key1",
  operationId: "op-1",
};

/** Minimal valid input for one tool, derived from its path template. */
function inputFor(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of tool.path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    input[name] = SAMPLE[name] ?? "sample";
  }
  const extras: Record<string, Record<string, unknown>> = {
    check_provisioning_service_name_availability: { name: "dps1" },
    get_operation_result: { asyncinfo: "true" },
    create_or_update_provisioning_service: { body: { location: "eastus" } },
    update_provisioning_service: { tags: { env: "test" } },
    create_or_update_certificate: { body: { certificate: "base64" } },
    verify_certificate: { body: { certificate: "base64" } },
  };
  return { ...input, ...(extras[tool.name] ?? {}) };
}

function expectedPath(tool: (typeof MCP_TOOLS)[number], input: Record<string, unknown>): string {
  return tool.path.replace(/\{(\w+)\}/g, (_all, name: string) => String(input[name] ?? ""));
}

describe("coverage: SDK manifest matches the MCP catalogue", () => {
  test("every SDK endpoint has exactly one MCP tool with the same method and path", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    const sdkIds = SDK_ENDPOINTS.map((entry) => entry.operationId).sort();
    const mcpIds = MCP_TOOLS.map((entry) => entry.operationId).sort();
    expect(mcpIds).toEqual(sdkIds);
  });

  test("every tool name is unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });
});

describe("coverage: every MCP tool reaches its own endpoint", () => {
  for (const tool of MCP_TOOLS) {
    test(`${tool.name} dispatches ${tool.method} ${tool.path}`, async () => {
      const { fetch, calls } = recordingFetch({ value: [] });
      const handlers = createMcpTools(new IotDpsClient({ fetch }));
      const handler = handlers.find((entry) => entry.name === tool.name);
      if (!handler) {
        throw new Error(`missing tool ${tool.name}`);
      }
      const input = inputFor(tool);
      const result = await handler.handler(input);
      expect(result.isError).toBeUndefined();
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath(tool, input));
    });
  }
});

describe("coverage: tool schemas reject bad input", () => {
  for (const tool of MCP_TOOLS) {
    test(`${tool.name} rejects an unknown field`, () => {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    });
  }

  test("parameterised tools reject an empty object", () => {
    for (const tool of MCP_TOOLS) {
      if (!tool.path.includes("{")) {
        continue;
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("path parameters reject control characters and oversized values", () => {
    for (const tool of MCP_TOOLS) {
      for (const match of tool.path.matchAll(/\{(\w+)\}/g)) {
        const name = match[1] ?? "";
        expect(tool.inputSchema.safeParse({ [name]: "a\r\nb" }).success).toBe(false);
        expect(tool.inputSchema.safeParse({ [name]: "a".repeat(10_000) }).success).toBe(false);
      }
    }
  });
});

describe("coverage: remaining SDK operations", () => {
  test("listBySubscription and listByResourceGroup hit their collection paths", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const client = new IotDpsClient({ fetch });
    await client.listBySubscription({ subscriptionId: "sub" });
    await client.listByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Devices/provisioningServices"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Devices/provisioningServices"
    );
  });

  test("updateProvisioningService sends PATCH with the tags body", async () => {
    const { fetch, calls } = recordingFetch({ name: "dps1" });
    const client = new IotDpsClient({ fetch });
    await client.updateProvisioningService({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      body: { tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("listCertificates, listValidSkus and listKeys use their own suffixes", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const client = new IotDpsClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", provisioningServiceName: "dps1" };
    await client.listCertificates(params);
    await client.listValidSkus(params);
    await client.listKeys(params);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]?.endsWith("/certificates")).toBe(true);
    expect(paths[1]?.endsWith("/skus")).toBe(true);
    expect(paths[2]?.endsWith("/listkeys")).toBe(true);
    expect(calls[2]?.method).toBe("POST");
  });

  test("generateVerificationCode posts to its suffix", async () => {
    const { fetch, calls } = recordingFetch({ name: "cert" });
    const client = new IotDpsClient({ fetch });
    await client.generateVerificationCode({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      ifMatch: "etag-1",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/certificates/cert/generateVerificationCode")).toBe(true);
  });

  test("deleteCertificate sends DELETE with certificate query parameters", async () => {
    const { fetch, calls } = recordingFetch(undefined);
    const client = new IotDpsClient({ fetch });
    await client.deleteCertificate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      certificate: { nonce: "nonce-1", hasPrivateKey: true },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("certificate.nonce")).toBe("nonce-1");
    expect(url.searchParams.get("certificate.hasPrivateKey")).toBe("true");
  });

  test("custom apiVersion overrides the default query value", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const client = new IotDpsClient({ fetch, apiVersion: "2018-01-01" });
    await client.operationsList();
    await client.operationsList({ apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-01-01");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("a 500 response surfaces ApiError through the MCP server", async () => {
    const failing: FetchLike = async () => new Response(JSON.stringify({ Message: "boom" }), { status: 500 });
    const server = createMcpServer(new IotDpsClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("list_valid_skus", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });
});

describe("coverage: optional parameters, empty and oversized inputs", () => {
  test("apiVersion is forwarded from an MCP tool input", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const handlers = createMcpTools(new IotDpsClient({ fetch }));
    const handler = handlers.find((entry) => entry.name === "operations_list");
    if (!handler) {
      throw new Error("operations_list tool missing");
    }
    await handler.handler({ apiVersion: "2020-02-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-02-01");
  });

  test("ifMatch is forwarded as the If-Match header from an MCP tool input", async () => {
    const headers: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("If-Match") ?? "");
      return new Response("{}", { status: 200 });
    };
    const handlers = createMcpTools(new IotDpsClient({ fetch: fetchImpl }));
    const handler = handlers.find((entry) => entry.name === "get_certificate");
    if (!handler) {
      throw new Error("get_certificate tool missing");
    }
    await handler.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      ifMatch: "etag-9",
    });
    expect(headers[0]).toBe("etag-9");
  });

  test("empty path parameters are rejected before any request", async () => {
    const { fetch, calls } = recordingFetch({});
    const client = new IotDpsClient({ fetch, maxRetries: 0 });
    await expect(
      client.listCertificates({ subscriptionId: "sub", resourceGroupName: "", provisioningServiceName: "dps1" })
    ).rejects.toThrow("Missing required path parameter");
    await expect(
      client.listKeysForKeyName({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        provisioningServiceName: "dps1",
        keyName: "",
      })
    ).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
  });

  test("oversized path parameters are rejected before any request", async () => {
    const { fetch, calls } = recordingFetch({});
    const client = new IotDpsClient({ fetch, maxRetries: 0 });
    await expect(
      client.getProvisioningService({
        subscriptionId: "s".repeat(2000),
        resourceGroupName: "rg",
        provisioningServiceName: "dps1",
      })
    ).rejects.toThrow("Path parameter too long");
    expect(calls).toHaveLength(0);
  });

  test("an empty query value is dropped instead of being sent blank", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const client = new IotDpsClient({ fetch });
    await client.getCertificate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
      certificateName: "cert",
      certificate: { name: "", nonce: "n1" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("certificate.name")).toBe(false);
    expect(url.searchParams.get("certificate.nonce")).toBe("n1");
  });

  test("MCP handlers turn SDK errors into isError results with the status prefix", async () => {
    const failing: FetchLike = async () => new Response("{}", { status: 404 });
    const tools = createMcpTools(new IotDpsClient({ fetch: failing, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "delete_provisioning_service");
    if (!tool) {
      throw new Error("delete_provisioning_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      provisioningServiceName: "dps1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });
});
