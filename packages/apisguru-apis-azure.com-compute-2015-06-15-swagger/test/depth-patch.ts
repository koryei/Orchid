import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, toolName } from "../src/mcp";

describe("tool naming", () => {
  test("operationIds become snake_case tool names", () => {
    expect(toolName("VirtualMachines_List")).toBe("virtual_machines_list");
    expect(toolName("VirtualMachineScaleSetVMs_List")).toBe("virtual_machine_scale_set_vms_list");
    expect(toolName("VirtualMachineScaleSets_ListAll")).toBe("virtual_machine_scale_sets_list_all");
  });

  test("every tool name is lowercase snake_case", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(tool.name.toLowerCase());
      expect(tool.name).not.toContain(" ");
    }
  });
});
