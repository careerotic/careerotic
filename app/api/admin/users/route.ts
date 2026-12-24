import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/user-management";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, private" } });
const safeUser = (user: any) => ({
  id: user.id,
  email: user.email ?? null,
  phone: user.phone ?? null,
  created_at: user.created_at ?? null,
  updated_at: user.updated_at ?? null,
  last_sign_in_at: user.last_sign_in_at ?? null,
  email_confirmed_at: user.email_confirmed_at ?? null,
  phone_confirmed_at: user.phone_confirmed_at ?? null,
  banned_until: user.banned_until ?? null,
  is_anonymous: Boolean(user.is_anonymous),
  user_metadata: {
    full_name: user.user_metadata?.full_name ?? null,
    date_of_birth: user.user_metadata?.date_of_birth ?? null,
    phone_number: user.user_metadata?.phone_number ?? null,
    email_verified: user.user_metadata?.email_verified ?? null,
    phone_verified: user.user_metadata?.phone_verified ?? null,
  },
  role: user.app_metadata?.role === "admin" ? "admin" : "user",
  providers: Array.from(new Set((user.identities ?? []).map((identity: any) => identity.provider).filter(Boolean))),
});

export async function GET(request: Request) {
  try {
    const access = await requireAdmin();
    if (!access) return json({ error: "Administrator access required." }, 403);
    const { admin } = access;
    const params = new URL(request.url).searchParams;
    const userId = params.get("id");
    if (userId) {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error || !data.user) return json({ error: "User not found." }, 404);
      const [attemptsResult, bookmarksResult, reportsResult] = await Promise.all([
        admin.from("exam_attempts").select("id,exam_id,status,started_at,last_activity_at,submitted_at,expires_at,correct_marks_snapshot,negative_marks_snapshot,result_snapshot,exams(title)").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
        admin.from("question_bookmarks").select("id", { count: "exact", head: true }).eq("user_id", userId),
        admin.from("question_reports").select("id", { count: "exact", head: true }).eq("user_id", userId),
      ]);
      if (attemptsResult.error) throw attemptsResult.error;
      if (bookmarksResult.error) throw bookmarksResult.error;
      if (reportsResult.error) throw reportsResult.error;
      const attempts = attemptsResult.data ?? [];
      const attemptIds = attempts.map((attempt) => attempt.id);
      let answerCounts = new Map<string, number>();
      if (attemptIds.length) {
        const answers = await admin.from("attempt_answers").select("attempt_id").in("attempt_id", attemptIds);
        if (answers.error) throw answers.error;
        answerCounts = (answers.data ?? []).reduce((map, answer) => {
          map.set(answer.attempt_id, (map.get(answer.attempt_id) ?? 0) + 1);
          return map;
        }, new Map<string, number>());
      }
      return json({
        user: safeUser(data.user),
        activity: {
          total_attempts: attempts.length,
          submitted_attempts: attempts.filter((attempt) => attempt.status === "submitted").length,
          in_progress_attempts: attempts.filter((attempt) => attempt.status === "in_progress").length,
          bookmarks: bookmarksResult.count ?? 0,
          reports: reportsResult.count ?? 0,
          answered_questions: Array.from(answerCounts.values()).reduce((sum, count) => sum + count, 0),
        },
        attempts: attempts.map((attempt) => ({
          ...attempt,
          exams: Array.isArray(attempt.exams) ? attempt.exams[0] ?? null : attempt.exams,
          answer_count: answerCounts.get(attempt.id) ?? 0,
        })),
      });
    }

    const users: any[] = [];
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const userIds = users.map((user) => user.id);
    const attemptsByUser = new Map<string, { total: number; submitted: number; last: string | null }>();
    if (userIds.length) {
      const attempts = await admin.from("exam_attempts").select("user_id,status,started_at,submitted_at,last_activity_at").in("user_id", userIds).limit(10000);
      if (attempts.error) throw attempts.error;
      for (const attempt of attempts.data ?? []) {
        if (!attempt.user_id) continue;
        const current = attemptsByUser.get(attempt.user_id) ?? { total: 0, submitted: 0, last: null };
        current.total += 1;
        if (attempt.status === "submitted") current.submitted += 1;
        const activityAt = attempt.last_activity_at ?? attempt.submitted_at ?? attempt.started_at;
        if (activityAt && (!current.last || activityAt > current.last)) current.last = activityAt;
        attemptsByUser.set(attempt.user_id, current);
      }
    }

    const q = (params.get("q") ?? "").trim().toLocaleLowerCase();
    const status = params.get("status") ?? "all";
    const provider = params.get("provider") ?? "all";
    const sort = params.get("sort") ?? "newest";
    const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(10, Number(params.get("pageSize") ?? 20) || 20));
    let filtered = users.map((user) => {
      const safe = safeUser(user);
      const activity = attemptsByUser.get(user.id) ?? { total: 0, submitted: 0, last: null };
      return { ...safe, activity: { total_attempts: activity.total, submitted_attempts: activity.submitted, last_exam_at: activity.last } };
    }).filter((user) => {
      const haystack = [user.email, user.user_metadata.full_name, user.user_metadata.phone_number, user.phone, user.id].filter(Boolean).join(" ").toLocaleLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (status === "suspended" && !(user.banned_until && new Date(user.banned_until).getTime() > Date.now())) return false;
      if (status === "active" && user.banned_until && new Date(user.banned_until).getTime() > Date.now()) return false;
      if (status === "verified" && !user.email_confirmed_at) return false;
      if (status === "unverified" && user.email_confirmed_at) return false;
      if (provider !== "all" && !user.providers.includes(provider)) return false;
      return true;
    });
    filtered.sort((a, b) => {
      if (sort === "oldest") return String(a.created_at).localeCompare(String(b.created_at));
      if (sort === "name") return String(a.user_metadata.full_name ?? a.email ?? "").localeCompare(String(b.user_metadata.full_name ?? b.email ?? ""));
      if (sort === "last_login") return String(b.last_sign_in_at ?? "").localeCompare(String(a.last_sign_in_at ?? ""));
      return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
    });
    const total = filtered.length;
    const summary = {
      total: users.length,
      verified: users.filter((user) => Boolean(user.email_confirmed_at)).length,
      suspended: users.filter((user) => Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now())).length,
      active_30d: users.filter((user) => user.last_sign_in_at && Date.now() - new Date(user.last_sign_in_at).getTime() <= 30 * 86400000).length,
    };
    return json({ users: filtered.slice((page - 1) * pageSize, page * pageSize), total, page, pageSize, summary });
  } catch (error) {
    console.error("[admin-users] GET failed", error);
    return json({ error: "Could not load user management data. Check server configuration and logs." }, 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const access = await requireAdmin();
    if (!access) return json({ error: "Administrator access required." }, 403);
    const body = await request.json() as { id?: string; action?: string; full_name?: string; date_of_birth?: string; phone_number?: string; ban_duration?: string };
    const id = String(body.id ?? "");
    if (!id) return json({ error: "User ID is required." }, 400);
    if (id === access.userId) return json({ error: "You cannot change your own account from this screen." }, 400);
    const { data, error } = await access.admin.auth.admin.getUserById(id);
    if (error || !data.user) return json({ error: "User not found." }, 404);
    if (data.user.app_metadata?.role === "admin") return json({ error: "Administrator accounts cannot be modified here." }, 403);

    if (body.action === "update_profile") {
      const fullName = String(body.full_name ?? "").trim().slice(0, 120);
      const dateOfBirth = String(body.date_of_birth ?? "").trim();
      const phoneNumber = String(body.phone_number ?? "").trim().slice(0, 40);
      if (!fullName) return json({ error: "Full name is required." }, 400);
      if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return json({ error: "Date of birth must use YYYY-MM-DD." }, 400);
      const metadata = { ...data.user.user_metadata, full_name: fullName, date_of_birth: dateOfBirth || null, phone_number: phoneNumber || null };
      const updated = await access.admin.auth.admin.updateUserById(id, { user_metadata: metadata });
      if (updated.error) throw updated.error;
      return json({ success: true, user: safeUser(updated.data.user) });
    }
    if (body.action === "suspend") {
      const duration = ["24h", "168h", "720h", "876000h"].includes(body.ban_duration ?? "") ? body.ban_duration! : "720h";
      const updated = await access.admin.auth.admin.updateUserById(id, { ban_duration: duration });
      if (updated.error) throw updated.error;
      return json({ success: true, user: safeUser(updated.data.user) });
    }
    if (body.action === "restore") {
      const updated = await access.admin.auth.admin.updateUserById(id, { ban_duration: "none" });
      if (updated.error) throw updated.error;
      return json({ success: true, user: safeUser(updated.data.user) });
    }
    return json({ error: "Unsupported user action." }, 400);
  } catch (error) {
    console.error("[admin-users] PATCH failed", error);
    return json({ error: "Could not update this user." }, 500);
  }
}
