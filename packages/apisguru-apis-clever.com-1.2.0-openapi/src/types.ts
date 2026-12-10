/**
 * Data model types for the Clever Data API (v1.2.0).
 */

/** A person's name. */
export interface Name {
  first?: string | null;
  middle?: string | null;
  last?: string | null;
}

/** A postal / geographic location. */
export interface Location {
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  lat?: string | null;
  lon?: string | null;
}

/** Login credentials associated with a user record. */
export interface Credentials {
  district_username?: string;
}

/** A school principal. */
export interface Principal {
  name?: string | null;
  email?: string | null;
}

/** A single grading term. */
export interface Term {
  name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

/** A Clever district. */
export interface District {
  id: string;
  name: string;
  mdr_number?: string | null;
}

/** Sync status of a district. */
export interface DistrictStatus {
  id: string;
  state: "running" | "pending" | "error" | "paused";
  sis_type: string;
  launch_date: string;
  last_sync?: string | null;
  pause_start?: string | null;
  pause_end?: string | null;
  instant_login?: boolean;
  error?: string;
}

/** A Clever school. */
export interface School {
  id: string;
  name: string;
  district: string;
  school_number: string;
  sis_id: string;
  created: string;
  last_modified: string;
  high_grade?: string | null;
  low_grade?: string | null;
  location?: Location;
  principal?: Principal;
  mdr_number?: string | null;
  nces_id?: string | null;
  phone?: string | null;
  state_id?: string | null;
}

/** A Clever section. */
export interface Section {
  id: string;
  name: string;
  district: string;
  school: string;
  sis_id: string;
  created: string;
  last_modified: string;
  subject: string;
  course_name?: string | null;
  course_description?: string | null;
  course_number?: string | null;
  grade?: string | null;
  period?: string | null;
  section_number?: string | null;
  students?: string[];
  teacher?: string | null;
  teachers?: string[];
  term?: Term;
}

/** A Clever student. */
export interface Student {
  id: string;
  district: string;
  school: string;
  sis_id: string;
  created: string;
  last_modified: string;
  name?: Name;
  location?: Location;
  credentials?: Credentials;
  dob?: string | null;
  ell_status?: string | null;
  email?: string | null;
  gender?: string | null;
  grade?: string | null;
  graduation_year?: string | null;
  hispanic_ethnicity?: string | null;
  race?: string | null;
  schools?: string[];
  state_id?: string | null;
  student_number?: string | null;
}

/** A Clever teacher. */
export interface Teacher {
  id: string;
  district: string;
  school: string;
  sis_id: string;
  created: string;
  last_modified: string;
  name?: Name;
  credentials?: Credentials;
  email?: string | null;
  schools?: string[];
  state_id?: string | null;
  teacher_number?: string | null;
  title?: string | null;
}

/** A student contact (guardian, emergency contact, ...). */
export interface StudentContact {
  id: string;
  district: string;
  student: string;
  type: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  phone_type?: string | null;
  relationship?: string | null;
  sis_id?: string | null;
}

/** A district administrator. */
export interface DistrictAdmin {
  id: string;
  district: string;
  email: string;
  name?: Name;
  title?: string | null;
}

/** A school administrator. */
export interface SchoolAdmin {
  id: string;
  district: string;
  email: string;
  staff_id: string;
  schools: string[];
  credentials?: Credentials;
  name?: Name;
  title?: string | null;
}

/** Envelope wrapping a single resource. */
export interface DataResponse<T> {
  data: T;
}

/** Envelope wrapping a collection of resources. */
export interface ListResponse<T> {
  data: T[];
}

/** Ethical API error payload. */
export interface ErrorBody {
  message?: string;
}

/** District admin single-resource response. */
export type DistrictAdminResponse = DataResponse<DistrictAdmin>;
/** District admin collection response. */
export type DistrictAdminsResponse = ListResponse<DistrictAdmin>;
/** District single-resource response. */
export type DistrictResponse = DataResponse<District>;
/** District collection response. */
export type DistrictsResponse = ListResponse<DistrictResponse>;
/** District status single-resource response. */
export type DistrictStatusResponse = DataResponse<DistrictStatus>;
/** District status collection response. */
export type DistrictStatusResponses = ListResponse<DistrictStatusResponse>;
/** Grade level collection response. */
export type GradeLevelsResponse = ListResponse<string>;
/** School single-resource response. */
export type SchoolResponse = DataResponse<School>;
/** School collection response. */
export type SchoolsResponse = ListResponse<SchoolResponse>;
/** School admin single-resource response. */
export type SchoolAdminResponse = DataResponse<SchoolAdmin>;
/** School admin collection response. */
export type SchoolAdminsResponse = ListResponse<SchoolAdminResponse>;
/** Section single-resource response. */
export type SectionResponse = DataResponse<Section>;
/** Section collection response. */
export type SectionsResponse = ListResponse<SectionResponse>;
/** Student single-resource response. */
export type StudentResponse = DataResponse<Student>;
/** Student collection response. */
export type StudentsResponse = ListResponse<StudentResponse>;
/** Student contact single-resource response. */
export type StudentContactResponse = DataResponse<StudentContact>;
/** Student contact collection response. */
export type StudentContactsResponse = ListResponse<StudentContactResponse>;
/** Contacts belonging directly to a student. */
export type StudentContactsForStudentResponse = ListResponse<StudentContact>;
/** Teacher single-resource response. */
export type TeacherResponse = DataResponse<Teacher>;
/** Teacher collection response. */
export type TeachersResponse = ListResponse<TeacherResponse>;
