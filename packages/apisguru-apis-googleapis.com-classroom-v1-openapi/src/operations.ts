/**
 * Operation catalogue for the Google Classroom API (`v1`).
 *
 * Every `(METHOD, path)` pair of `specs/valid/apisguru-apis-googleapis.com-classroom-v1-openapi.json`
 * appears exactly once here and is consumed by both the zero-dependency SDK client
 * (`src/client.ts`) and the semantic MCP server (`src/mcp.ts`).
 */

/** HTTP verbs used by the Classroom API document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Value kind of a query parameter declared by an operation. */
export type QueryKind = "string" | "int" | "bool" | "list";

/** Compact query parameter declaration: `[name, kind]`, kind defaults to string. */
export type QueryParam = readonly [name: string, kind?: Exclude<QueryKind, "string">];

/** One OpenAPI operation. */
export interface OperationDef {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly query: readonly QueryParam[];
  readonly body?: string;
}

/** 100% of the operations defined by the Classroom OpenAPI document. */
export const OPERATIONS: readonly OperationDef[] = [
  {
    method: "GET",
    path: "/v1/courses",
    operationId: "classroom.courses.list",
    summary: "Lists courses the requesting user may view, filtered by the given arguments.",
    query: [
      ["courseStates", "list"],
      ["pageSize", "int"],
      ["pageToken"],
      ["studentId"],
      ["teacherId"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses",
    operationId: "classroom.courses.create",
    summary: "Creates a course owned by the user identified in ownerId.",
    query: [],
    body: "Course",
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/aliases",
    operationId: "classroom.courses.aliases.list",
    summary: "Lists the aliases of a course.",
    query: [
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/aliases",
    operationId: "classroom.courses.aliases.create",
    summary: "Creates an alias for a course.",
    query: [],
    body: "CourseAlias",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/aliases/{alias}",
    operationId: "classroom.courses.aliases.delete",
    summary: "Deletes an alias of a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/announcements",
    operationId: "classroom.courses.announcements.list",
    summary: "Lists announcements the requester may view in a course.",
    query: [
      ["announcementStates", "list"],
      ["orderBy"],
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/announcements",
    operationId: "classroom.courses.announcements.create",
    summary: "Creates an announcement in a course.",
    query: [],
    body: "Announcement",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/announcements/{id}",
    operationId: "classroom.courses.announcements.delete",
    summary: "Deletes an announcement.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/announcements/{id}",
    operationId: "classroom.courses.announcements.get",
    summary: "Returns one announcement.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{courseId}/announcements/{id}",
    operationId: "classroom.courses.announcements.patch",
    summary: "Updates one or more fields of an announcement.",
    query: [["updateMask"]],
    body: "Announcement",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/announcements/{id}:modifyAssignees",
    operationId: "classroom.courses.announcements.modifyAssignees",
    summary: "Modifies the assignee mode and options of an announcement.",
    query: [],
    body: "ModifyAnnouncementAssigneesRequest",
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWork",
    operationId: "classroom.courses.courseWork.list",
    summary: "Lists course work the requester may view in a course.",
    query: [
      ["courseWorkStates", "list"],
      ["orderBy"],
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork",
    operationId: "classroom.courses.courseWork.create",
    summary: "Creates course work in a course.",
    query: [],
    body: "CourseWork",
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions",
    operationId: "classroom.courses.courseWork.studentSubmissions.list",
    summary: "Lists student submissions for one course work item or for all of them.",
    query: [
      ["late"],
      ["pageSize", "int"],
      ["pageToken"],
      ["states", "list"],
      ["userId"],
    ],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}",
    operationId: "classroom.courses.courseWork.studentSubmissions.get",
    summary: "Returns one student submission.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}",
    operationId: "classroom.courses.courseWork.studentSubmissions.patch",
    summary: "Updates one or more fields of a student submission.",
    query: [["updateMask"]],
    body: "StudentSubmission",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:modifyAttachments",
    operationId: "classroom.courses.courseWork.studentSubmissions.modifyAttachments",
    summary: "Modifies the attachments of a student submission.",
    query: [],
    body: "ModifyAttachmentsRequest",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:reclaim",
    operationId: "classroom.courses.courseWork.studentSubmissions.reclaim",
    summary: "Reclaims a turned-in student submission on behalf of its owner.",
    query: [],
    body: "ReclaimStudentSubmissionRequest",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:return",
    operationId: "classroom.courses.courseWork.studentSubmissions.return",
    summary: "Returns a student submission to its owner.",
    query: [],
    body: "ReturnStudentSubmissionRequest",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:turnIn",
    operationId: "classroom.courses.courseWork.studentSubmissions.turnIn",
    summary: "Turns in a student submission.",
    query: [],
    body: "TurnInStudentSubmissionRequest",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/courseWork/{id}",
    operationId: "classroom.courses.courseWork.delete",
    summary: "Deletes a course work item.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWork/{id}",
    operationId: "classroom.courses.courseWork.get",
    summary: "Returns one course work item.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{courseId}/courseWork/{id}",
    operationId: "classroom.courses.courseWork.patch",
    summary: "Updates one or more fields of a course work item.",
    query: [["updateMask"]],
    body: "CourseWork",
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWork/{id}:modifyAssignees",
    operationId: "classroom.courses.courseWork.modifyAssignees",
    summary: "Modifies the assignee mode and options of course work.",
    query: [],
    body: "ModifyCourseWorkAssigneesRequest",
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWorkMaterials",
    operationId: "classroom.courses.courseWorkMaterials.list",
    summary: "Lists course work material the requester may view in a course.",
    query: [
      ["courseWorkMaterialStates", "list"],
      ["materialDriveId"],
      ["materialLink"],
      ["orderBy"],
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/courseWorkMaterials",
    operationId: "classroom.courses.courseWorkMaterials.create",
    summary: "Creates a course work material.",
    query: [],
    body: "CourseWorkMaterial",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/courseWorkMaterials/{id}",
    operationId: "classroom.courses.courseWorkMaterials.delete",
    summary: "Deletes a course work material.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/courseWorkMaterials/{id}",
    operationId: "classroom.courses.courseWorkMaterials.get",
    summary: "Returns one course work material.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{courseId}/courseWorkMaterials/{id}",
    operationId: "classroom.courses.courseWorkMaterials.patch",
    summary: "Updates one or more fields of a course work material.",
    query: [["updateMask"]],
    body: "CourseWorkMaterial",
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/students",
    operationId: "classroom.courses.students.list",
    summary: "Lists the students of a course.",
    query: [
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/students",
    operationId: "classroom.courses.students.create",
    summary: "Adds a user as a student of a course.",
    query: [["enrollmentCode"]],
    body: "Student",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/students/{userId}",
    operationId: "classroom.courses.students.delete",
    summary: "Deletes a student from a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/students/{userId}",
    operationId: "classroom.courses.students.get",
    summary: "Returns one student of a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/teachers",
    operationId: "classroom.courses.teachers.list",
    summary: "Lists the teachers of a course.",
    query: [
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/teachers",
    operationId: "classroom.courses.teachers.create",
    summary: "Adds a user as a teacher of a course.",
    query: [],
    body: "Teacher",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/teachers/{userId}",
    operationId: "classroom.courses.teachers.delete",
    summary: "Removes a teacher from a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/teachers/{userId}",
    operationId: "classroom.courses.teachers.get",
    summary: "Returns one teacher of a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/topics",
    operationId: "classroom.courses.topics.list",
    summary: "Lists the topics of a course.",
    query: [
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "POST",
    path: "/v1/courses/{courseId}/topics",
    operationId: "classroom.courses.topics.create",
    summary: "Creates a topic in a course.",
    query: [],
    body: "Topic",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{courseId}/topics/{id}",
    operationId: "classroom.courses.topics.delete",
    summary: "Deletes a topic.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{courseId}/topics/{id}",
    operationId: "classroom.courses.topics.get",
    summary: "Returns one topic.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{courseId}/topics/{id}",
    operationId: "classroom.courses.topics.patch",
    summary: "Updates one or more fields of a topic.",
    query: [["updateMask"]],
    body: "Topic",
  },
  {
    method: "DELETE",
    path: "/v1/courses/{id}",
    operationId: "classroom.courses.delete",
    summary: "Deletes a course.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/courses/{id}",
    operationId: "classroom.courses.get",
    summary: "Returns one course.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/courses/{id}",
    operationId: "classroom.courses.patch",
    summary: "Updates one or more fields of a course.",
    query: [["updateMask"]],
    body: "Course",
  },
  {
    method: "PUT",
    path: "/v1/courses/{id}",
    operationId: "classroom.courses.update",
    summary: "Updates a course.",
    query: [],
    body: "Course",
  },
  {
    method: "GET",
    path: "/v1/invitations",
    operationId: "classroom.invitations.list",
    summary: "Lists invitations matching the request.",
    query: [
      ["courseId"],
      ["pageSize", "int"],
      ["pageToken"],
      ["userId"],
    ],
  },
  {
    method: "POST",
    path: "/v1/invitations",
    operationId: "classroom.invitations.create",
    summary: "Creates an invitation.",
    query: [],
    body: "Invitation",
  },
  {
    method: "DELETE",
    path: "/v1/invitations/{id}",
    operationId: "classroom.invitations.delete",
    summary: "Deletes an invitation.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/invitations/{id}",
    operationId: "classroom.invitations.get",
    summary: "Returns one invitation.",
    query: [],
  },
  {
    method: "POST",
    path: "/v1/invitations/{id}:accept",
    operationId: "classroom.invitations.accept",
    summary: "Accepts an invitation for the requesting user.",
    query: [],
  },
  {
    method: "POST",
    path: "/v1/registrations",
    operationId: "classroom.registrations.create",
    summary: "Creates a registration so Classroom publishes feed notifications.",
    query: [],
    body: "Registration",
  },
  {
    method: "DELETE",
    path: "/v1/registrations/{registrationId}",
    operationId: "classroom.registrations.delete",
    summary: "Deletes a registration and stops its notifications.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/userProfiles/{studentId}/guardianInvitations",
    operationId: "classroom.userProfiles.guardianInvitations.list",
    summary: "Lists guardian invitations for a student.",
    query: [
      ["invitedEmailAddress"],
      ["pageSize", "int"],
      ["pageToken"],
      ["states", "list"],
    ],
  },
  {
    method: "POST",
    path: "/v1/userProfiles/{studentId}/guardianInvitations",
    operationId: "classroom.userProfiles.guardianInvitations.create",
    summary: "Creates a guardian invitation and emails the guardian.",
    query: [],
    body: "GuardianInvitation",
  },
  {
    method: "GET",
    path: "/v1/userProfiles/{studentId}/guardianInvitations/{invitationId}",
    operationId: "classroom.userProfiles.guardianInvitations.get",
    summary: "Returns one guardian invitation.",
    query: [],
  },
  {
    method: "PATCH",
    path: "/v1/userProfiles/{studentId}/guardianInvitations/{invitationId}",
    operationId: "classroom.userProfiles.guardianInvitations.patch",
    summary: "Modifies a guardian invitation.",
    query: [["updateMask"]],
    body: "GuardianInvitation",
  },
  {
    method: "GET",
    path: "/v1/userProfiles/{studentId}/guardians",
    operationId: "classroom.userProfiles.guardians.list",
    summary: "Lists the guardians of a student.",
    query: [
      ["invitedEmailAddress"],
      ["pageSize", "int"],
      ["pageToken"],
    ],
  },
  {
    method: "DELETE",
    path: "/v1/userProfiles/{studentId}/guardians/{guardianId}",
    operationId: "classroom.userProfiles.guardians.delete",
    summary: "Deletes a guardian.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/userProfiles/{studentId}/guardians/{guardianId}",
    operationId: "classroom.userProfiles.guardians.get",
    summary: "Returns one guardian.",
    query: [],
  },
  {
    method: "GET",
    path: "/v1/userProfiles/{userId}",
    operationId: "classroom.userProfiles.get",
    summary: "Returns a user profile.",
    query: [],
  },
];

/** Every operationId of the document as a literal union. */
export type OperationId = (typeof OPERATIONS)[number]["operationId"];

/** Names of the `{placeholder}` path parameters of a path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Look up an operation by its operationId. */
export function findOperation(operationId: string): OperationDef | undefined {
  return OPERATIONS.find((op) => op.operationId === operationId);
}
