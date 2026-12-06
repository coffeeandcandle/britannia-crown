import { requireStaff, staffDocuments } from "../../../lib/portal/dal";
import { PageHeader, Card, EmptyState } from "../../ui";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

export default async function MyDocumentsPage() {
  const { staff } = await requireStaff();
  const docs = await staffDocuments(staff.id);
  return (
    <>
      <PageHeader title="My documents" description="Contracts, policies and other files the admin team has shared with you. Only you and the admins can open them." />
      <Card>
        {docs.length === 0 ? (
          <EmptyState title="No documents yet">When the admin team shares a file with you, it will appear here.</EmptyState>
        ) : (
          <ul className="ui-rows">
            {docs.map((d) => (
              <li key={d.id}>
                <a href={`/portal/admin/my-documents/${d.id}/file`} target="_blank" rel="noopener noreferrer" className="ui-row-link">
                  <span className="ui-row-main">
                    <strong>{d.title}</strong>
                    <span>{d.note ? `${d.note} · ` : ""}{dateFmt.format(new Date(d.created_at))}{d.uploader ? ` · from ${d.uploader}` : ""}</span>
                  </span>
                  <span className="btn-secondary ui-btn-sm">Open</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
