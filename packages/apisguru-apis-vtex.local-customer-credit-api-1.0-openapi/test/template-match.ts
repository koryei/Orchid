/**
 * Helper matching a concrete request pathname back onto an OpenAPI path
 * template such as `/api/creditcontrol/accounts/{creditAccountId}`.
 */
export function matchesTemplate(pathname: string, template: string): boolean {
  const templateParts = template.split("/");
  const pathParts = pathname.split("/");
  if (templateParts.length !== pathParts.length) {
    return false;
  }
  return templateParts.every((part, index) => {
    if (part.startsWith("{") && part.endsWith("}")) {
      const value = pathParts[index] ?? "";
      return value.length > 0;
    }
    return part === pathParts[index];
  });
}
