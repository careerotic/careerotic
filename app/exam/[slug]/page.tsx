import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCachedPublishedExamDetail } from "@/lib/cache/public-data";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { exam: data } = await getCachedPublishedExamDetail(slug);

  if (!data) {
    return { title: "Exam not found", robots: { index: false, follow: false } };
  }

  const title = `${data.title} | Exam details`;
  const description = data.description?.slice(0, 160) || `Review the published ${data.title} exam details and instructions on Careerotic.`;
  const canonical = `/exam/${encodeURIComponent(slug)}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "website", url: canonical, title, description },
    twitter: { card: "summary", title, description },
  };
}

function formatExamDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value)) + " (Bangladesh time)";
}

export default async function ExamDetailsPage({ params }: Props) {
  const { slug } = await params;
  const { exam, questionCount } = await getCachedPublishedExamDetail(slug);
  if (!exam) notFound();

  const now = Date.now();
  const start = exam.start_at ? new Date(exam.start_at).getTime() : null;
  const end = exam.end_at ? new Date(exam.end_at).getTime() : null;
  const availability = end !== null && now >= end
    ? "ended"
    : start !== null && now < start
      ? "upcoming"
      : "available";
  const scheduled = availability === "available";
  const canStart = scheduled && questionCount !== null && questionCount > 0;
  const maxMarks = questionCount === null ? null : questionCount * Number(exam.correct_marks);

  const metrics = [
    { label: "Duration", value: `${exam.duration_minutes} min`, detail: "Total time allowed", icon: "◷" },
    { label: "Questions", value: questionCount === null ? "—" : String(questionCount), detail: "Assigned to this exam", icon: "▤" },
    { label: "Maximum marks", value: maxMarks === null ? "—" : String(maxMarks), detail: "If every answer is correct", icon: "★" },
    { label: "Negative mark", value: `−${exam.negative_marks}`, detail: "For each incorrect answer", icon: "−" },
  ];

  const status = availability === "available"
    ? { label: "Available now", description: "You can start or resume this exam.", className: "border-emerald-200 bg-emerald-50 text-emerald-800", dotClassName: "bg-emerald-500" }
    : availability === "upcoming"
      ? { label: "Coming soon", description: "This exam has a scheduled start time. You can return when it becomes available.", className: "border-amber-200 bg-amber-50 text-amber-800", dotClassName: "bg-amber-500" }
      : { label: "Exam ended", description: "The scheduled availability window for this exam has ended.", className: "border-slate-200 bg-slate-100 text-slate-700", dotClassName: "bg-slate-400" };

  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl px-3 py-4 sm:px-5 sm:py-6">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm">
        <Link href="/exams" className="inline-flex min-h-9 items-center rounded-lg px-2 font-semibold text-indigo-700 transition hover:bg-indigo-50 hover:text-indigo-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span aria-hidden="true" className="mr-1">←</span> All exams
        </Link>
        <span aria-hidden="true" className="text-slate-300">/</span>
        <span className="truncate text-slate-500">Exam details</span>
      </nav>

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="relative isolate overflow-hidden border-b border-slate-200 bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-900 px-5 py-6 text-white sm:px-8 sm:py-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 h-64 w-64 rounded-full border-[34px] border-white/5" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-24 -z-10 h-48 w-48 rounded-full bg-violet-400/10 blur-2xl" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 backdrop-blur">
              {exam.exam_categories?.name ?? "Practice exam"}
            </span>
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${status.className}`}>
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${status.dotClassName}`} />
              {status.label}
            </span>
          </div>
          <h1 className="mt-4 max-w-3xl break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{exam.title}</h1>
          <p className="mt-3 max-w-2xl whitespace-pre-line break-words text-sm leading-6 text-indigo-100 sm:text-base">
            {exam.description || "Review the exam format, marking rules and instructions before you begin."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-indigo-100">
            <span className="inline-flex items-center gap-2"><span aria-hidden="true">◷</span>{exam.duration_minutes} minutes</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden="true">▤</span>{questionCount === null ? "Questions unavailable" : `${questionCount} questions`}</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden="true">＋</span>+{exam.correct_marks} per correct answer</span>
          </div>
        </header>

        <section aria-label="Exam overview" className="grid grid-cols-2 gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-4 sm:gap-4 sm:p-5">
          {metrics.map((metric) => (
            <div key={metric.label} className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">{metric.label}</p>
                <span aria-hidden="true" className="text-base text-indigo-500">{metric.icon}</span>
              </div>
              <p className="mt-2 break-words text-xl font-extrabold leading-6 tabular-nums text-slate-950 sm:text-2xl">{metric.value}</p>
              <p className="mt-1 text-[11px] leading-4 text-slate-500">{metric.detail}</p>
            </div>
          ))}
        </section>

        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 divide-y divide-slate-100">
            {(exam.start_at || exam.end_at) && (
              <section aria-labelledby="schedule-heading" className="px-5 py-5 sm:px-8">
                <div className="mb-3 flex items-center gap-2">
                  <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">◷</span>
                  <div>
                    <h2 id="schedule-heading" className="text-sm font-bold text-slate-950">Exam schedule</h2>
                    <p className="text-xs text-slate-500">All times are shown in Bangladesh time (UTC+6).</p>
                  </div>
                </div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {exam.start_at && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-xs font-medium text-slate-500">Starts</dt>
                      <dd className="mt-1 break-words text-sm font-bold text-slate-900">{formatExamDate(exam.start_at)}</dd>
                    </div>
                  )}
                  {exam.end_at && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <dt className="text-xs font-medium text-slate-500">Ends</dt>
                      <dd className="mt-1 break-words text-sm font-bold text-slate-900">{formatExamDate(exam.end_at)}</dd>
                    </div>
                  )}
                </dl>
              </section>
            )}

            <section aria-labelledby="instructions-heading" className="px-5 py-5 sm:px-8">
              <div className="mb-3 flex items-center gap-2">
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">✓</span>
                <div>
                  <h2 id="instructions-heading" className="text-sm font-bold text-slate-950">Before you begin</h2>
                  <p className="text-xs text-slate-500">A few important things to know</p>
                </div>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {[
                  "Your exam timer is controlled by the server. Refreshing the page will not extend your time.",
                  "Selected answers are saved automatically and restored if you resume the attempt.",
                  "Submission is final. Review your answers before submitting the exam.",
                  "Correct answers and explanations stay hidden until your attempt is submitted.",
                ].map((instruction, index) => (
                  <li key={instruction} className="flex min-w-0 items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm leading-5 text-slate-600">
                    <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700">{index + 1}</span>
                    <span>{instruction}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="border-t border-slate-200 bg-slate-50/80 p-5 sm:p-6 lg:border-l lg:border-t-0">
            <div className="lg:sticky lg:top-6">
              <h2 className="text-sm font-bold text-slate-950">Ready to begin?</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Check the exam availability and marking rules before starting.</p>

              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="text-slate-500">Correct answer</span>
                  <strong className="tabular-nums text-emerald-700">+{exam.correct_marks}</strong>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 py-1.5 text-sm">
                  <span className="text-slate-500">Incorrect answer</span>
                  <strong className="tabular-nums text-rose-700">−{exam.negative_marks}</strong>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 py-1.5 text-sm">
                  <span className="text-slate-500">Time limit</span>
                  <strong className="tabular-nums text-slate-900">{exam.duration_minutes} min</strong>
                </div>
              </div>

              <div role="status" aria-live="polite" className={`mt-4 rounded-xl border p-3 text-xs leading-5 ${status.className}`}>
                <p className="font-bold">{status.label}</p>
                <p className="mt-0.5">{status.description}</p>
              </div>

              {(!scheduled || questionCount === 0 || questionCount === null) && (
                <div className="mt-3 space-y-2" aria-live="polite">
                  {questionCount === 0 && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">No questions have been assigned to this exam yet.</p>}
                  {questionCount === null && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800">Question assignments could not be verified. Please try again later.</p>}
                </div>
              )}

              {canStart ? (
                <Link href={`/attempt/${encodeURIComponent(exam.slug)}`} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                  Start or resume exam <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <button type="button" disabled className="mt-4 inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 px-5 py-3 text-sm font-bold text-slate-500">
                  Exam unavailable
                </button>
              )}
              <p className="mt-3 text-center text-[11px] leading-4 text-slate-500">Your attempt follows the published exam rules and time limit.</p>
              <Link href="/exams" className="mt-4 inline-flex min-h-9 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700">
                Browse other exams
              </Link>
            </div>
          </aside>
        </div>
      </article>
    </main>
  );
}
