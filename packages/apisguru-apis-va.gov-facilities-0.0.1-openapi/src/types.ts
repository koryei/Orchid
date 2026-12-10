/**
 * Typed data model for the VA Facilities API (v0.0.1).
 * Shapes mirror `components.schemas` of the published OpenAPI document.
 */

/** Street/mailing address of a facility. */
export interface Address {
  address_1?: string | null;
  address_2?: string | null;
  address_3?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}

/** Physical and mailing addresses associated with a facility. */
export interface Addresses {
  mailing?: Address | null;
  physical?: Address | null;
}

/** A single JSON:API style error entry. */
export interface ErrorMessage {
  code?: string;
  detail?: string;
  status?: string;
  title?: string;
}

/** Error envelope returned for 4xx responses. */
export interface ApiErrorBody {
  errors: ErrorMessage[];
}

/** General error envelope (authorization / bad request failures). */
export interface GenericError {
  message: string;
}

/** Phone number for scheduling an appointment for a service. */
export interface AppointmentPhoneNumber {
  extension?: string | null;
  label?: string | null;
  number?: string | null;
  type?: string | null;
}

/** Address of a service location. */
export interface DetailedServiceAddress {
  address_line1?: string | null;
  address_line2?: string | null;
  building_name_number?: string | null;
  city?: string | null;
  clinic_name?: string | null;
  country_code?: string | null;
  state?: string | null;
  wing_floor_or_room_number?: string | null;
  zip_code?: string | null;
}

/** Email contact information for a facility service. */
export interface DetailedServiceEmailContact {
  email_address?: string | null;
  email_label?: string | null;
}

/** Standard hours of operation for a service. */
export interface DetailedServiceHours {
  Friday?: string | null;
  Monday?: string | null;
  Saturday?: string | null;
  Sunday?: string | null;
  Thursday?: string | null;
  Tuesday?: string | null;
  Wednesday?: string | null;
}

/** A location offering a service. */
export interface DetailedServiceLocation {
  additional_hours_info?: string | null;
  appointment_phones?: AppointmentPhoneNumber[] | null;
  email_contacts?: DetailedServiceEmailContact[] | null;
  facility_service_hours?: DetailedServiceHours | null;
  service_location_address?: DetailedServiceAddress | null;
}

/** Detailed information about one facility service. */
export interface DetailedService {
  appointment_leadin?: string | null;
  appointment_phones?: AppointmentPhoneNumber[] | null;
  description_facility?: string | null;
  name?: string | null;
  online_scheduling_available?: string | null;
  path?: string | null;
  referral_required?: string | null;
  service_id: string;
  service_locations?: DetailedServiceLocation[] | null;
  walk_ins_accepted?: string | null;
}

/** Distance from a queried location to a facility, in miles. */
export interface Distance {
  distance: number;
  id: string;
}

/** Pagination metadata for a paginated response. */
export interface Pagination {
  current_page: number;
  per_page: number;
  total_entries: number;
  total_pages: number;
}

/** Metadata attached to a facilities response. */
export interface FacilitiesMetadata {
  distances?: Distance[];
  pagination: Pagination;
}

/** JSON:API pagination links. */
export interface PageLinks {
  first?: string | null;
  last?: string | null;
  next?: string | null;
  prev?: string | null;
  related?: string | null;
  self: string;
}

/** Standard hours of operation of a facility. */
export interface Hours {
  friday?: string | null;
  monday?: string | null;
  saturday?: string | null;
  sunday?: string | null;
  thursday?: string | null;
  tuesday?: string | null;
  wednesday?: string | null;
}

/** Supplemental status detail for a facility. */
export interface SupplementalStatus {
  id: string;
  label: string;
}

/** Current operating status of a facility. */
export interface OperatingStatus {
  additional_info?: string | null;
  code: "NORMAL" | "NOTICE" | "LIMITED" | "CLOSED";
  supplemental_status?: SupplementalStatus[] | null;
}

/** All telephone contact numbers for a facility. */
export interface Phone {
  after_hours?: string | null;
  enrollment_coordinator?: string | null;
  fax?: string | null;
  health_connect?: string | null;
  main?: string | null;
  mental_health_clinic?: string | null;
  patient_advocate?: string | null;
  pharmacy?: string | null;
}

/** Veteran-reported satisfaction scores for health services. */
export interface PatientSatisfaction {
  primary_care_routine?: number | null;
  primary_care_urgent?: number | null;
  specialty_care_routine?: number | null;
  specialty_care_urgent?: number | null;
}

/** Satisfaction scores for a facility. */
export interface Satisfaction {
  effective_date?: string | null;
  health?: PatientSatisfaction | null;
}

