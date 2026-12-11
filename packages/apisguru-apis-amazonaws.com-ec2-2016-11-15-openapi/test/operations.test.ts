import { describe, expect, test } from "bun:test";
import { ACTION_NAMES, OPERATIONS, findOperation } from "../src/index";

describe("OPERATIONS", () => {
  test("has one entry per action, sorted and unique", () => {
    expect(OPERATIONS).toHaveLength(ACTION_NAMES.length);
    const names = OPERATIONS.map((operation) => operation.action);
    expect(new Set(names).size).toBe(names.length);
    expect([...names].sort((a, b) => a.localeCompare(b))).toEqual(names);
  });

  test("parameter kinds come from the OpenAPI schema types", () => {
    const runInstances = findOperation("RunInstances");
    expect(runInstances?.params.find((p) => p.name === "MinCount")).toEqual({
      name: "MinCount",
      kind: "integer",
      required: true,
    });
    expect(runInstances?.params.find((p) => p.name === "DryRun")?.kind).toBe("boolean");
    expect(runInstances?.params.find((p) => p.name === "ImageId")?.kind).toBe("string");
    expect(runInstances?.params.find((p) => p.name === "SecurityGroupId")?.kind).toBe("strings");
    expect(runInstances?.params.find((p) => p.name === "Monitoring")?.kind).toBe("object");
  });
});
