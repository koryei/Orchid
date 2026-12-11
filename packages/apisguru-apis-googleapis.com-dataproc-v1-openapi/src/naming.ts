const PATH_PARAM = /\{(\w+)\}/g;

/** Turns `dataproc.projects.regions.jobs.submit` into `projectsRegionsJobsSubmit`. */
export function operationKey(operationId: string): string {
  const segments = operationId.split(".").slice(1);
  return segments
    .map((segment, index) => (index === 0 ? segment : segment.charAt(0).toUpperCase() + segment.slice(1)))
    .join("");
}

/** Extracts the `{name}` placeholders of an OpenAPI path in order of appearance. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}
