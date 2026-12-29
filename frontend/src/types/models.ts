// ─── Enums (mirrors Prisma schema) ───────────────────────────────────────────

export type Role = 'SUPERADMIN' | 'ADMIN' | 'USER';
export type TeacherType = 'PGT' | 'TGT' | 'NTT';
export type SchoolType = 'K12' | 'COACHING' | 'COLLEGE' | 'PRESCHOOL';
export type SubscriptionPlan = 'FREE_TRIAL' | 'PRO';
export type NoticeAudience =
  | 'ALL_STUDENTS'
  | 'ALL_TEACHERS'
  | 'ALL_PARENTS'
  | 'SPECIFIC_CLASS'
  | 'SPECIFIC_SECTION'
  | 'EVERYONE';
export type StudentParentRelation = 'FATHER' | 'MOTHER' | 'GUARDIAN';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'SICK';
export type ExamType = 'UNIT_TEST' | 'MID_TERM' | 'FINAL' | 'PRACTICAL' | 'ASSIGNMENT';
export type PaymentMode = 'CASH' | 'ONLINE' | 'CHEQUE' | 'DD';
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';
export type EventAudience = 'ALL' | 'TEACHERS' | 'STUDENTS' | 'PARENTS';

// ─── Core Entities ────────────────────────────────────────────────────────────

export interface Address {
  id: number;
  street?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  is_primary: boolean;
}

export interface User {
  id: number;
  title?: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  email: string;
  country_code: string;
  mobile_number: string;
  role: Role;
  is_deleted: boolean;
  created_at: string;
}

export interface School {
  id: number;
  name: string;
  code: string;
  school_type: SchoolType;
  subscription_plan: SubscriptionPlan;
  is_active: boolean;
  email: string;
  mobile_number: string;
  establishment_year?: number;
  affiliation_board?: string;
  affiliation_number?: string;
  address?: Address;
  created_at: string;
  accent_color?: string;
}

export interface SchoolWithCounts extends School {
  _count: {
    students: number;
    teachers: number;
    classrooms: number;
    buses: number;
  };
}

export interface AppRole {
  id: number;
  name: string;
  is_system: boolean;
}

export interface SchoolMember {
  id: number;
  user_id: number;
  school_id: number;
  is_owner: boolean;
  is_active: boolean;
  created_at: string;
  user: Pick<User, 'id' | 'first_name' | 'last_name' | 'email' | 'country_code' | 'mobile_number'>;
  roles: { role: AppRole }[];
}

export interface PlatformStats {
  totalSchools: number;
  activeSchools: number;
  inactiveSchools: number;
  totalStudents: number;
  totalTeachers: number;
  schoolsByPlan: Record<string, number>;
}

export interface Classroom {
  id: number;
  school_id: number;
  name: string;
  section: string;
  room_number: string;
  academic_year: string;
  class_teacher_id: number;
  class_teacher?: Pick<Teacher, 'id' | 'first_name' | 'last_name'>;
  student_count?: number;
  is_deleted: boolean;
  created_at: string;
}

export interface Teacher {
  id: number;
  school_id: number;
  user_id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  type: TeacherType;
  department: string;
  qualification?: string;
  gender: Gender;
  joining_date?: string;
  is_deleted: boolean;
  created_at: string;
  user?: Pick<User, 'id' | 'first_name' | 'last_name' | 'email' | 'mobile_number'>;
  address?: Address;
}

export interface Student {
  id: number;
  school_id: number;
  classroom_id: number;
  admission_number: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  gender: Gender;
  date_of_birth: string;
  blood_group?: string;
  bus_id?: number;
  admission_date?: string;
  joining_date?: string;
  is_deleted: boolean;
  created_at: string;
  classroom?: Pick<Classroom, 'id' | 'name' | 'section'>;
  address?: Address;
}

export interface Parent {
  id: number;
  user_id?: number;
  name: string;
  occupation?: string;
  email?: string;
  mobile?: string;
  is_deleted: boolean;
}

