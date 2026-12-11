/**
 * Field-by-field documentation of the shared CodeBuild type surface.
 *
 * The shapes themselves live in `@factory/core` (`codebuild-models.ts` and
 * `codebuild-requests.ts`); this table keeps the human-readable field notes of
 * the generated package without duplicating the declarations.
 */
export interface FieldDoc {
  readonly type: string;
  readonly fields: readonly string[];
}

/** Documented fields of the most-used CodeBuild shapes. */
export const FIELD_DOCS: Readonly<Record<string, FieldDoc>> = {
  Build: { type: "Build", fields: ["id", "arn", "projectName", "buildStatus", "currentPhase", "phases", "source", "artifacts", "environment", "serviceRole", "initiator"] },
  BuildBatch: { type: "BuildBatch", fields: ["id", "arn", "projectName", "buildBatchStatus", "currentPhase", "phases", "source", "artifacts", "environment", "initiator"] },
  Project: { type: "Project", fields: ["name", "arn", "description", "source", "artifacts", "environment", "serviceRole", "tags", "created", "lastModified", "webhook", "projectVisibility", "concurrentBuildLimit"] },
  ProjectSource: { type: "ProjectSource", fields: ["type", "location", "buildspec", "gitCloneDepth", "insecureSsl", "reportBuildStatus", "sourceIdentifier"] },
  ProjectArtifacts: { type: "ProjectArtifacts", fields: ["type", "location", "path", "name", "packaging", "namespaceType", "encryptionDisabled", "overrideArtifactName", "artifactIdentifier"] },
  ProjectEnvironment: { type: "ProjectEnvironment", fields: ["type", "image", "computeType", "environmentVariables", "privilegedMode", "certificate", "imagePullCredentialsType"] },
  ReportGroup: { type: "ReportGroup", fields: ["arn", "name", "type", "exportConfig", "created", "lastModified", "status"] },
  Report: { type: "Report", fields: ["arn", "type", "name", "reportGroupArn", "executionId", "status", "created", "expired", "truncated"] },
  CodeCoverage: { type: "CodeCoverage", fields: ["id", "reportARN", "filePath", "lineCoveragePercentage", "linesCovered", "linesMissed"] },
  TestCase: { type: "TestCase", fields: ["status", "durationInNanoSeconds", "message", "prefix", "name", "reportArn"] },
  Webhook: { type: "Webhook", fields: ["url", "payloadUrl", "branchFilter", "buildType"] },
  SourceCredentialsInfo: { type: "SourceCredentialsInfo", fields: ["arn", "serverType", "authType", "resourceArn"] },
};

/** Fields documented for `name`, or an empty list when the shape is free-form. */
export function documentedFields(name: string): readonly string[] {
  return FIELD_DOCS[name]?.fields ?? [];
}
