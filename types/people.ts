import type { ElementType } from "react";

export type AttendanceStatus = "present" | "late" | "leave" | "absent" | "pending";

export type AttendanceRecord = {
  id: number;
  name: string;
  checkIn: Date | null;
  checkOut: Date | null;
  status: AttendanceStatus;
  hours: number;
  avatar: string;
  leaveType?: string;
};

export type LeaveStatus = "pending" | "approved" | "rejected";

export type LeaveRequest = {
  id: number;
  employeeId: number;
  employeeName: string;
  avatar: string;
  type: string;
  startDate: Date;
  endDate: Date;
  days: number;
  status: LeaveStatus;
  reason?: string;
  appliedDate: Date;
};

export type LeaveBalance = {
  type: string;
  total: number;
  used: number;
  remaining: number;
  icon: ElementType;
  color: string;
};

export type UpcomingTeamLeave = {
  name: string;
  type: string;
  date: Date;
  days?: number;
  avatar: string;
};

export type HolidayType = "Public Holiday" | "Company Holiday" | "Optional Holiday";

export type Holiday = {
  id: number;
  name: string;
  date: Date;
  type: HolidayType;
  description?: string;
  isRecurring?: boolean;
};

export type HolidaySummary = {
  name: string;
  date: Date;
  type: HolidayType;
};

export type LeaveRequestSummary = {
  id: number;
  name: string;
  type: string;
  startDate: Date;
  endDate: Date;
  days: number;
  status: "approved" | "pending";
  avatar: string;
};

export type WeeklyStat = {
  day: string;
  present: number;
  absent: number;
  leave: number;
};
