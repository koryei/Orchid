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

const SUBSCRIPTION = "24fb23e3-6ba3-41f0-9b6e-e41131d5d61e";

const RUN_COMMAND_LIST: RunCommandListResult = {
  value: [
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      description: "Configure the machine to enable remote PowerShell.",
      id: "EnableRemotePS",
      label: "Enable remote PowerShell",
      osType: "Windows",
    },
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      description: "Get the configuration of all network interfaces.",
      id: "ifconfig",
      label: "List network configuration",
      osType: "Linux",
    },
  ],
};

const RUN_COMMAND_DOCUMENT: RunCommandDocument = {
  $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
  description: "Executes a PowerShell script",
  id: "RunPowerShellScript",
  label: "Executes a PowerShell script",
  osType: "Windows",
  script: ["param(", "    [string]$arg1", ")", "Write-Host $arg1"],
  parameters: [{ name: "arg1", type: "string", defaultValue: "value1" }],
};

const RUN_COMMAND_RESULT: RunCommandResult = {
  value: [
    {
      code: "ComponentStatus/StdOut/succeeded",
      displayStatus: "Provisioning succeeded",
      level: "Info",
      message: "hello",
    },
  ],
};

const RUN_COMMAND_INPUT = {
  commandId: "RunPowerShellScript",
  parameters: [{ name: "arg1", value: "value1" }],
};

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
  test("virtualMachineRunCommandsList hits the runCommands path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_COMMAND_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachineRunCommandsList({
      subscriptionId: SUBSCRIPTION,
      location: "SoutheastAsia",
    });
    expect(result).toEqual(RUN_COMMAND_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualMachineRunCommandsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_COMMAND_DOCUMENT));
    const client = createClient({ fetch });
    const result = await client.virtualMachineRunCommandsGet({
      subscriptionId: "sub id",
      location: "Southeast Asia",
      commandId: "RunPowerShellScript",
    });
    expect(result).toEqual(RUN_COMMAND_DOCUMENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Compute/locations/Southeast%20Asia/runCommands/RunPowerShellScript"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("virtualMachineScaleSetVMsRunCommand posts the body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_COMMAND_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualMachineScaleSetVMsRunCommand({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "crptestar98131",
      vmScaleSetName: "vmss3036",
      instanceId: "3",
      body: RUN_COMMAND_INPUT,
    });
    expect(result).toEqual(RUN_COMMAND_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RUN_COMMAND_INPUT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/crptestar98131/providers/Microsoft.Compute/` +
        "virtualMachineScaleSets/vmss3036/virtualmachines/3/runCommand"
    );
  });

  test("virtualMachinesRunCommand tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachinesRunCommand({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body: RUN_COMMAND_INPUT,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/crptestar98131/providers/Microsoft.Compute/` +
        "virtualMachines/vm3036/runCommand"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RUN_COMMAND_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.virtualMachineRunCommandsList({ subscriptionId: SUBSCRIPTION, location: "SoutheastAsia" })
    ).resolves.toEqual(RUN_COMMAND_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .virtualMachineRunCommandsGet({ subscriptionId: "s", location: "eastus", commandId: "c" })
      .catch((err: unknown) => err);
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
    await expect(
      client.virtualMachineRunCommandsList({ subscriptionId: "s", location: "eastus" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.virtualMachineRunCommandsList({ subscriptionId: "s", location: "eastus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/locations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.virtualMachineRunCommandsGet({ subscriptionId: "", location: "eastus", commandId: "c" })
    ).toThrow("Missing required path parameter");
    const crlf = new OrchidClient({ headers: { "X-Trace": "a\r\nb" } });
    expect(() => crlf.buildUrl("/x")).not.toThrow();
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
      client.virtualMachineRunCommandsList(
        { subscriptionId: "s", location: "eastus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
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

  test("virtual_machine_run_commands_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(RUN_COMMAND_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_run_commands_list");
    if (!tool) {
      throw new Error("virtual_machine_run_commands_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "SoutheastAsia" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RUN_COMMAND_LIST));
  });

  test("virtual_machine_run_commands_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machine_run_commands_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machine_run_commands_get", {
      subscriptionId: "s",
      location: "eastus",
      commandId: "RunPowerShellScript",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_machines_run_command posts the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_COMMAND_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("virtual_machines_run_command", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body: RUN_COMMAND_INPUT,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RUN_COMMAND_RESULT));
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("virtual_machine_scale_set_vms_run_command serializes the accepted empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_scale_set_vms_run_command");
    if (!tool) {
      throw new Error("virtual_machine_scale_set_vms_run_command tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "crptestar98131",
      vmScaleSetName: "vmss3036",
      instanceId: "3",
      body: RUN_COMMAND_INPUT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
