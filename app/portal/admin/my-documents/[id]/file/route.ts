import { getViewer, staffDocumentFile } from "../../../../../lib/portal/dal";
import { logActivity } from "../../../../../lib/portal/audit";

// Downloads a team document. Only the team member it belongs to, or an admin, can open it.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  const staff = viewer?.staff;
  if (!staff) return new Response("Not found", { status: 404 });
  const id = Number((await params).id);
  const doc = Number.isInteger(id) ? await staffDocumentFile(id) : null;
  if (!doc || !(staff.role === "admin" || staff.id === doc.staff_id)) return new Response("Not found", { status: 404 });
  await logActivity({ kind: "staff", id: staff.id, name: staff.name, role: staff.role }, "staff_document.open", { detail: `Team document ${id}` });
  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `inline; filename="${doc.filename.replace(/["\r\n]/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
