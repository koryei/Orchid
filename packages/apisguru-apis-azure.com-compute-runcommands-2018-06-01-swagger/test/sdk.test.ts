import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RunCommandDocument,
  type RunCommandListResult,
  type RunCommandResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const LIST_RESULT: RunCommandListResult = {
  value: [
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      id: "RunPowerShellScript",
      label: "Executes a PowerShell script",
      osType: "Windows",
      description: "Custom multiline PowerShell script.",
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const DOCUMENT: RunCommandDocument = {
  $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
  id: "RunShellScript",
  label: "Executes a Linux shell script",
  osType: "Linux",
  description: "Custom multiline shell script.",
  script: ["echo hello"],
  parameters: [{ name: "arg1", type: "string", required: false }],
};

const RESULT: RunCommandResult = {
  value: [
    {
      code: "ComponentStatus/StdOut/succeeded",
      displayStatus: "Provisioning succeeded",
      level: "Info",
      message: "hello",
    },
  ],
};

const INPUT = { commandId: "RunPowerShellScript", script: ["Write-Host hi"] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("runCommandsList hits the location runCommands path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.runCommandsList({ subscriptionId: "sub", location: "SoutheastAsia" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runCommandsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT));
    const client = createClient({ fetch });
    const result = await client.runCommandsGet({
      subscriptionId: "sub id",
      location: "west/us",
      commandId: "RunShellScript",
      apiVersion: "2018-06-01",
    });
    expect(result).toEqual(DOCUMENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Compute/locations/west%2Fus/runCommands/RunShellScript"
    );
  });

  test("virtualMachinesRunCommand posts the body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualMachinesRunCommand({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmName: "vm1",
      body: INPUT,
    });
    expect(result).toEqual(RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(INPUT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1/runCommand"
    );
  });

  test("vmScaleSetVMsRunCommand posts to the scale set instance path", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.vmScaleSetVMsRunCommand({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmScaleSetName: "ss1",
      instanceId: "0",
      body: INPUT,
    });
    expect(result).toEqual(RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachineScaleSets/ss1/virtualmachines/0/runCommand"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DOCUMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.runCommandsGet({ subscriptionId: "s", location: "l", commandId: "c" })
    ).resolves.toEqual(DOCUMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runCommandsList({ subscriptionId: "s", location: "l" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.runCommandsList({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.runCommandsList({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.runCommandsList({ subscriptionId: "", location: "l" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.runCommandsList({ subscriptionId: "s", location: "l" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.runCommandsList({ subscriptionId: "s", location: "l" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(4);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("run_commands_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "run_commands_list");
    if (!tool) {
      throw new Error("run_commands_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", location: "SoutheastAsia" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("virtual_machines_run_command validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_run_command", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machines_run_command", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      vmName: "vm",
      body: INPUT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("run_commands_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DOCUMENT)).fetch }));
    const ok = await server.callTool("run_commands_get", {
      subscriptionId: "sub",
      location: "SoutheastAsia",
      commandId: "RunShellScript",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DOCUMENT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("vm_scale_set_vms_run_command handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vm_scale_set_vms_run_command");
    if (!tool) {
      throw new Error("vm_scale_set_vms_run_command tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmScaleSetName: "ss",
      instanceId: "1",
      body: INPUT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
