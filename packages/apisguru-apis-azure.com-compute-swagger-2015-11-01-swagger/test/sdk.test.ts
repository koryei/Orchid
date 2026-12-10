import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputeClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type DeploymentExtended,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUBSCRIPTION = "sub-123";
const RESOURCE_GROUP = "my-rg";
const DEPLOYMENT = "simple-linux-vm";
const EXPECTED_PATH = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Resources/deployments/${DEPLOYMENT}`;

const TEMPLATE_URI =
  "https://raw.githubusercontent.com/stankovski/azure-rest-api-specs/master/arm-compute/quickstart-templates/vm-simple-linux.json";

function deploymentRequest(): {
  properties: {
    mode: "Incremental";
    templateLink: { uri: string };
    parameters: {
      adminUsername: { value: string };
      dnsLabelPrefix: { value: string };
      osVersion: { value: "14.04.2-LTS" };
    };
  };
} {
  return {
    properties: {
      mode: "Incremental",
      templateLink: { uri: TEMPLATE_URI },
      parameters: {
        adminUsername: { value: "azureuser" },
        dnsLabelPrefix: { value: "orchid-demo" },
        osVersion: { value: "14.04.2-LTS" },
      },
    },
  };
}

describe("SDK_ENDPOINTS", () => {
  test("declares exactly the spec operation as a unique method/path pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("PUT");
    expect(endpoint?.path).toBe(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}"
    );
    expect(endpoint?.operationId).toBe("VirtualMachines_QuickCreate");
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(1);
  });
});

describe("ComputeClient", () => {
  test("defaults to the documented server and api-version", () => {
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");
    expect(DEFAULT_API_VERSION).toBe("2015-11-01");
    const client = createClient();
    expect(client.apiVersion).toBe("2015-11-01");
    const url = client.buildUrl("/subscriptions/x/providers/Microsoft.Resources/deployments/d", {
      "api-version": client.apiVersion,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });

  test("quickCreateVirtualMachine PUTs the deployment body and returns the deployment", async () => {
    const responseBody = {
      id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Resources/deployments/${DEPLOYMENT}`,
      name: DEPLOYMENT,
      properties: {
        mode: "Incremental",
        provisioningState: "Accepted",
        timestamp: "2024-01-01T00:00:00Z",
      },
    };
    const { fetch, calls } = mockFetch(() => json(responseBody, 201));
    const client = new ComputeClient({
      fetch,
      token: "secret-token",
      headers: { "X-Correlation-Id": "corr-1" },
    });

    const result: DeploymentExtended = await client.quickCreateVirtualMachine({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      deploymentName: DEPLOYMENT,
      deployment: deploymentRequest(),
    });

    expect(result.name).toBe(DEPLOYMENT);
    expect(result.properties?.provisioningState).toBe("Accepted");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe(EXPECTED_PATH);
    expect(new URL(call.url).searchParams.get("api-version")).toBe("2015-11-01");
    expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call.headers.get("X-Correlation-Id")).toBe("corr-1");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as ReturnType<typeof deploymentRequest>;
    expect(sent.properties.templateLink.uri).toBe(TEMPLATE_URI);
    expect(sent.properties.parameters.adminUsername.value).toBe("azureuser");
  });

  test("honours a custom api-version and base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEPLOYMENT }));
    const client = new ComputeClient({
      fetch,
      baseUrl: "https://management.azure.com/",
      apiVersion: "2099-01-01",
    });

    await client.quickCreateVirtualMachine({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      deploymentName: DEPLOYMENT,
      deployment: deploymentRequest(),
    });

    const call = calls[0] as RecordedCall;
    expect(new URL(call.url).searchParams.get("api-version")).toBe("2099-01-01");
    expect(new URL(call.url).origin).toBe("https://management.azure.com");
  });

  test("retries a 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ name: DEPLOYMENT, properties: { provisioningState: "Succeeded" } });
    });
    const client = new ComputeClient({ fetch, maxRetries: 2, baseDelayMs: 1 });

    const result = await client.quickCreateVirtualMachine({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      deploymentName: DEPLOYMENT,
      deployment: deploymentRequest(),
    });

    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError carrying the response body on a 400", async () => {
    const errorBody = { error: { code: "InvalidTemplate", message: "bad template" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 400));
    const client = new ComputeClient({ fetch });

    let caught: unknown;
    try {
      await client.quickCreateVirtualMachine({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("InvalidTemplate");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ComputeClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(
      client.quickCreateVirtualMachine({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEPLOYMENT }));
    const client = new ComputeClient({ fetch });

    await expect(
      client.quickCreateVirtualMachine({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "../other",
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      })
    ).rejects.toThrow(/Path traversal/);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEPLOYMENT }));
    const client = new ComputeClient({ fetch, headers: { "X-Trace": "a\r\nX-Injected: 1" } });

    await expect(
      client.quickCreateVirtualMachine({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schema rejects invalid payloads", () => {
    const tool = findTool("virtualMachinesQuickCreate");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      }).success
    ).toBe(true);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "bad group",
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEPLOYMENT }, 201));
    const client = new ComputeClient({ fetch });

    const result = (await callTool(
      "virtualMachinesQuickCreate",
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        deploymentName: DEPLOYMENT,
        deployment: deploymentRequest(),
      },
      client
    )) as DeploymentExtended;

    expect(result.name).toBe(DEPLOYMENT);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe(EXPECTED_PATH);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEPLOYMENT }));
    const client = new ComputeClient({ fetch });

    await expect(callTool("virtualMachinesQuickCreate", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