export interface Subject {
  id: number;
  school_id: number;
  class_id: number;
  teacher_id?: number;
  passing_marks?: number;
  is_deleted: boolean;
  subject_catalog?: SubjectCatalog;
  teacher?: Pick<Teacher, 'id' | 'user'>;
}

export interface SubjectCatalog {
  id: number;
  name: string;
  code: string;
  is_deleted: boolean;
}

export interface Bus {
  id: number;
  school_id: number;
  vehicle_reg_number: string;
  capacity?: number;
  is_deleted: boolean;
}

export interface Route {
  id: number;
  school_id: number;
  starting_point: string;
  ending_point: string;
  route_distance?: number;
  is_deleted: boolean;
}

export interface BusStaff {
  id: number;
  school_id: number;
  user_id: number;
  bus_route_id?: number;
  license_number: string;
  is_deleted: boolean;
  user: Pick<User, 'id' | 'first_name' | 'last_name' | 'mobile_number'>;
}

export interface Notice {
  id: number;
  school_id: number;
  title: string;
  message: string;
  audience: NoticeAudience;
  classroom_id?: number;
  created_by: number;
  is_deleted: boolean;
  created_at: string;
}

// ─── Academic ─────────────────────────────────────────────────────────────────

export interface Attendance {
  id: number;
  school_id: number;
  classroom_id: number;
  student_id: number;
  date: string;
  status: AttendanceStatus;
  created_at: string;
}

export interface Exam {
  id: number;
  school_id: number;
  classroom_id: number;
  subject_id: number;
  exam_type: ExamType;
  exam_date: string;
  total_marks: number;
  is_deleted: boolean;
}

export interface StudentMarks {
  id: number;
  subject_id: number;
  student_id: number;
  exam_id?: number;
  total_marks: number;
  marks_obtained: number;
  percentage: number;
}

// ─── Fee ──────────────────────────────────────────────────────────────────────

export interface FeeComponent {
  id: number;
  name: string;
  amount: number;
}

export interface FeeInstallment {
  id: number;
  installment_number: number;
  due_date: string;
  amount: number;
}

export interface FeeTemplate {
  id: number;
  school_id: number;
  name: string;
  academic_year: string;
  total_amount: number;
  components: FeeComponent[];
  installments: FeeInstallment[];
  is_deleted: boolean;
}

export interface FeeAssignment {
  id: number;
  school_id: number;
  student_id: number;
  template_id: number;
  academic_year: string;
  is_deleted: boolean;
}

export interface FeePayment {
  id: number;
  school_id: number;
  student_id: number;
  assignment_id: number;
  installment_id?: number;
  amount_paid: number;
  payment_mode: PaymentMode;
  payment_date: string;
  receipt_number?: string;
  recorded_by: number;
}

// ─── Events & Timetable ───────────────────────────────────────────────────────

export interface SchoolEvent {
  id: number;
  school_id: number;
  title: string;
  description?: string;
  start_date: string;
  end_date?: string;
  audience: EventAudience;
  classroom_id?: number;
  created_by: number;
  is_deleted: boolean;
  created_at: string;
}

export interface TimetablePeriod {
  id: number;
  timetable_id: number;
  period_number: number;
  start_time: string;
  end_time: string;
}

export interface TimetableEntry {
  id: number;
  timetable_id: number;
  period_id: number;
  day_of_week: DayOfWeek;
  subject_id: number;
  teacher_id: number;
  subject?: Pick<Subject, 'id' | 'subject_catalog'>;
  teacher?: Pick<Teacher, 'id' | 'user'>;
}

export interface Timetable {
  id: number;
  school_id: number;
  classroom_id: number;
  academic_year: string;
  is_active: boolean;
  periods: TimetablePeriod[];
  entries: TimetableEntry[];
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  schoolId?: number;
  schools: number[];
}

export interface SignInResponse {
  accessToken: string;
  user: AuthUser;
}

export interface RegisterResponse {
  userId: number;
}
