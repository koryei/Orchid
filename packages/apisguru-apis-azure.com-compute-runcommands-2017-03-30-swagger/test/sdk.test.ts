import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RunCommandsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RunCommandsGetInput,
  RunCommandsListInput,
  VirtualMachinesRunCommandInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const RUN_COMMAND_LIST = {
  value: [
    {
      $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
      description: "Configure the machine to enable remote powershell.",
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
  nextLink: "https://management.azure.com/next",
};

const RUN_COMMAND_DOCUMENT = {
  $schema: "http://schema.management.azure.com/schemas/2016-11-17/runcommands.json",
  description: "Executes a custom PowerShell script with optional parameters.",
  id: "PowerShellScript",
  label: "Executes a PowerShell script",
  osType: "Windows",
  parameters: [
    { name: "customScript", required: true, type: "string" },
    { name: "customParameters", required: false, type: "string" },
  ],
  script: ["param(", "  [string]$customScript", ")"],
};

const RUN_COMMAND_RESULT = {
  endTime: "2017-06-16T16:10:11.2897717-07:00",
  name: "289dbc84-3c84-4a86-9e40-bbd4d61edcaf",
  properties: {
    output: [{ code: "ComponentStatus/StdOut/succeeded", message: "value1 value2" }],
  },
  startTime: "2017-06-16T16:01:37.8958419-07:00",
  status: "Succeeded",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 3 Run Commands operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("runcommands_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands", {
        subscriptionId: "sub-1",
        location: "SoutheastAsia",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RunCommandsClient", () => {
  test("listRunCommands calls the runCommands endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" });

    expect(result?.value.length).toBe(2);
    expect(result?.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands");
    expect(url.searchParams.get("api-version")).toBe("2017-03-30");
  });

  test("getRunCommand returns the command document", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_DOCUMENT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRunCommand({
      subscriptionId: "sub-1",
      location: "SoutheastAsia",
      commandId: "PowerShellScript",
    });

    expect(result?.id).toBe("PowerShellScript");
    expect(result?.script?.length).toBe(3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Compute/locations/SoutheastAsia/runCommands/PowerShellScript"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-30");
  });

  test("runCommandOnVm POSTs the JSON body and returns the operation result", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      commandId: "PowerShellScript",
      parameters: [{ name: "customScript", value: "Write-Output 'hi'" }],
    };
    const result = await client.runCommandOnVm({
      subscriptionId: "sub-1",
      resourceGroupName: "crptestar98131",
      vmName: "vm3036",
      body,
    });

    expect(result?.status).toBe("Succeeded");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify(body));
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/crptestar98131/providers/Microsoft.Compute/virtualMachines/vm3036/runCommand"
    );
  });

  test("runCommandOnVm accepts a 202 Accepted response", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = new RunCommandsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.runCommandOnVm({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "ifconfig" },
    });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(RUN_COMMAND_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" });

    expect(result?.value.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRunCommand({ subscriptionId: "sub-1", location: "SoutheastAsia", commandId: "nope" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listRunCommands({ subscriptionId: "", location: "SoutheastAsia" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listRunCommands({ subscriptionId: "sub-1", location: "SoutheastAsia" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("runcommands_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "runcommands_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", location: "SoutheastAsia" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain("/locations/SoutheastAsia/runCommands");
  });

  test("runcommands_get handler returns the command document", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_DOCUMENT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "runcommands_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      location: "SoutheastAsia",
      commandId: "PowerShellScript",
    });
    expect(result).toEqual(RUN_COMMAND_DOCUMENT);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("virtualmachines_run_command handler sends the run command body", async () => {
    const mock = makeFetch([jsonResponse(RUN_COMMAND_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "virtualmachines_run_command");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { commandId: "PowerShellScript", script: ["Write-Output 'hi'"] },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(RUN_COMMAND_RESULT);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toContain("PowerShellScript");
  });

  test("virtualmachines_run_command handler rejects a body without commandId", async () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    const entry = tools.find((tool) => tool.name === "virtualmachines_run_command");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      vmName: "vm",
      body: { script: ["echo hi"] },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("Zod schemas", () => {
  test("RunCommandsListInput rejects unknown properties", () => {
    expect(RunCommandsListInput.safeParse({ subscriptionId: "s", location: "westus", unexpected: true }).success).toBe(
      false
    );
  });

  test("RunCommandsListInput rejects an empty subscription id", () => {
    expect(RunCommandsListInput.safeParse({ subscriptionId: "", location: "westus" }).success).toBe(false);
  });

  test("RunCommandsListInput rejects a location with unsafe characters", () => {
    expect(RunCommandsListInput.safeParse({ subscriptionId: "s", location: "west/us" }).success).toBe(false);
  });

  test("RunCommandsGetInput requires the commandId", () => {
    expect(RunCommandsGetInput.safeParse({ subscriptionId: "s", location: "westus" }).success).toBe(false);
    expect(RunCommandsGetInput.safeParse({ subscriptionId: "s", location: "westus", commandId: "ifconfig" }).success).toBe(
      true
    );
  });

  test("VirtualMachinesRunCommandInput requires the body", () => {
    expect(
      VirtualMachinesRunCommandInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", vmName: "vm" }).success
    ).toBe(false);
    expect(
      VirtualMachinesRunCommandInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        vmName: "vm",
        body: { commandId: "ifconfig" },
      }).success
    ).toBe(true);
  });
});
