import Link from "next/link";
import CommunityAnalyticsCharts from "@/app/components/home/community-analytics-charts";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/exams/attempt-server";

type SnapshotQuestion = {
  question_id?: string;
  selected_option?: unknown;
  selected_option_id?: string | null;
  selected_is_correct?: boolean;
};

type AttemptSnapshot = { questions?: SnapshotQuestion[] };
type CommunityAttempt = { submitted_at: string | null; result_snapshot: unknown };
type CommunityQuestionStat = { questionId: string; answered: number; correct: number };
type CommunityAnalyticsSummary = {
  totalAttempts: number;
  answered: number;
  correct: number;
  incorrect: number;
  days: DayPoint[];
  questionStats: CommunityQuestionStat[];
  recentAttempts: number;
};
type SubjectRow = {
  id: string;
  prompt: string;
  topics: { subjects: { name: string; slug: string } | null } | null;
};

type DayPoint = { key: string; label: string; attempts: number; answered: number; correct: number };
const getCachedCommunityAttempts = unstable_cache(
  async (): Promise<CommunityAnalyticsSummary> => {
    const admin = createAdminClient();
    const [attemptResult, countResult] = await Promise.all([
      admin.from("exam_attempts").select("result_snapshot,submitted_at").eq("status", "submitted")
        .not("result_snapshot", "is", null).order("submitted_at", { ascending: false }).limit(500),
      admin.from("exam_attempts").select("id", { count: "exact", head: true }).eq("status", "submitted")
        .not("result_snapshot", "is", null),
    ]);
    if (attemptResult.error || countResult.error) throw new Error("Community analytics query failed.");

    const rows = (attemptResult.data ?? []) as CommunityAttempt[];
    const today = new Date();
    const dayKeys: string[] = [];
    for (let offset = 29; offset >= 0; offset -= 1) {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
      dayKeys.push(date.toISOString().slice(0, 10));
    }
    const dayMap = new Map<string, DayPoint>();
    for (const key of dayKeys) {
      const date = new Date(`${key}T12:00:00Z`);
      dayMap.set(key, {
        key, label: date.toLocaleDateString("bn-BD", { day: "numeric", month: "short", timeZone: "UTC" }),
        attempts: 0, answered: 0, correct: 0,
      });
    }

    let answered = 0;
    let correct = 0;
    let incorrect = 0;
    let recentAttempts = 0;
    const questionCounts = new Map<string, { answered: number; correct: number }>();
    for (const row of rows) {
      const dateKey = row.submitted_at ? new Date(row.submitted_at).toISOString().slice(0, 10) : null;
      const day = dateKey ? dayMap.get(dateKey) : undefined;
      if (day) day.attempts += 1;
      if (dateKey && dateKey >= dayKeys[0]) recentAttempts += 1;

      for (const question of getSnapshotQuestions(row.result_snapshot)) {
        if (!question.question_id || !hasAnswer(question) || typeof question.selected_is_correct !== "boolean") continue;
        answered += 1;
        if (question.selected_is_correct) correct += 1;
        else incorrect += 1;
        if (day) {
          day.answered += 1;
          if (question.selected_is_correct) day.correct += 1;
        }
        const current = questionCounts.get(question.question_id) ?? { answered: 0, correct: 0 };
        current.answered += 1;
        if (question.selected_is_correct) current.correct += 1;
        questionCounts.set(question.question_id, current);
      }
    }

    // Preserve the existing 1,000-question taxonomy cap; cache only compact aggregates.
    const questionStats = [...questionCounts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 1000)
      .map(([questionId, counts]) => ({ questionId, ...counts }));

    return {
      totalAttempts: countResult.count ?? 0, answered, correct, incorrect,
      days: [...dayMap.values()], questionStats, recentAttempts,
    };
  },
  ["community-analytics-summary-v2"],
  { revalidate: 60, tags: ["community-analytics"] },
);

const getCachedCommunityQuestionSubjects = unstable_cache(
  async (questionIds: string[]) => {
    if (questionIds.length === 0) return [];
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("questions")
      .select("id,prompt,status,topics(name,subjects(name,slug))")
      .eq("status", "published")
      .in("id", questionIds);
    if (error) throw new Error("Community analytics taxonomy query failed.");
    return data ?? [];
  },
  ["community-analytics-question-subjects-v1"],
  { revalidate: 300, tags: ["community-analytics", "public-taxonomy"] },
);


