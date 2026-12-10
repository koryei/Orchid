import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const template = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.VirtualMachineImages/imageTemplates/tpl",
  location: "westus",
  name: "tpl",
  type: "Microsoft.VirtualMachineImages/imageTemplate",
  properties: {
    source: { type: "PlatformImage", publisher: "Canonical", offer: "UbuntuServer", sku: "18.04-LTS" },
    distribute: [{ type: "ManagedImage", runOutputName: "out", imageId: "img", location: "westus" }],
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /providers/Microsoft.VirtualMachineImages/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}/run"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.VirtualMachineImages/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getImageTemplate encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.getImageTemplate({
      subscriptionId: "sub 1",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
    });
    expect(result.name).toBe("tpl");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg/providers/Microsoft.VirtualMachineImages/imageTemplates/tpl"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateImageTemplate sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(template, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "westus", tags: { env: "test" } };
    await client.createOrUpdateImageTemplate(
      { subscriptionId: "sub", resourceGroupName: "rg", imageTemplateName: "tpl" },
      body
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateImageTemplate patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...template, tags: { a: "b" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateImageTemplate(
      { subscriptionId: "sub", resourceGroupName: "rg", imageTemplateName: "tpl" },
      { tags: { a: "b" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(result.tags).toEqual({ a: "b" });
  });

  test("deleteImageTemplate accepts an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteImageTemplate({ subscriptionId: "sub", resourceGroupName: "rg", imageTemplateName: "tpl" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("runImageTemplate posts to the run path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.runImageTemplate({ subscriptionId: "sub", resourceGroupName: "rg", imageTemplateName: "tpl" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/imageTemplates/tpl/run")).toBe(true);
  });

  test("listRunOutputs and getRunOutput decode collections", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/runOutputs")
        ? json({ value: [{ name: "out", properties: { provisioningState: "Succeeded" } }] })
        : json({ name: "out", properties: { artifactId: "artifact" } })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listRunOutputs({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
    });
    expect(list.value?.[0]?.name).toBe("out");
    const single = await client.getRunOutput({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
      runOutputName: "out",
    });
    expect(single.properties?.artifactId).toBe("artifact");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/runOutputs/out")).toBe(true);
  });

  test("listImageTemplatesByResourceGroup uses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [template], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listImageTemplatesByResourceGroup("sub", "rg");
    expect(result.nextLink).toBe("next");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.VirtualMachineImages/imageTemplates"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getImageTemplate({ subscriptionId: "s", resourceGroupName: "r", imageTemplateName: "t" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocol base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getImageTemplate({ subscriptionId: "", resourceGroupName: "rg", imageTemplateName: "tpl" })
    ).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call through the server", async () => {
    const { fetch } = mockFetch(() => json(template));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_machine_image_templates_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("tpl");
  });

  test("update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_image_templates_update");
    if (!tool) {
      throw new Error("update tool missing");
    }
    const invalid = await tool.handler({ subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    const failure = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
      tags: { a: "b" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("run handler returns an ok result for an empty 202 response", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_machine_image_templates_run", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      imageTemplateName: "tpl",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
