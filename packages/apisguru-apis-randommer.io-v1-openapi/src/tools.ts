export interface NamedTool {
  readonly name: string;
}

/** Look up a tool by name in a readonly tool list. */
export function findToolByName<T extends NamedTool>(
  tools: readonly T[],
  name: string
): T | undefined {
  return tools.find((tool) => tool.name === name);
}
