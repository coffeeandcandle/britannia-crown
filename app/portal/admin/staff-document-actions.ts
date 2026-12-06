"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query, queryOne } from "../../lib/portal/db";
import { requireStaff } from "../../lib/portal/dal";
import { sendEmail } from "../../lib/email";
import { SITE_URL } from "../../lib/site";
import { logActivity } from "../../lib/portal/audit";
import { MAX_BYTES, TYPES, looksRight } from "../../lib/portal/files";

// Admins upload documents for a team member (contracts, policies, guides). Only that person and admins can open them.
function back(staffId: number, msg: { ok?: string; error?: string }): never {
  redirect(`/portal/admin/team/${staffId}?${new URLSearchParams(msg as Record<string, string>).toString()}#documents`);
}

export async function uploadStaffDocument(fd: FormData) {
  const { staff } = await requireStaff(["admin"]);
  const staffId = Number(fd.get("staff_id"));
  if (!Number.isInteger(staffId) || staffId < 1) redirect("/portal/admin/staff");
  const person = await queryOne<{ name: string; email: string }>("SELECT name, email FROM staff WHERE id = $1", [staffId]);
  if (!person) redirect("/portal/admin/staff");

  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) back(staffId, { error: "Please choose a file." });
  const f = file as File;
  const ext = (f.name.split(".").pop() ?? "").toLowerCase();
  const mime = TYPES[ext];
  if (!mime) back(staffId, { error: "That file type isn't supported. Use PDF, Word, Excel, PowerPoint, images or text files." });
  if (f.size > MAX_BYTES) back(staffId, { error: "That file is over 4 MB. Please compress it or split it." });
  const bytes = Buffer.from(await f.arrayBuffer());
  if (!looksRight(ext, bytes)) back(staffId, { error: "That file doesn't look like a valid " + ext.toUpperCase() + "." });

  const title = String(fd.get("title") ?? "").trim().slice(0, 150) || f.name.replace(/\.[^.]+$/, "").slice(0, 150);
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  const filename = f.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120);

  await query(
    "INSERT INTO staff_documents (staff_id, title, note, filename, mime, size, data, uploaded_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [staffId, title, note, filename, mime, f.size, bytes, staff.id],
  );
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "staff_document.upload", { detail: `${title} for ${person.name}` });
  if (fd.get("notify") === "on") {
    try {
      await sendEmail({
        to: [person.email],
        subject: "A new document is ready | Britannia Crown",
        text: `Hello ${person.name.split(" ")[0]},\n\nWe have added a new document for you: ${title}.\n\nYou can open it under My documents in the team portal:\n${SITE_URL}/portal/admin/my-documents\n\nBritannia Crown`,
      });
    } catch (error) {
      console.error("Team document email not sent (the document is saved)", error);
    }
  }
  revalidatePath("/portal/admin", "layout");
  back(staffId, { ok: `${title} uploaded.` });
}

export async function deleteStaffDocument(fd: FormData) {
  const { staff } = await requireStaff(["admin"]);
  const id = Number(fd.get("id"));
  const row = Number.isInteger(id) ? await queryOne<{ staff_id: number; title: string }>("DELETE FROM staff_documents WHERE id = $1 RETURNING staff_id, title", [id]) : null;
  revalidatePath("/portal/admin", "layout");
  if (!row) redirect("/portal/admin/staff");
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "staff_document.delete", { detail: row.title });
  back(row.staff_id, { ok: "Document deleted." });
}
