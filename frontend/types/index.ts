
export interface Employee {
  _id: string;
  employeeId?: string;
  name: string;
  email: string;
  phone?: string;
  status?: string;
  brand?: string | Brand;
  process?: string | Process;
  pod?: string | Pod;
  createdAt?: string;
}

export interface Brand {
  _id: string;
  name: string;
  description?: string;
  status?: string;
}

export interface Process {
  _id: string;
  name: string;
  description?: string;
  brand?: string | Brand;
  status?: string;
}

export interface Pod {
  _id: string;
  name: string;
  description?: string;
  process?: string | Process;
  brand?: string | Brand;
  status?: string;
}

export interface Assignment {
  _id: string;
  employee: string | Employee;
  brand: string | Brand;
  process: string | Process;
  pod: string | Pod;
  startDate?: string;
  endDate?: string;
  shift?: string;
  status?: string;
}

export interface Leave {
  _id: string;
  employee: string | Employee;
  startDate: string;
  endDate: string;
  type: string;
  reason?: string;
  status: "Pending" | "Approved" | "Rejected";
}

export interface WorkingRule {
  _id: string;
  name?: string;
  brand?: string | Brand;
  process?: string | Process;
  pod?: string | Pod;
  workingDays?: string[];
  weeklyOffs?: string[];
  minimumStaff?: number;
  startTime?: string;
  endTime?: string;
  operatingDays?: string[];
}

export interface RosterEntry {
  _id?: string;
  employee: string | Employee;
  date: string;
  shift?: string;
  status?: string;
  assignment?: string | Assignment;
  notes?: string;
}

export interface Conflict {
  type?: string;
  severity?: "critical" | "warning" | "info";
  message: string;
  employee?: string | Employee;
  date?: string;
}

export interface Roster {
  _id: string;
  month: string;
  entries: RosterEntry[];
  status?: string;
  conflicts?: Conflict[];
  createdAt?: string;
}

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
}
export interface Assignment {
  _id: string;
  employee: string | Employee;
  brand: string | Brand;
  process: string | Process;
  pod: string | Pod;
  effectiveFrom: string;
  effectiveTo?: string;
  shift?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}