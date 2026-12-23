import { z } from "zod";
import type { EntityName } from "./types";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const weekdaySchema = z.number().int().min(0).max(6);

export const podSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, "Pod name is required"),
  lead_id: z.string().min(1).nullable().optional().default(null),
});

export const employeeSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, "Employee name is required"),
  pod_id: z.string().min(1, "Pod is required"),
  skills: z.array(z.string().trim().min(1)).default([]),
  shift_start: z.string().regex(timeRegex, "Use HH:MM format"),
  shift_end: z.string().regex(timeRegex, "Use HH:MM format"),
  daily_capacity_hours: z.coerce.number().min(1).max(16),
  offs_per_week: z.coerce.number().int().min(0).max(6),
  preferred_off_days: z.array(weekdaySchema).default([]),
  active: z.boolean().default(true),
});

export const brandSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, "Brand name is required"),
  pod_id: z.string().min(1, "Pod is required"),
  handover_notes: z.string().default(""),
  client_contact: z.string().default(""),
});

export const brandProcessSchema = z.object({
  id: z.string().min(1).optional(),
  brand_id: z.string().min(1, "Brand is required"),
  process: z.string().trim().min(1, "Process name is required"),
  working_weekdays: z
    .array(weekdaySchema)
    .min(1, "Select at least one working weekday"),
  works_public_holidays: z.boolean().default(false),
  window_start: z.string().regex(timeRegex, "Use HH:MM format"),
  window_end: z.string().regex(timeRegex, "Use HH:MM format"),
  min_staff: z.coerce.number().int().min(1),
  effort_hours_per_person: z.coerce.number().positive().max(12),
});

export const coverageOverrideSchema = z.object({
  id: z.string().min(1).optional(),
  brand_process_id: z.string().min(1, "Brand process is required"),
  date: z.string().regex(dateRegex, "Use YYYY-MM-DD format"),
  min_staff: z.coerce.number().int().min(0),
});

export const assignmentSchema = z.object({
  id: z.string().min(1).optional(),
  employee_id: z.string().min(1, "Employee is required"),
  brand_process_id: z.string().min(1, "Brand process is required"),
  role: z.enum(["primary", "backup"]),
  priority: z.coerce.number().int().min(1).default(1),
});

export const holidaySchema = z.object({
  id: z.string().min(1).optional(),
  date: z.string().regex(dateRegex, "Use YYYY-MM-DD format"),
  name: z.string().trim().min(1, "Holiday name is required"),
});

export const unavailabilitySchema = z
  .object({
    id: z.string().min(1).optional(),
    employee_id: z.string().min(1, "Employee is required"),
    weekday: weekdaySchema.nullable().optional().default(null),
    date: z.string().regex(dateRegex, "Use YYYY-MM-DD format").nullable().optional().default(null),
    note: z.string().default(""),
  })
  .refine((v) => v.weekday !== null || v.date !== null, {
    message: "Provide either a weekday or a specific date",
  });

export const leaveSchema = z.object({
  id: z.string().min(1).optional(),
  employee_id: z.string().min(1, "Employee is required"),
  date: z.string().regex(dateRegex, "Use YYYY-MM-DD format"),
  type: z.enum(["planned", "sick", "comp_off"]),
  status: z.enum(["pending", "approved", "rejected"]).default("pending"),
});

export const ENTITY_SCHEMAS: Record<EntityName, z.ZodTypeAny> = {
  pods: podSchema,
  employees: employeeSchema,
  brands: brandSchema,
  brand_processes: brandProcessSchema,
  coverage_overrides: coverageOverrideSchema,
  assignments: assignmentSchema,
  holidays: holidaySchema,
  unavailability: unavailabilitySchema,
  leaves: leaveSchema,
};

export const VALID_ENTITIES = new Set<EntityName>([
  "pods",
  "employees",
  "brands",
  "brand_processes",
  "coverage_overrides",
  "assignments",
  "holidays",
  "unavailability",
  "leaves",
]);

export function isValidEntityName(value: string): value is EntityName {
  return VALID_ENTITIES.has(value as EntityName);
}
