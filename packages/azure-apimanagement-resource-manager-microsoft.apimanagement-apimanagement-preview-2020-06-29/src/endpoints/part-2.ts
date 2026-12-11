import { API_ROOT } from "./root";
import type { EndpointRow } from "../types";

const API = `${API_ROOT}/apis/{apiId}`;

/** Endpoint rows for diagnostics, issues, issue comments and attachments. */
export const PART_2: readonly EndpointRow[] = [
  { method: "GET", path: `${API}/diagnostics`, operationId: "ApiDiagnostic_ListByService" },
  { method: "HEAD", path: `${API}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_GetEntityTag" },
  { method: "GET", path: `${API}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Get" },
  {
    method: "PUT",
    path: `${API}/diagnostics/{diagnosticId}`,
    operationId: "ApiDiagnostic_CreateOrUpdate",
  },
  { method: "PATCH", path: `${API}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Update" },
  { method: "DELETE", path: `${API}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Delete" },
  { method: "GET", path: `${API}/issues`, operationId: "ApiIssue_ListByService" },
  { method: "HEAD", path: `${API}/issues/{issueId}`, operationId: "ApiIssue_GetEntityTag" },
  { method: "GET", path: `${API}/issues/{issueId}`, operationId: "ApiIssue_Get" },
  { method: "PUT", path: `${API}/issues/{issueId}`, operationId: "ApiIssue_CreateOrUpdate" },
  { method: "PATCH", path: `${API}/issues/{issueId}`, operationId: "ApiIssue_Update" },
  { method: "DELETE", path: `${API}/issues/{issueId}`, operationId: "ApiIssue_Delete" },
  {
    method: "GET",
    path: `${API}/issues/{issueId}/comments`,
    operationId: "ApiIssueComment_ListByService",
  },
  {
    method: "HEAD",
    path: `${API}/issues/{issueId}/comments/{commentId}`,
    operationId: "ApiIssueComment_GetEntityTag",
  },
  {
    method: "GET",
    path: `${API}/issues/{issueId}/comments/{commentId}`,
    operationId: "ApiIssueComment_Get",
  },
  {
    method: "PUT",
    path: `${API}/issues/{issueId}/comments/{commentId}`,
    operationId: "ApiIssueComment_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${API}/issues/{issueId}/comments/{commentId}`,
    operationId: "ApiIssueComment_Delete",
  },
  {
    method: "GET",
    path: `${API}/issues/{issueId}/attachments`,
    operationId: "ApiIssueAttachment_ListByService",
  },
  {
    method: "HEAD",
    path: `${API}/issues/{issueId}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_GetEntityTag",
  },
  {
    method: "GET",
    path: `${API}/issues/{issueId}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_Get",
  },
  {
    method: "PUT",
    path: `${API}/issues/{issueId}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${API}/issues/{issueId}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_Delete",
  },
];
