/** camelCase operation name of an `operationId` (`Budgets_Get` -> `budgetsGet`). */
export function operationName(operationId: string): string {
  const [resource = "", action = ""] = operationId.split("_");
  return (
    resource.replace(/^./, (character) => character.toLowerCase()) +
    action.replace(/^./, (character) => character.toUpperCase())
  );
}
