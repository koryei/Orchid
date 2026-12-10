import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ImageBuilderClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ImageTemplate,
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
const RESOURCE_GROUP = "myResourceGroup";
const TEMPLATE_NAME = "myImageTemplate";
const TEMPLATE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.VirtualMachineImages/imageTemplates/${TEMPLATE_NAME}`;

const template: ImageTemplate = {
  location: "westus",
  name: TEMPLATE_NAME,
  properties: {
    distribute: [{ runOutputName: "image_it_pir_1", type: "managedImage" }],
    source: { type: "ISO" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.VirtualMachineImages/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/run",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/runOutputs",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/runOutputs/{runOutputName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ImageBuilderClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.VirtualMachineImages/imageTemplates/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImageBuilderClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.VirtualMachineImages/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listImageTemplates and listImageTemplatesByResourceGroup build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [template] }));
    const client = createClient({ fetch });
    const bySubscription = await client.listImageTemplates(SUBSCRIPTION);
    expect(bySubscription.value?.[0]?.name).toBe(TEMPLATE_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.VirtualMachineImages/imageTemplates`
    );

    const byGroup = await client.listImageTemplatesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(byGroup.value).toHaveLength(1);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.VirtualMachineImages/imageTemplates`
    );
  });

  test("createOrUpdateImageTemplate sends a JSON body and getImageTemplate returns it", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const client = new ImageBuilderClient({ fetch });
    const created = await client.createOrUpdateImageTemplate(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      TEMPLATE_NAME,
      template
    );
    expect(created).toEqual(template);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TEMPLATE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(template);

    const fetched = await client.getImageTemplate(SUBSCRIPTION, RESOURCE_GROUP, TEMPLATE_NAME);
    expect(fetched).toEqual(template);
    expect(calls[1]?.method).toBe("GET");
  });

  test("updateImageTemplate patches tags and deleteImageTemplate resolves on 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...template, tags: { "new-tag": "new-value" } }) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    const updated = await client.updateImageTemplate(SUBSCRIPTION, RESOURCE_GROUP, TEMPLATE_NAME, {
      tags: { "new-tag": "new-value" },
    });
    expect(updated.tags).toEqual({ "new-tag": "new-value" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { "new-tag": "new-value" } });

    await expect(
      client.deleteImageTemplate(SUBSCRIPTION, RESOURCE_GROUP, TEMPLATE_NAME)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(TEMPLATE_PATH);
  });

  test("runImageTemplate surfaces 202 headers and run outputs are addressable", async () => {
    const runOutput = {
      name: "myManagedImageOutput",
      properties: { artifactId: "/subscriptions/x/images/output", provisioningState: "Succeeded" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response("", {
          status: 202,
          headers: { Location: `${TEMPLATE_PATH}/run/op-1`, "Retry-After": "30" },
        });
      }
      if (call === 2) {
        return json({ value: [runOutput] });
      }
      return json(runOutput);
    });
    const client = new ImageBuilderClient({ fetch });
    const accepted = await client.runImageTemplate(SUBSCRIPTION, RESOURCE_GROUP, TEMPLATE_NAME);
    expect(accepted.status).toBe(202);
    expect(accepted.retryAfter).toBe("30");
    expect(accepted.location).toContain("/run/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TEMPLATE_PATH}/run`);

    const outputs = await client.listRunOutputs(SUBSCRIPTION, RESOURCE_GROUP, TEMPLATE_NAME);
    expect(outputs.value?.[0]?.name).toBe("myManagedImageOutput");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TEMPLATE_PATH}/runOutputs`);

    const single = await client.getRunOutput(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      TEMPLATE_NAME,
      "myManagedImageOutput"
    );
    expect(single.properties?.provisioningState).toBe("Succeeded");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `${TEMPLATE_PATH}/runOutputs/myManagedImageOutput`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [template] })
    );
    const client = new ImageBuilderClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listImageTemplates(SUBSCRIPTION)).resolves.toEqual({ value: [template] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ImageBuilderClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ImageBuilderClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getImageTemplate(SUBSCRIPTION, "..", TEMPLATE_NAME)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ImageBuilderClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ImageBuilderClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ImageBuilderClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("image_templates_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ImageBuilderClient({ fetch }));
    const invalid = await server.callTool("image_templates_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      imageTemplateName: TEMPLATE_NAME,
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("image_templates_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      imageTemplateName: TEMPLATE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("image_templates_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const server = createMcpServer(new ImageBuilderClient({ fetch }));
    const result = await server.callTool("image_templates_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      imageTemplateName: TEMPLATE_NAME,
      body: template,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(template);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
