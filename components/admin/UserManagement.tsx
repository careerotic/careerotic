"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type User = {
  id: string; email: string | null; phone: string | null; created_at: string | null; updated_at: string | null;
  last_sign_in_at: string | null; email_confirmed_at: string | null; phone_confirmed_at: string | null;
  banned_until: string | null; role: string; providers: string[];
  user_metadata: { full_name: string | null; date_of_birth: string | null; phone_number: string | null; email_verified: boolean | null; phone_verified: boolean | null };
  activity?: { total_attempts: number; submitted_attempts: number; last_exam_at?: string | null; in_progress_attempts?: number; bookmarks?: number; reports?: number; answered_questions?: number };
};
type Attempt = { id: string; exam_id: string; status: string; started_at: string; submitted_at: string | null; last_activity_at: string; correct_marks_snapshot: number; negative_marks_snapshot: number; result_snapshot: unknown; exams: { title: string } | null; answer_count: number };
type Summary = { total: number; verified: number; suspended: number; active_30d: number };
const input = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const button = "inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
const outline = "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const card = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const date = (value?: string | null) => value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
const active = (user: User) => Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now());
const errorText = (value: unknown) => value instanceof Error ? value.message : "Something went wrong. Please try again.";

export default function UserManagement({ userId }: { userId?: string }) {
  const [users, setUsers] = useState<User[]>([]);
  const [summary, setSummary] = useState<Summary>({ total: 0, verified: 0, suspended: 0, active_30d: 0 });
  const [selected, setSelected] = useState<User | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [activity, setActivity] = useState<User["activity"]>({ total_attempts: 0, submitted_attempts: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [provider, setProvider] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [form, setForm] = useState({ full_name: "", date_of_birth: "", phone_number: "" });
  const [banDuration, setBanDuration] = useState("720h");

  const loadList = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ q: query, status, provider, sort, page: String(page), pageSize: String(pageSize) });
      const response = await fetch(\`/api/admin/users?\${params.toString()}\`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load users.");
      setUsers(data.users ?? []); setSummary(data.summary); setTotal(data.total ?? 0);
    } catch (e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }, [query, status, provider, sort, page, pageSize]);

  const loadDetail = useCallback(async () => {
    if (!userId) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(\`/api/admin/users?id=\${encodeURIComponent(userId)}\`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load user.");
      setSelected(data.user); setAttempts(data.attempts ?? []); setActivity(data.activity ?? {});
      setForm({
        full_name: data.user.user_metadata.full_name ?? "",
        date_of_birth: data.user.user_metadata.date_of_birth ?? "",
        phone_number: data.user.user_metadata.phone_number ?? "",
      });
    } catch (e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { if (userId) void loadDetail(); else void loadList(); }, [userId, loadDetail, loadList]);

  async function updateUser(action: "update_profile" | "suspend" | "restore") {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, action, ...form, ban_duration: banDuration }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update user.");
      setSelected(data.user);
      setNotice(action === "update_profile" ? "Profile updated." : action === "suspend" ? "User access suspended." : "User access restored.");
      if (action !== "update_profile") await loadDetail();
    } catch (e) { setError(errorText(e)); }
    finally { setSaving(false); }
  }

  function exportCsv() {
    const columns = ["Name", "Email", "Phone", "Date of birth", "Registered", "Last login", "Email verified", "Status", "Provider", "Exam attempts", "Submitted exams"];
    const quote = (value: unknown) => \`"\${String(value ?? "").replace(/"/g, '""')}"\`;
    const lines = [columns, ...users.map((user) => [
      user.user_metadata.full_name, user.email, user.user_metadata.phone_number ?? user.phone, user.user_metadata.date_of_birth,
      user.created_at, user.last_sign_in_at, user.email_confirmed_at ? "Yes" : "No", active(user) ? "Suspended" : "Active",
      user.providers.join(", "), user.activity?.total_attempts ?? 0, user.activity?.submitted_attempts ?? 0,
    ])].map((row) => row.map(quote).join(","));
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "careerotic-users.csv"; anchor.click(); URL.revokeObjectURL(url);
  }

  if (userId) {
    if (loading && !selected) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading user profile…</div>;
    if (!selected) return <section className={card + " p-6"}><p className="font-semibold text-slate-900">User details unavailable</p><p className="mt-2 text-sm text-red-600">{error}</p><Link href="/admin/users" className="mt-4 inline-flex text-sm font-semibold text-indigo-700">← Back to users</Link></section>;
    return <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><Link href="/admin/users" className="text-sm font-semibold text-indigo-700">← All users</Link><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">User profile</h1><p className="mt-1 text-sm text-slate-500">Registration, verification, security and learning activity.</p></div>
        <span className={\`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-bold \${active(selected) ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}\`}>{active(selected) ? "Suspended" : "Active"}</span>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <section className={card + " p-5"}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-lg font-bold text-slate-950">{selected.user_metadata.full_name || "Name not provided"}</h2><p className="mt-1 text-sm text-slate-500">{selected.email || "No email"} · {selected.id}</p></div><span className="text-xs text-slate-500">Role: {selected.role}</span></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[["Email", selected.email], ["Phone (Auth)", selected.phone], ["Phone (profile)", selected.user_metadata.phone_number], ["Date of birth", selected.user_metadata.date_of_birth], ["Registered", date(selected.created_at)], ["Last updated", date(selected.updated_at)], ["Last login", date(selected.last_sign_in_at)], ["Email verified", selected.email_confirmed_at ? date(selected.email_confirmed_at) : "No"], ["Phone verified", selected.phone_confirmed_at ? date(selected.phone_confirmed_at) : "No"], ["Provider", selected.providers.join(", ") || "—"], ["Suspended until", active(selected) ? date(selected.banned_until) : "Not suspended"]].map(([label, value]) => <div key={label}><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 break-words text-sm font-medium text-slate-800">{value || "—"}</p></div>)}
        </div>
      </section>
      <section className={card + " p-5"}>
        <h2 className="text-lg font-bold text-slate-950">Edit profile</h2><p className="mt-1 text-sm text-slate-500">Updates only the existing user metadata fields. Email and administrator role are protected.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-sm font-semibold">Full name<input className={input} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} maxLength={120}/></label><label className="space-y-1.5 text-sm font-semibold">Date of birth<input type="date" className={input} value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}/></label><label className="space-y-1.5 text-sm font-semibold">Phone number<input className={input} value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} maxLength={40}/></label></div>
        <button className={button + " mt-4"} disabled={saving} onClick={() => void updateUser("update_profile")}>{saving ? "Saving…" : "Save profile"}</button>
      </section>
      <section className={card + " p-5"}>
        <h2 className="text-lg font-bold text-slate-950">Account access</h2><p className="mt-1 text-sm text-slate-500">Suspension prevents the user from signing in. Administrator accounts and your own account cannot be changed here.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          {!active(selected) ? <><label className="flex-1 space-y-1.5 text-sm font-semibold">Suspension period<select className={input} value={banDuration} onChange={(e) => setBanDuration(e.target.value)}><option value="24h">24 hours</option><option value="168h">7 days</option><option value="720h">30 days</option><option value="876000h">Long-term (100 years)</option></select></label><button className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50" disabled={saving} onClick={() => { if (window.confirm("Suspend this user's access?")) void updateUser("suspend"); }}>Suspend user</button></> : <button className={button} disabled={saving} onClick={() => { if (window.confirm("Restore this user's access now?")) void updateUser("restore"); }}>Restore access</button>}
        </div>
      </section>
      <section className={card + " overflow-hidden"}>
        <div className="border-b border-slate-100 p-5"><h2 className="text-lg font-bold text-slate-950">Learning activity</h2><p className="mt-1 text-sm text-slate-500">Exam history and saved activity for this account.</p></div>
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-5">{[["Attempts", activity?.total_attempts ?? 0], ["Submitted", activity?.submitted_attempts ?? 0], ["In progress", activity?.in_progress_attempts ?? 0], ["Answered", activity?.answered_questions ?? 0], ["Bookmarks", activity?.bookmarks ?? 0], ["Reports", activity?.reports ?? 0]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-3"><p className="text-xl font-bold text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{label}</p></div>)}</div>
        {!attempts.length ? <p className="px-5 pb-6 text-sm text-slate-500">No exam attempts recorded for this user.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Exam","Status","Started","Submitted","Answers","Result snapshot"].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{attempts.map((attempt) => <tr key={attempt.id}><td className="px-4 py-3 font-semibold">{attempt.exams?.title ?? attempt.exam_id}</td><td className="px-4 py-3">{attempt.status}</td><td className="px-4 py-3">{date(attempt.started_at)}</td><td className="px-4 py-3">{date(attempt.submitted_at)}</td><td className="px-4 py-3">{attempt.answer_count}</td><td className="px-4 py-3"><details><summary className="cursor-pointer font-semibold text-indigo-700">View</summary><pre className="mt-2 max-w-sm overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs">{JSON.stringify(attempt.result_snapshot, null, 2)}</pre></details></td></tr>)}</tbody></table></div>}
      </section>
    </div>;
  }

  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="space-y-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600">Administration</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">User management</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Registered accounts, profile details, verification, security status and exam activity.</p></div><button className={outline} onClick={exportCsv} disabled={!users.length}>Export current page CSV ↓</button></div>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[["Registered users", summary.total], ["Email verified", summary.verified], ["Active in 30 days", summary.active_30d], ["Suspended", summary.suspended]].map(([label, value]) => <div key={String(label)} className={card + " p-4"}><p className="text-2xl font-bold tabular-nums text-slate-950">{value}</p><p className="mt-1 text-sm text-slate-500">{label}</p></div>)}</div>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className={card + " p-4"}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="sm:col-span-2"><span className="sr-only">Search users</span><input className={input} placeholder="Search name, email, phone or user ID…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}/></label>
        <select aria-label="Account status" className={input} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="all">All account statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="verified">Email verified</option><option value="unverified">Email unverified</option></select>
        <select aria-label="Sign-in provider" className={input} value={provider} onChange={(e) => { setProvider(e.target.value); setPage(1); }}><option value="all">All providers</option><option value="email">Email</option><option value="google">Google</option><option value="github">GitHub</option></select>
        <select aria-label="Sort users" className={input} value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest registered</option><option value="oldest">Oldest registered</option><option value="last_login">Latest login</option><option value="name">Name A–Z</option></select>
      </div>
    </section>
    <section className={card + " overflow-hidden"}>
      {loading ? <div className="p-8 text-sm text-slate-500">Loading registered users…</div> : !users.length ? <div className="p-12 text-center"><p className="font-semibold text-slate-800">No users found</p><p className="mt-1 text-sm text-slate-500">Try another search or filter.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["User","Contact","Registered","Last login","Exam activity","Status","Details"].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{users.map((user) => <tr key={user.id} className="hover:bg-slate-50/70"><td className="px-4 py-4"><p className="font-semibold text-slate-900">{user.user_metadata.full_name || "Name not provided"}</p><p className="mt-1 max-w-[210px] truncate text-xs text-slate-400">{user.id}</p></td><td className="px-4 py-4"><p>{user.email ?? "—"}</p><p className="mt-1 text-xs text-slate-500">{user.user_metadata.phone_number ?? user.phone ?? "No phone"}</p></td><td className="px-4 py-4 text-slate-600">{date(user.created_at)}</td><td className="px-4 py-4 text-slate-600">{date(user.last_sign_in_at)}</td><td className="px-4 py-4"><p>{user.activity?.total_attempts ?? 0} attempts</p><p className="mt-1 text-xs text-slate-500">{user.activity?.submitted_attempts ?? 0} submitted</p></td><td className="px-4 py-4"><div className="flex flex-col items-start gap-1"><span className={\`rounded-full px-2.5 py-1 text-xs font-semibold \${active(user) ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}\`}>{active(user) ? "Suspended" : "Active"}</span><span className="text-xs text-slate-500">{user.email_confirmed_at ? "Email verified" : "Unverified"}</span></div></td><td className="px-4 py-4"><Link href={\`/admin/users/\${user.id}\`} className="font-semibold text-indigo-700 hover:underline">View details →</Link></td></tr>)}</tbody></table></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500"><span>{total} users · Page {page} of {pages}</span><div className="flex gap-2"><button className={outline} disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button className={outline} disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next</button><button className={outline} disabled={loading} onClick={() => void (userId ? loadDetail() : loadList())}>Refresh</button></div></div>
    </section>
    <p className="text-xs leading-5 text-slate-400">For account security, password hashes, recovery tokens and authentication secrets are never displayed. Administrator accounts cannot be edited or suspended from this page.</p>
  </div>;
}
