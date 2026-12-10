import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  isRunCommandAccepted,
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

const LIST_RESULT: RunCommandListResult = {
  value: [
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      description: "Configure the machine to enable remote PowerShell.",
      id: "EnableRemotePS",
      label: "Enable remote PowerShell",
      osType: "Windows",
    },
  ],
};

const DOCUMENT: RunCommandDocument = {
  $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
  description: "Executes a PowerShell script",
  id: "RunPowerShellScript",
  label: "Executes a PowerShell script",
  osType: "Windows",
  script: ["Write-Host hello"],
  parameters: [{ name: "arg1", type: "string", defaultValue: "value1" }],
};

const RUN_RESULT: RunCommandResult = {
  value: [
    {
      code: "ComponentStatus/StdOut/succeeded",
      displayStatus: "Provisioning succeeded",
      level: "Info",
      message: "hello world",
    },
  ],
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
  test("runCommandsList hits the list path with api-version", async () => {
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
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runCommandsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT));
    const client = createClient({ fetch });
    const result = await client.runCommandsGet({
      subscriptionId: "sub id",
      location: "SoutheastAsia",
      commandId: "RunPowerShellScript",
    });
    expect(result).toEqual(DOCUMENT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands/RunPowerShellScript"
    );
  });

  test("virtualMachinesRunCommand issues POST with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualMachinesRunCommand({
      subscriptionId: "sub",
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body: { commandId: "RunPowerShellScript", script: ["Get-Process"] },
    });
    expect(isRunCommandAccepted(result)).toBe(false);
    expect(result).toEqual(RUN_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      commandId: "RunPowerShellScript",
      script: ["Get-Process"],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/crptestar98131/providers/Microsoft.Compute/virtualMachines/vm3036/runCommand"
    );
  });

  test("virtualMachineScaleSetVmsRunCommand surfaces the 202 accepted poll target", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/1", "Retry-After": "3" },
        })
    );
    const client = new OrchidClient({ fetch });
    const outcome = await client.virtualMachineScaleSetVmsRunCommand({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmScaleSetName: "vmss",
      instanceId: "0",
      body: { commandId: "RunShellScript" },
    });
    expect(isRunCommandAccepted(outcome)).toBe(true);
    if (isRunCommandAccepted(outcome)) {
      expect(outcome.status).toBe(202);
      expect(outcome.location).toBe("https://management.azure.com/operations/1");
      expect(outcome.retryAfterSeconds).toBe(3);
    }
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss/virtualmachines/0/runCommand"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RUN_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const outcome = await client.virtualMachinesRunCommand({
      subscriptionId: "s",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "RunPowerShellScript" },
    });
    expect(isRunCommandAccepted(outcome)).toBe(false);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .runCommandsList({ subscriptionId: "s", location: "SoutheastAsia" })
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
    await expect(client.runCommandsList({ subscriptionId: "s", location: "SoutheastAsia" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.runCommandsList({ subscriptionId: "s", location: "SoutheastAsia" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects invalid locations, missing path params, bad protocols and empty commandId", async () => {
    const { fetch } = mockFetch(() => json(RUN_RESULT));
    const client = new OrchidClient({ baseUrl: "ftp://example.test", fetch });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Compute")).toThrow(
      "Unsupported protocol"
    );
    const unsafe = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test", fetch });
    expect(() => unsafe.buildUrl("/subscriptions/x")).toThrow("SSRF blocked");
    const relativeBase = new OrchidClient({ baseUrl: "https://management.azure.com", fetch });
    expect(() => relativeBase.buildUrl("//evil.test/subscriptions/x")).toThrow("SSRF blocked");
    await expect(client.runCommandsList({ subscriptionId: "s", location: "bad/location" })).rejects.toThrow(
      "Invalid location"
    );
    const good = new OrchidClient({ fetch });
    await expect(good.runCommandsGet({ subscriptionId: "", location: "east", commandId: "c" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      good.virtualMachinesRunCommand({
        subscriptionId: "s",
        resourceGroupName: "rg",
        vmName: "vm",
        body: { commandId: "" },
      })
    ).rejects.toThrow("Missing required body field");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.runCommandsList({ subscriptionId: "s", location: "east" })).rejects.toThrow(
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
      client.runCommandsList({ subscriptionId: "s", location: "east" }, { signal: controller.signal })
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
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_run_commands_list");
    if (!tool) {
      throw new Error("virtual_machine_run_commands_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", location: "SoutheastAsia" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("virtual_machine_run_commands_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machine_run_commands_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machine_run_commands_get", {
      subscriptionId: "s",
      location: "SoutheastAsia",
      commandId: "RunPowerShellScript",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_machines_run_command returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RUN_RESULT)).fetch }));
    const ok = await server.callTool("virtual_machines_run_command", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "RunPowerShellScript", parameters: [{ name: "arg1", value: "value1" }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RUN_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("virtual_machine_scale_set_vms_run_command serializes the accepted poll target", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: "https://management.azure.com/op/2" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machine_scale_set_vms_run_command");
    if (!tool) {
      throw new Error("virtual_machine_scale_set_vms_run_command tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmScaleSetName: "vmss",
      instanceId: "1",
      body: { commandId: "RunShellScript" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 202,
      location: "https://management.azure.com/op/2",
      retryAfterSeconds: null,
    });
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects non-strict body input in the MCP schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RUN_RESULT)).fetch }));
    const bad = await server.callTool("virtual_machines_run_command", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "RunPowerShellScript", extra: true },
    });
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain("Invalid input");
  });
});