function getSnapshotQuestions(value: unknown): SnapshotQuestion[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const questions = (value as AttemptSnapshot).questions;
  return Array.isArray(questions)
    ? questions.filter((question): question is SnapshotQuestion =>
        Boolean(question && typeof question === "object" && !Array.isArray(question)),
      )
    : [];
}

function hasAnswer(question: SnapshotQuestion) {
  return Boolean(question.selected_option || question.selected_option_id);
}

export default async function CommunityAnalytics() {
  let summary: CommunityAnalyticsSummary | null = null;
  let unavailable = false;
  try {
    summary = await getCachedCommunityAttempts();
  } catch {
    unavailable = true;
  }

  if (unavailable) {
    return (
      <section aria-labelledby="community-analytics-heading" className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="community-analytics-heading" className="text-base font-bold text-slate-950">কমিউনিটি অ্যানালিটিক্স</h2>
        <p role="status" className="mt-1 text-xs leading-5 text-slate-600">এই মুহূর্তে কমিউনিটি পরিসংখ্যান লোড করা যাচ্ছে না। পরে আবার চেষ্টা করুন।</p>
      </section>
    );
  }

  const answered = summary?.answered ?? 0;
  const correct = summary?.correct ?? 0;
  const incorrect = summary?.incorrect ?? 0;
  const days = summary?.days ?? [];
  const subjectCounts = new Map<string, { name: string; slug: string; answered: number; correct: number }>();
  const subjectByQuestion = new Map<string, { name: string; slug: string; prompt: string }>();

  try {
    const questionStats = summary?.questionStats ?? [];
    const ids = questionStats.map((item) => item.questionId);
    if (ids.length > 0) {
      const data = await getCachedCommunityQuestionSubjects(ids);
      for (const item of data as unknown as SubjectRow[]) {
        const subject = item.topics?.subjects;
        if (subject?.slug && subject.name) subjectByQuestion.set(item.id, { ...subject, prompt: item.prompt });
      }
      for (const question of questionStats) {
        const subject = subjectByQuestion.get(question.questionId);
        if (!subject) continue;
        const current = subjectCounts.get(subject.slug) ?? {
          name: subject.name, slug: subject.slug, answered: 0, correct: 0,
        };
        current.answered += question.answered;
        current.correct += question.correct;
        subjectCounts.set(subject.slug, current);
      }
    }
  } catch {
    // Public totals and timelines remain useful if taxonomy lookup is unavailable.
  }

  const subjectBars = [...subjectCounts.values()]
    .filter((subject) => subject.answered >= 3)
    .map((subject) => ({
      ...subject,
      accuracy: Math.round((subject.correct / subject.answered) * 100),
    }))
    .sort((a, b) => b.answered - a.answered)
    .slice(0, 5);

  const difficultQuestions = (summary?.questionStats ?? [])
    .filter((question) => question.answered >= 3)
    .map((question) => ({
      ...question,
      incorrect: question.answered - question.correct,
      incorrectRate: Math.round(((question.answered - question.correct) / question.answered) * 100),
    }))
    .sort((a, b) => b.incorrectRate - a.incorrectRate || b.answered - a.answered)
    .slice(0, 5)
    .flatMap((question) => {
      const subject = subjectByQuestion.get(question.questionId);
      if (!subject) return [];
      return [{
        ...question,
        prompt: subject.prompt,
        subjectName: subject.name,
        subjectSlug: subject.slug,
      }];
    });


  return (
    <section aria-labelledby="community-analytics-heading" className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-indigo-700">Careerotic community</p>
          <h2 id="community-analytics-heading" className="mt-0.5 text-base font-bold tracking-tight text-slate-950">কমিউনিটির শেখার অ্যানালিটিক্স</h2>
          <p className="mt-0.5 text-xs leading-4 text-slate-500">সব দর্শকের জন্য প্রকাশিত সমষ্টিগত পরিসংখ্যান; ব্যক্তিগত ফলাফল এখানে দেখানো হয় না।</p>
        </div>
        <span className="rounded-md bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600">সর্বশেষ ৫০০টি জমা পরীক্ষা পর্যন্ত চার্ট · ৭/১৪/৩০ দিনের ভিউ</span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] leading-4 text-slate-500">মোট জমা পরীক্ষা</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{(summary?.totalAttempts ?? 0).toLocaleString("bn-BD")}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] leading-4 text-slate-500">বিশ্লেষিত উত্তর</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{answered.toLocaleString("bn-BD")}</p>
        </div>
        <div className="rounded-md border border-emerald-100 bg-emerald-50/70 p-3">
          <p className="text-[11px] leading-4 text-emerald-800">সঠিক উত্তর</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">{correct.toLocaleString("bn-BD")}</p>
        </div>
        <div className="rounded-md border border-rose-100 bg-rose-50/70 p-3">
          <p className="text-[11px] leading-4 text-rose-800">ভুল উত্তর</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-rose-900">{incorrect.toLocaleString("bn-BD")}</p>
        </div>
      </div>

      {answered > 0 && (
        <div className="rounded-md border border-indigo-100 bg-indigo-50/50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-indigo-900">সামগ্রিক সঠিক উত্তরের হার</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-indigo-950">{Math.round((correct / answered) * 100)}%</p>
            </div>
            <div className="h-14 w-14 shrink-0 rounded-full p-1" style={{ background: `conic-gradient(#4f46e5 ${(correct / answered) * 100}%, #e2e8f0 0)` }} aria-label={`${Math.round((correct / answered) * 100)}% correct answers`} role="img">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-700">{Math.round((correct / answered) * 100)}%</div>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-rose-100">
            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${(correct / answered) * 100}%` }} />
          </div>
          <p className="mt-1 text-[10px] text-slate-500">কমিউনিটির সামগ্রিক হার সর্বশেষ ৫০০টি জমা পরীক্ষার উপলভ্য উত্তর থেকে গণনা করা হয়েছে।</p>
        </div>
      )}

      {difficultQuestions.length > 0 && (
        <div className="rounded-md border border-slate-200 p-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-rose-700">Community practice insights</p>
              <h3 className="text-sm font-semibold text-slate-900">যে প্রশ্নগুলোতে বেশি ভুল হচ্ছে</h3>
              <p className="text-xs leading-4 text-slate-500">প্রতিটি প্রশ্নে অন্তত ৩টি জমা পরীক্ষার উত্তর বিবেচনা করা হয়েছে।</p>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {difficultQuestions.map((question, index) => (
              <article key={question.questionId} className="rounded-md border border-slate-200 p-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-800">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/subjects/${encodeURIComponent(question.subjectSlug)}`} className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900">{question.subjectName}</Link>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium leading-5 text-slate-900">{question.prompt}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-xs font-bold text-rose-700">{question.incorrectRate}% ভুল</span>
                      <span className="text-[11px] text-slate-500">{question.incorrect}টি ভুল / {question.answered}টি উত্তর</span>
                      <Link href={`/search?q=${encodeURIComponent(question.prompt.slice(0, 100))}`} className="text-xs font-semibold text-indigo-700 hover:text-indigo-900">প্রশ্ন খুঁজুন →</Link>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-rose-500" style={{ width: `${question.incorrectRate}%` }} />
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      <CommunityAnalyticsCharts points={days.map((day) => ({
        key: day.key,
        label: day.label,
        attempts: day.attempts,
        answered: day.answered,
        correct: day.correct,
      }))} />

      {subjectBars.length > 0 && (
        <div className="rounded-md border border-slate-200 p-3">
          <h3 className="text-sm font-semibold text-slate-900">বিষয়ভিত্তিক পারফরম্যান্স</h3>
          <p className="mt-0.5 text-[11px] leading-4 text-slate-500">কমপক্ষে ৩টি উত্তর থাকা প্রকাশিত প্রশ্নের বিষয় দেখানো হয়েছে।</p>
          <div className="mt-3 space-y-3">
            {subjectBars.map((subject) => (
              <div key={subject.slug}>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-xs font-medium text-slate-700">{subject.name}</span>
                  <span className="shrink-0 text-xs font-bold tabular-nums text-slate-900">{subject.accuracy}% · {subject.answered.toLocaleString("bn-BD")} উত্তর</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-indigo-600" style={{ width: `${subject.accuracy}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-[10px] leading-4 text-slate-500">
        {(summary?.recentAttempts ?? 0).toLocaleString("bn-BD")}টি জমা পরীক্ষা গত ৩০ দিনের মধ্যে হয়েছে। পুরোনো রেকর্ড মোট পরীক্ষার সংখ্যায় অন্তর্ভুক্ত, তবে প্রবণতা ও বিষয়ভিত্তিক হিসাব সর্বশেষ ৫০০টি রেকর্ডের ভিত্তিতে।
      </p>
    </section>
  );
}
