/** camelCase SDK method name that implements an `operationId`. */
export function methodName<Ops extends string>(operationId: Ops): Uncapitalize<Ops> {
  return `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}` as Uncapitalize<Ops>;
}
