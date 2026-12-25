"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { GuestAccessPrompt } from "@/components/auth/GuestAccessPrompt";

type Profile = { fullName: string; email: string; phoneNumber: string; dateOfBirth: string };
type Attempt = {
  id: string;
  status: string;
  started_at: string | null;
  submitted_at: string | null;
  exams: { title: string; slug: string | null } | { title: string; slug: string | null }[] | null;
};
type Activity = { attempts: number; completed: number; inProgress: number; bookmarks: number };

const emptyProfile: Profile = { fullName: "", email: "", phoneNumber: "", dateOfBirth: "" };
const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500";
const labelClass = "block text-sm font-semibold text-slate-700";

function localDate() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
function displayDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}
function initials(name: string, email: string) {
  const source = name.trim() || email.split("@")[0] || "C";
  return source.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "C";
}
function examFor(attempt: Attempt) {
  return Array.isArray(attempt.exams) ? attempt.exams[0] ?? null : attempt.exams;
}

export default function AccountPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [original, setOriginal] = useState<Profile>(emptyProfile);
  const [userMeta, setUserMeta] = useState({ createdAt: "", lastSignInAt: "", emailVerified: false });
  const [activity, setActivity] = useState<Activity>({ attempts: 0, completed: 0, inProgress: 0, bookmarks: 0 });
  const [recentAttempts, setRecentAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityError, setActivityError] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData.user;
      if (!user) { setSignedIn(false); return; }
      setSignedIn(true);
      const current: Profile = {
        fullName: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "",
        email: user.email ?? "",
        phoneNumber: typeof user.user_metadata?.phone_number === "string" ? user.user_metadata.phone_number : "",
        dateOfBirth: typeof user.user_metadata?.date_of_birth === "string" ? user.user_metadata.date_of_birth : "",
      };
      setProfile(current);
      setOriginal(current);
      setUserMeta({
        createdAt: user.created_at ?? "",
        lastSignInAt: user.last_sign_in_at ?? "",
        emailVerified: Boolean(user.email_confirmed_at),
      });

      const [recentResult, totalResult, completedResult, inProgressResult, bookmarksResult] = await Promise.all([
        supabase.from("exam_attempts").select("id,status,started_at,submitted_at,exams(title,slug)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "submitted"),
        supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "in_progress"),
        supabase.from("question_bookmarks").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      const failed = [recentResult.error, totalResult.error, completedResult.error, inProgressResult.error, bookmarksResult.error].filter(Boolean);
      if (failed.length) {
        setActivityError("Some learning activity could not be loaded. Your profile remains available.");
      } else {
        setRecentAttempts((recentResult.data ?? []) as Attempt[]);
        setActivity({
          attempts: totalResult.count ?? 0,
          completed: completedResult.count ?? 0,
          inProgress: inProgressResult.count ?? 0,
          bookmarks: bookmarksResult.count ?? 0,
        });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load your account.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAccount(); }, [loadAccount]);

  const completion = useMemo(() => {
    const fields = [profile.fullName, profile.email, profile.phoneNumber, profile.dateOfBirth];
    return Math.round(fields.filter(value => value.trim()).length / fields.length * 100);
  }, [profile]);

  function change<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile(current => ({ ...current, [key]: value }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setNotice("");
    if (!profile.fullName.trim()) { setError("Please enter your full name."); return; }
    if (profile.dateOfBirth && (profile.dateOfBirth > localDate() || !/^\d{4}-\d{2}-\d{2}$/.test(profile.dateOfBirth))) {
      setError("Enter a valid date of birth that is not in the future."); return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: profile.fullName.trim(),
          phone_number: profile.phoneNumber.trim() || null,
          date_of_birth: profile.dateOfBirth || null,
        },
      });
      if (updateError) throw updateError;
      const user = data.user;
      const updated: Profile = {
        fullName: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : profile.fullName.trim(),
        email: user.email ?? profile.email,
        phoneNumber: typeof user.user_metadata?.phone_number === "string" ? user.user_metadata.phone_number : "",
        dateOfBirth: typeof user.user_metadata?.date_of_birth === "string" ? user.user_metadata.date_of_birth : "",
      };
      setProfile(updated); setOriginal(updated); setEditing(false);
      setNotice("Your profile has been updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save your profile.");
    } finally { setSaving(false); }
  }

  function cancelEdit() {
    setProfile(original); setEditing(false); setError(""); setNotice("");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (newPassword.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (newPassword !== confirmPassword) { setError("The password confirmation does not match."); return; }
    setBusyAction("password");
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setNewPassword(""); setConfirmPassword("");
      setNotice("Password updated successfully.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update your password.");
    } finally { setBusyAction(""); }
  }

  async function signOut() {
    setBusyAction("signout"); setError("");
    const { error: signOutError } = await createClient().auth.signOut();
    if (signOutError) { setError(signOutError.message); setBusyAction(""); return; }
    router.push("/"); router.refresh();
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl space-y-5 py-5" aria-label="Loading account">
      <div className="h-32 animate-pulse rounded-3xl bg-slate-200 motion-reduce:animate-none" />
      <div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3].map(item => <div key={item} className="h-24 animate-pulse rounded-2xl bg-slate-200 motion-reduce:animate-none" />)}</div>
      <div className="h-72 animate-pulse rounded-3xl bg-slate-200 motion-reduce:animate-none" />
    </div>;
  }

  if (signedIn === false) {
    return <div className="mx-auto max-w-3xl py-8"><GuestAccessPrompt eyebrow="Your account" title="Sign in to your Account Center" description="Sign in to manage your profile, account security and learning activity." returnTo="/account" /></div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-3 text-slate-900 sm:space-y-6">
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-5 text-white shadow-lg sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[36px] border-white/5" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-1/3 h-32 w-32 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl font-bold shadow-inner sm:h-20 sm:w-20 sm:text-2xl">{initials(profile.fullName, profile.email)}</div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-200">Careerotic Account Center</p>
              <h1 className="mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl">{profile.fullName || "Welcome"}</h1>
              <p className="mt-1 truncate text-sm text-indigo-100">{profile.email}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium">{userMeta.emailVerified ? "✓ Email verified" : "Email not verified"}</span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium">Member since {displayDate(userMeta.createdAt)}</span>
              </div>
            </div>
          </div>
          <Link href="/dashboard" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15">Open dashboard ↗</Link>
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <section aria-label="Learning activity" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Exam attempts", value: activity.attempts, href: "/my-exams", icon: "▤" },
          { label: "Completed", value: activity.completed, href: "/my-results", icon: "✓" },
          { label: "In progress", value: activity.inProgress, href: "/my-exams", icon: "◷" },
          { label: "Saved questions", value: activity.bookmarks, href: "/saved-questions", icon: "☆" },
        ].map(item => <Link key={item.label} href={item.href} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
          <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{item.label}</span><span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-sm font-bold text-indigo-700">{item.icon}</span></div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{item.value}</p>
          <p className="mt-1 text-xs font-semibold text-indigo-700 group-hover:underline">View details →</p>
        </Link>)}
      </section>
      {activityError && <p role="status" className="text-xs text-amber-700">{activityError}</p>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.8fr)]">
        <section id="profile" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-[.14em] text-indigo-700">Personal information</p><h2 className="mt-1 text-xl font-bold">Profile details</h2><p className="mt-1 text-sm text-slate-500">Manage the information saved with your sign-in account.</p></div>
            {!editing && <button type="button" onClick={() => { setError(""); setNotice(""); setEditing(true); }} className="rounded-xl border border-indigo-200 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50">Edit profile</button>}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 transition-all" style={{ width: completion + "%" }} /></div>
            <span className="text-xs font-bold tabular-nums text-slate-600">{completion}% complete</span>
          </div>
          <form onSubmit={saveProfile} className="mt-5 space-y-4">
            <div><label className={labelClass} htmlFor="fullName">Full name</label><input id="fullName" className={inputClass} autoComplete="name" maxLength={120} required disabled={!editing || saving} value={profile.fullName} onChange={event => change("fullName", event.target.value)} /></div>
            <div><label className={labelClass} htmlFor="email">Email address</label><input id="email" className={inputClass} type="email" autoComplete="email" disabled value={profile.email} /><p className="mt-1 text-xs text-slate-500">Your email is the sign-in identifier. Contact support if it needs to be changed.</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass} htmlFor="phoneNumber">Phone number <span className="font-normal text-slate-400">(optional)</span></label><input id="phoneNumber" className={inputClass} type="tel" autoComplete="tel" maxLength={40} disabled={!editing || saving} value={profile.phoneNumber} onChange={event => change("phoneNumber", event.target.value)} placeholder="Add phone number" /></div>
              <div><label className={labelClass} htmlFor="dateOfBirth">Date of birth <span className="font-normal text-slate-400">(optional)</span></label><input id="dateOfBirth" className={inputClass} type="date" autoComplete="bday" max={localDate()} disabled={!editing || saving} value={profile.dateOfBirth} onChange={event => change("dateOfBirth", event.target.value)} /></div>
            </div>
            {editing && <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={cancelEdit} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-indigo-700 px-5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-60">{saving ? "Saving…" : "Save profile"}</button>
            </div>}
          </form>
        </section>

        <div className="space-y-5">
          <section id="security" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-indigo-700">Account protection</p>
            <h2 className="mt-1 text-xl font-bold">Security</h2>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-sm font-semibold">Email verification</p><p className="text-xs text-slate-500">Sign-in email status</p></div><span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (userMeta.emailVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{userMeta.emailVerified ? "Verified" : "Pending"}</span></div>
              <div className="rounded-xl border border-slate-200 p-3"><p className="text-sm font-semibold">Last sign-in</p><p className="mt-1 text-sm text-slate-500">{displayDate(userMeta.lastSignInAt)}</p></div>
            </div>
            <form onSubmit={changePassword} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <div><h3 className="text-sm font-bold">Change password</h3><p className="mt-1 text-xs leading-5 text-slate-500">Choose a new password with at least 8 characters.</p></div>
              <div><label className={labelClass} htmlFor="newPassword">New password</label><input id="newPassword" className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={event => setNewPassword(event.target.value)} /></div>
              <div><label className={labelClass} htmlFor="confirmPassword">Confirm new password</label><input id="confirmPassword" className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></div>
              <button type="submit" disabled={busyAction === "password"} className="min-h-11 w-full rounded-xl border border-indigo-200 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60">{busyAction === "password" ? "Updating…" : "Update password"}</button>
            </form>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-indigo-700">Quick access</p>
            <h2 className="mt-1 text-xl font-bold">Your Careerotic</h2>
            <div className="mt-4 grid gap-2">
              <Link className="flex min-h-11 items-center justify-between rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700" href="/my-exams">My exams <span>→</span></Link>
              <Link className="flex min-h-11 items-center justify-between rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700" href="/my-results">My results <span>→</span></Link>
              <Link className="flex min-h-11 items-center justify-between rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700" href="/saved-questions">Saved questions <span>→</span></Link>
              <Link className="flex min-h-11 items-center justify-between rounded-xl bg-slate-50 px-3.5 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700" href="/study-plan">Study plan <span>→</span></Link>
            </div>
          </section>
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-indigo-700">Recent activity</p><h2 className="mt-1 text-xl font-bold">Recent exam attempts</h2><p className="mt-1 text-sm text-slate-500">Your latest activity recorded in Careerotic.</p></div><Link href="/my-exams" className="text-sm font-semibold text-indigo-700 hover:underline">All attempts →</Link></div>
        {recentAttempts.length ? <div className="mt-4 divide-y divide-slate-100">
          {recentAttempts.map(attempt => {
            const exam = examFor(attempt);
            return <div key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{exam?.title ?? "Exam attempt"}</p><p className="mt-1 text-xs text-slate-500">{displayDate(attempt.submitted_at ?? attempt.started_at)}</p></div>
              <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (attempt.status === "submitted" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{attempt.status === "submitted" ? "Completed" : attempt.status === "in_progress" ? "In progress" : attempt.status.replaceAll("_", " ")}</span>
            </div>;
          })}
        </div> : <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-7 text-center"><p className="text-sm font-semibold text-slate-700">No exam attempts to show yet</p><p className="mt-1 text-xs text-slate-500">Start a published exam to see your activity here.</p><Link href="/exams" className="mt-3 inline-flex text-sm font-semibold text-indigo-700 hover:underline">Explore published exams →</Link></div>}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div><h2 className="text-sm font-bold text-rose-900">Sign out of Careerotic</h2><p className="mt-1 text-xs text-rose-800/80">End your current session on this device.</p></div>
        <button type="button" onClick={() => void signOut()} disabled={busyAction === "signout"} className="min-h-10 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60">{busyAction === "signout" ? "Signing out…" : "Sign out"}</button>
      </section>
    </div>
  );
}
