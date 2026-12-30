import { requireStaff, listStaff } from "../../../lib/portal/dal";
import { query } from "../../../lib/portal/db";
import { timesheets, CYCLE_DAYS, type Cycle } from "../../../lib/portal/timesheets";
import { Flash } from "../../components";
import { PageHeader, Card, EmptyState, Pill, Field, StatGrid, Stat } from "../../ui";
import { SubmitButton, ConfirmSubmit } from "../../client-ui";
import { addPosition, updatePosition, deletePosition } from "../timesheet-actions";

const gbp = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
const day = (s: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));
const statusPill = (c: Cycle) =>
  c.status === "current" ? <Pill tone="brand">This cycle</Pill> : c.status === "paid-date-passed" ? <Pill tone="muted">Pay date passed</Pill> : <Pill>Upcoming</Pill>;

export default async function TimesheetsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireStaff(["admin"]);
  const [sheets, team, students, msg] = await Promise.all([
    timesheets(),
    listStaff(),
    query<{ family_id: number; family_name: string; child_id: number | null; child_name: string | null }>(
      `SELECT f.id AS family_id, f.name AS family_name, c.id AS child_id, c.name AS child_name
         FROM families f LEFT JOIN children c ON c.family_id = f.id ORDER BY f.name, c.name`,
    ),
    searchParams,
  ]);
  const tutors = team.filter((s) => s.active);
  const active = sheets.filter((s) => !s.ended_on);
  const nextPay = active.map((s) => s.current).sort((a, b) => a.payDate.localeCompare(b.payDate))[0];
  const dueThisCycle = active.reduce((n, s) => n + (s.current.status === "current" ? s.current.amount : 0), 0);

  return (
    <>
      <Flash {...msg} />
      <PageHeader
        title="Timesheets"
        description={`Tutor pay runs in ${CYCLE_DAYS}-day cycles from each position's start date. Completed subject lessons with that student are added automatically (consultations and strategy sessions are not). Each cycle is paid on the day it ends, then the next cycle starts.`}
        actions={<a href="#add-position" className="btn-primary">+ Add a position</a>}
      />

      <StatGrid>
        <Stat label="Active positions" value={active.length} />
        <Stat label="Owed for the current cycles" value={gbp(dueThisCycle)} hint="Completed lessons so far" />
        <Stat label="Next pay date" value={nextPay ? day(nextPay.payDate) : "None"} />
      </StatGrid>

      <div className="pt-grid">
        <div className="pt-main">
          {sheets.length === 0 ? (
            <Card><EmptyState title="No positions yet">Add a tutor, their student, the start date and pay per hour to start a timesheet.</EmptyState></Card>
          ) : (
            sheets.map((s) => (
              <Card
                key={s.id}
                title={`${s.staff_name} · ${s.child_name ?? s.family_name}`}
                description={`${s.child_name ? `${s.family_name} · ` : ""}Started ${day(s.start_date)} · ${gbp(Number(s.hourly_rate))} an hour${s.ended_on ? ` · Ended ${day(s.ended_on)}` : ""}`}
              >
                <p className="ui-card-desc">
                  <strong>Next payment: {gbp(s.current.amount)} on {day(s.current.payDate)}</strong> ({s.current.hours} hours, {s.current.lessons.length} completed {s.current.lessons.length === 1 ? "lesson" : "lessons"} from {day(s.current.from)} to {day(s.current.to)})
                </p>
                {s.cycles.map((c) => (
                  <details key={c.index} className="tp-change" open={c.status === "current"}>
                    <summary>
                      Cycle {c.index + 1}: {day(c.from)} to {day(c.to)} · pay {gbp(c.amount)} on {day(c.payDate)} {statusPill(c)}
                    </summary>
                    {c.lessons.length === 0 ? (
                      <p className="ui-card-desc">No completed lessons in this cycle yet.</p>
                    ) : (
                      <ul className="ui-rows">
                        {c.lessons.map((l) => (
                          <li key={l.id}>
                            <a href={`/portal/admin/sessions/${l.id}`} className="ui-row-link">
                              <span className="ui-row-main"><strong>{l.title}</strong><span>{day(l.date)} · {l.minutes} min</span></span>
                              <span>{gbp(l.amount)}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                ))}
                <details className="tp-change">
                  <summary>Change rate or end this position</summary>
                  <form action={updatePosition} className="pt-form">
                    <input type="hidden" name="id" value={s.id} />
                    <Field label="Pay per hour (£)" htmlFor={`rate-${s.id}`} hint="A new rate applies to every cycle shown, including past ones.">
                      <input id={`rate-${s.id}`} name="hourly_rate" type="number" min={0} step="0.01" defaultValue={s.hourly_rate} required />
                    </Field>
                    <Field label="Last day (optional)" htmlFor={`end-${s.id}`} hint="Lessons after this date are not counted.">
                      <input id={`end-${s.id}`} name="ended_on" type="date" defaultValue={s.ended_on ?? ""} />
                    </Field>
                    <SubmitButton className="btn-secondary ui-btn-sm">Save</SubmitButton>
                  </form>
                  <form action={deletePosition}>
                    <input type="hidden" name="id" value={s.id} />
                    <ConfirmSubmit message={`Remove this timesheet for ${s.staff_name}? Lessons are not deleted.`}>Remove position</ConfirmSubmit>
                  </form>
                </details>
              </Card>
            ))
          )}
        </div>

        <aside className="pt-side">
          <Card id="add-position" title="Add a position" description={`The first pay date is ${CYCLE_DAYS} days after the start date.`}>
            <form action={addPosition} className="pt-form">
              <Field label="Tutor" htmlFor="pos-tutor">
                <select id="pos-tutor" name="staff_id" required defaultValue="">
                  <option value="" disabled>Choose a tutor</option>
                  {tutors.map((t) => <option key={t.id} value={t.id}>{t.name}{t.role !== "tutor" ? ` (${t.role})` : ""}</option>)}
                </select>
              </Field>
              <Field label="Student (position)" htmlFor="pos-student" hint="Pick the child, or the whole family to count every child's lessons.">
                <select id="pos-student" name="student" required defaultValue="">
                  <option value="" disabled>Choose a student</option>
                  {students.map((r) =>
                    r.child_id ? (
                      <option key={`${r.family_id}:${r.child_id}`} value={`${r.family_id}:${r.child_id}`}>{r.child_name} ({r.family_name})</option>
                    ) : (
                      <option key={`${r.family_id}:`} value={`${r.family_id}:`}>{r.family_name} (no children added)</option>
                    ),
                  )}
                  {[...new Map(students.filter((r) => r.child_id).map((r) => [r.family_id, r.family_name])).entries()].map(([id, name]) => (
                    <option key={`${id}:all`} value={`${id}:`}>{name}: all children</option>
                  ))}
                </select>
              </Field>
              <Field label="Start date" htmlFor="pos-start">
                <input id="pos-start" name="start_date" type="date" required />
              </Field>
              <Field label="Pay per hour (£)" htmlFor="pos-rate">
                <input id="pos-rate" name="hourly_rate" type="number" min={0} step="0.01" required placeholder="e.g. 25" />
              </Field>
              <SubmitButton pendingText="Adding…">Add position</SubmitButton>
            </form>
          </Card>
        </aside>
      </div>
    </>
  );
}