/** Expected wait times for one health service. */
export interface PatientWaitTime {
  established?: number | null;
  new?: number | null;
  service:
    | "Audiology"
    | "Cardiology"
    | "CaregiverSupport"
    | "Covid19Vaccine"
    | "DentalServices"
    | "Dermatology"
    | "EmergencyCare"
    | "Gastroenterology"
    | "Gynecology"
    | "MentalHealthCare"
    | "Ophthalmology"
    | "Optometry"
    | "Orthopedics"
    | "Nutrition"
    | "Podiatry"
    | "PrimaryCare"
    | "SpecialtyCare"
    | "UrgentCare"
    | "Urology"
    | "WomensHealth";
}

/** Wait times reported for a facility. */
export interface WaitTimes {
  effective_date?: string | null;
  health?: PatientWaitTime[] | null;
}

/** Services offered by a facility, grouped by category. */
export interface Services {
  benefits?: string[] | null;
  health?: string[] | null;
  last_updated?: string | null;
  other?: string[] | null;
}

/** Facility type discriminator used by the flat facility attributes. */
export type FacilityType = "va_benefits_facility" | "va_cemetery" | "va_health_facility" | "vet_center";

/** Details describing a facility (JSON:API `data[].attributes`). */
export interface FacilityAttributes {
  active_status?: "A" | "T" | null;
  address?: Addresses | null;
  classification?: string | null;
  detailed_services?: DetailedService[] | null;
  facility_type: FacilityType;
  hours?: Hours | null;
  lat: number;
  long: number;
  mobile?: boolean | null;
  name: string;
  operating_status: OperatingStatus;
  operational_hours_special_instructions?: string | null;
  phone?: Phone | null;
  satisfaction?: Satisfaction | null;
  services?: Services | null;
  time_zone?: string;
  visn?: string | null;
  wait_times?: WaitTimes | null;
  website?: string | null;
}

/** JSON:API representation of a facility. */
export interface Facility {
  attributes: FacilityAttributes;
  id: string;
  type: "va_facilities";
}

/** Paginated list of facilities. */
export interface FacilitiesResponse {
  data?: Facility[];
  links: PageLinks;
  meta: FacilitiesMetadata;
}

/** Response containing a single facility. */
export interface FacilityReadResponse {
  data: Facility;
}

/** Response containing all facility IDs. */
export interface FacilitiesIdsResponse {
  data?: string[];
}

/** Geometry describing a facility location. */
export interface Geometry {
  coordinates?: number[] | null;
  type: "Point";
}

/** GeoJSON properties block describing a facility. */
export interface Properties {
  active_status?: "A" | "T" | null;
  address?: Addresses | null;
  classification?: string | null;
  detailed_services?: DetailedService[] | null;
  facility_type: FacilityType;
  hours?: Hours | null;
  id: string;
  mobile?: boolean | null;
  name: string;
  operating_status: OperatingStatus;
  operational_hours_special_instructions?: string | null;
  phone?: Phone | null;
  satisfaction?: Satisfaction | null;
  services?: Services | null;
  time_zone?: string;
  visn?: string | null;
  wait_times?: WaitTimes | null;
  website?: string | null;
}

/** A single GeoJSON Feature describing a facility. */
export interface GeoFacility {
  geometry: Geometry;
  properties: Properties;
  type: "Feature";
}

/** GeoJSON FeatureCollection of facilities. */
export interface GeoFacilitiesResponse {
  features?: GeoFacility[];
  type: "FeatureCollection";
}

/** GeoJSON Feature for a single facility. */
export interface GeoFacilityReadResponse {
  geometry: Geometry;
  properties: Properties;
  type: "Feature";
}

/** Metadata attached to a nearby-facilities response. */
export interface Meta {
  band_version?: string | null;
}

/** Drive-time attributes for a nearby facility. */
export interface NearbyAttributes {
  max_time: number;
  min_time: number;
}

/** A nearby facility with drive-time bands. */
export interface Nearby {
  attributes: NearbyAttributes;
  id: string;
  type: "nearby_facility";
}

/** Response describing facilities reachable within a drive time. */
export interface NearbyResponse {
  data?: Nearby[];
  meta?: Meta | null;
}

/** Facility type filter accepted by the query endpoints. */
export type FacilityTypeFilter = "health" | "cemetery" | "benefits" | "vet_center";

/** File format accepted by the bulk download endpoint. */
export type BulkDownloadFormat = "application/geo+json" | "application/vnd.geo+json" | "text/csv";

/** Drive-time band in minutes accepted by the nearby endpoint. */
export type DriveTime = 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90;
