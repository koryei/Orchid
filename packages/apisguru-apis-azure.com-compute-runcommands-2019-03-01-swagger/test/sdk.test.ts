import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RUN_COMMANDS_PATH,
  RUN_COMMAND_PATH,
  SDK_ENDPOINTS,
  VMSS_VM_RUN_COMMAND_PATH,
  VM_RUN_COMMAND_PATH,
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

const SUBSCRIPTION_ID = "24fb23e3-6ba3-41f0-9b6e-e41131d5d61e";
const BASE = "https://management.azure.com";
const LOCATION = "SoutheastAsia";
const CONCRETE_LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Compute/locations/${LOCATION}/runCommands`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/RunPowerShellScript`;
const CONCRETE_VMSS_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachineScaleSets/vmss-1/virtualmachines/2/runCommand`;
const CONCRETE_VM_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1/runCommand`;

const LIST_RESULT: RunCommandListResult = {
  value: [
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      description: "Custom multiline PowerShell script should be defined in script property.",
      id: "RunPowerShellScript",
      label: "Executes a PowerShell script",
      osType: "Windows",
    },
  ],
};

const DOCUMENT: RunCommandDocument = {
  $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
  description: "Custom multiline PowerShell script should be defined in script property.",
  id: "RunPowerShellScript",
  label: "Executes a PowerShell script",
  osType: "Windows",
  parameters: [{ defaultValue: "value1", name: "arg1", type: "string", required: false }],
  script: ["param(", "    [string]$arg1", ")", "Write-Host This is a sample script with parameters $arg1"],
};

const RESULT: RunCommandResult = {
  value: [
    {
      code: "ComponentStatus/StdOut/succeeded",
      displayStatus: "Provisioning succeeded",
      level: "Info",
      message: "This is a sample script with parameters value1",
    },
  ],
};

const TARGET = { subscriptionId: SUBSCRIPTION_ID, location: LOCATION };
const INPUT = { commandId: "RunPowerShellScript", parameters: [{ name: "arg1", value: "value1" }] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${RUN_COMMANDS_PATH}`,
      `GET ${RUN_COMMAND_PATH}`,
      `POST ${VMSS_VM_RUN_COMMAND_PATH}`,
      `POST ${VM_RUN_COMMAND_PATH}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualMachineRunCommandsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachineRunCommandsList(TARGET);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("virtualMachineRunCommandsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.virtualMachineRunCommandsGet({
      ...TARGET,
      commandId: "Run PowerShell",
    });
    expect(result).toEqual(DOCUMENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/Run%20PowerShell`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("virtualMachineScaleSetVMsRunCommand posts JSON with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualMachineScaleSetVMsRunCommand({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg-1",
      vmScaleSetName: "vmss-1",
      instanceId: "2",
      body: INPUT,
    });
    expect(result).toEqual(RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(INPUT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_VMSS_PATH);
  });

  test("virtualMachinesRunCommand accepts a 202 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualMachinesRunCommand({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg-1",
      vmName: "vm-1",
      body: { commandId: "RunShellScript", script: ["echo hi"] },
    });
    expect(result).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_VM_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualMachineRunCommandsList(TARGET)).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualMachineRunCommandsGet({
      ...TARGET,
      commandId: "RunPowerShellScript",
    }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualMachineRunCommandsList(TARGET)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualMachineRunCommandsList(TARGET)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/runCommands")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(
      httpsClient.virtualMachineRunCommandsList({ ...TARGET, location: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      httpsClient.virtualMachineRunCommandsList({ subscriptionId: "", location: LOCATION })
    ).rejects.toThrow("Missing required path parameter");
    expect(() => httpsClient.buildPath("/runCommands/{commandId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    await expect(client.virtualMachineRunCommandsList(TARGET)).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.virtualMachineRunCommandsList(TARGET)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(1);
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
      client.virtualMachineRunCommandsList(TARGET, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${RUN_COMMANDS_PATH}`,
      `GET ${RUN_COMMAND_PATH}`,
      `POST ${VMSS_VM_RUN_COMMAND_PATH}`,
      `POST ${VM_RUN_COMMAND_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/runCommand")) return json(RESULT);
      if (url.pathname.endsWith("/RunPowerShellScript")) return json(DOCUMENT);
      return json(LIST_RESULT);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = (name: string) => tools.find((entry) => entry.name === name);
    const listTool = byName("virtual_machine_run_commands_list");
    const getTool = byName("virtual_machine_run_commands_get");
    const vmssTool = byName("virtual_machine_scale_set_vms_run_command");
    const vmTool = byName("virtual_machines_run_command");
    if (!listTool || !getTool || !vmssTool || !vmTool) {
      throw new Error("run command tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    const getResult = await getTool.handler({ ...TARGET, commandId: "RunPowerShellScript" });
    expect(getResult.content[0]?.text).toBe(JSON.stringify(DOCUMENT));
    const vmssResult = await vmssTool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg-1",
      vmScaleSetName: "vmss-1",
      instanceId: "2",
      body: INPUT,
    });
    expect(vmssResult.content[0]?.text).toBe(JSON.stringify(RESULT));
    const vmResult = await vmTool.handler({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg-1",
      vmName: "vm-1",
      body: INPUT,
    });
    expect(vmResult.content[0]?.text).toBe(JSON.stringify(RESULT));
    expect(calls).toHaveLength(4);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machine_run_commands_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machine_run_commands_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("virtual_machine_run_commands_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("virtual_machine_run_commands_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
