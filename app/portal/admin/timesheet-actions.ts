"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query, queryOne } from "../../lib/portal/db";
import { requireStaff } from "../../lib/portal/dal";
import { logActivity } from "../../lib/portal/audit";

const back = (msg: Record<string, string>): never => redirect(`/portal/admin/timesheets?${new URLSearchParams(msg)}`);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function addPosition(fd: FormData) {
  const { staff } = await requireStaff(["admin"]);
  const staffId = Number(fd.get("staff_id"));
  const [familyId, childId] = String(fd.get("student") ?? "").split(":").map((x) => (x ? Number(x) : null));
  const start = String(fd.get("start_date") ?? "");
  const rate = Number(String(fd.get("hourly_rate") ?? "").replace(/[£,\s]/g, ""));
  if (!Number.isInteger(staffId) || !familyId) back({ error: "Choose a tutor and a student." });
  if (!DATE.test(start)) back({ error: "Choose a start date." });
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000) back({ error: "Enter the pay per hour in pounds, for example 25." });
  const ok = await queryOne<{ id: number }>(
    "SELECT f.id FROM families f WHERE f.id = $1 AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM children c WHERE c.id = $2 AND c.family_id = f.id))",
    [familyId, childId],
  );
  if (!ok) back({ error: "That student wasn't found." });
  await query("INSERT INTO tutor_positions (staff_id, family_id, child_id, start_date, hourly_rate) VALUES ($1, $2, $3, $4, $5)", [staffId, familyId, childId, start, rate]);
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "timesheet.position_add", { familyId, detail: `Tutor ${staffId}, from ${start}, £${rate}/hour` });
  revalidatePath("/portal/admin/timesheets");
  back({ ok: "Position added to the timesheets." });
}

export async function updatePosition(fd: FormData) {
  const { staff } = await requireStaff(["admin"]);
  const id = Number(fd.get("id"));
  const rate = Number(String(fd.get("hourly_rate") ?? "").replace(/[£,\s]/g, ""));
  const ended = String(fd.get("ended_on") ?? "");
  if (!Number.isInteger(id)) back({ error: "That position wasn't found." });
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000) back({ error: "Enter the pay per hour in pounds." });
  if (ended && !DATE.test(ended)) back({ error: "Choose a valid end date." });
  await query("UPDATE tutor_positions SET hourly_rate = $1, ended_on = $2 WHERE id = $3", [rate, ended || null, id]);
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "timesheet.position_update", { detail: `Position ${id}: £${rate}/hour${ended ? `, ended ${ended}` : ""}` });
  revalidatePath("/portal/admin/timesheets");
  back({ ok: "Position updated." });
}

export async function deletePosition(fd: FormData) {
  const { staff } = await requireStaff(["admin"]);
  const id = Number(fd.get("id"));
  if (Number.isInteger(id)) await query("DELETE FROM tutor_positions WHERE id = $1", [id]);
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "timesheet.position_delete", { detail: `Position ${id}` });
  revalidatePath("/portal/admin/timesheets");
  back({ ok: "Position removed. Lessons are not affected." });
}
