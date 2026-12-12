/**
 * Domain wiring of the Azure Container Registry SDK: the management-plane path
 * vocabulary and the helpers that split a path template into its parameters.
 */

/** Subscription scope shared by every management-plane operation. */
export const SUB = "/subscriptions/{subscriptionId}";
/** Resource-group scope of the registry provider. */
export const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
/** Registry collection of one resource group. */
export const REG = `${RG}/providers/Microsoft.ContainerRegistry/registries`;
/** Base path of one container registry. */
export const REGISTRY_PATH = `${REG}/{registryName}`;
/** Provider-wide operations listing. */
export const OPERATIONS_PATH = "/providers/Microsoft.ContainerRegistry/operations";

const PLACEHOLDER = /\{([^}]+)\}/g;

/** Names of the `{placeholders}` of a template, in order. */
export function paramNames(template: string): readonly string[] {
  return [...template.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
}

/** Positional path parameters of a template, without the subscription id. */
export function positionalParams(template: string): readonly string[] {
  return paramNames(template).filter((name) => name !== "subscriptionId");
}

/** Splits a template into its positional parameters and its subscription flag. */
export function pathArgs(template: string): {
  positional: readonly string[];
  hasSubscription: boolean;
} {
  return {
    positional: positionalParams(template),
    hasSubscription: paramNames(template).includes("subscriptionId"),
  };
}
