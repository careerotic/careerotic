import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getCachedHomePublicData } from "@/lib/cache/public-data";
import { AnimatedStats, CategoryCards, DailyChallenge, HeroIllustration, LearningHabitCard, Reveal } from "@/app/components/home/homepage-enhancements";

const primaryButton =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-indigo-700 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-1";
const secondaryButton =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-1";

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0">
      <path d="M3.5 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const metadata: Metadata = {
  title: "Exam Practice & Question Bank",
  description:
    "Practise published questions by subject, review answers and explanations, and take available competitive exam practice tests on Careerotic.",
  alternates: { canonical: "/" },
};

type FeaturedQuestion = {
  id: string;
  prompt: string;
  language: string;
  topics: { name: string; subjects: { name: string } | null } | null;
  question_options: { id: string; option_text: string; option_order: number }[] | null;
};

async function HomeDataContent() {
  const publicData = await getCachedHomePublicData();
  const {
    questionCount, questionCountError, subjectCount, subjectCountError,
    exams, examCount, examError, featuredQuestionRows, featuredQuestionError, categories,
  } = publicData;

  const publishedQuestionCount = questionCountError ? null : questionCount;
  const availableSubjectCount = subjectCountError ? null : subjectCount;
  const availableExams = examError ? [] : exams ?? [];
  const publishedExamCount = examError ? null : examCount;
  const featuredQuestion = featuredQuestionError
    ? null
    : ((featuredQuestionRows ?? [])[0] as unknown as FeaturedQuestion | undefined) ?? null;
  const featuredOptions = [...(featuredQuestion?.question_options ?? [])]
    .sort((a, b) => a.option_order - b.option_order);

  return (
    <>
      {(publishedQuestionCount !== null || availableSubjectCount !== null || publishedExamCount !== null) && (
        <Reveal>
          <AnimatedStats stats={[
            ...(publishedQuestionCount !== null ? [{ label: "প্রকাশিত প্রশ্ন", value: publishedQuestionCount }] : []),
            ...(availableSubjectCount !== null ? [{ label: "বিষয়", value: availableSubjectCount }] : []),
            ...(publishedExamCount !== null ? [{ label: "প্রকাশিত পরীক্ষা", value: publishedExamCount }] : []),
          ]} />
        </Reveal>
      )}

      {categories.length > 0 && (
        <Reveal>
          <section aria-labelledby="home-categories-heading" className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-indigo-700">Explore your path</p><h2 id="home-categories-heading" className="mt-1 text-lg font-extrabold tracking-tight text-slate-950">ক্যাটাগরি অনুযায়ী প্রস্তুতি</h2><p className="mt-0.5 text-xs text-slate-500">আপনার লক্ষ্যের সঙ্গে মেলে এমন পরীক্ষার বিভাগ বেছে নিন।</p></div>
              <Link href="/exam-categories" className="shrink-0 text-xs font-bold text-indigo-700 hover:text-indigo-900">সব ক্যাটাগরি →</Link>
            </div>
            <CategoryCards categories={categories} />
          </section>
        </Reveal>
      )}

      {availableExams.length > 0 && (
        <Reveal><section aria-labelledby="available-exams-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="available-exams-heading" className="text-lg font-extrabold tracking-tight text-slate-950">প্রকাশিত পরীক্ষা</h2>
              <p className="text-xs text-slate-500">যে পরীক্ষাগুলো এখন Careerotic-এ উপলভ্য</p>
            </div>
            <Link href="/exams" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
              সব পরীক্ষা <ArrowIcon />
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {availableExams.map((exam) => (
              <article key={exam.id} className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/60"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400" />
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">{exam.exam_categories?.name ?? "Exam"}</span>
                  <span>{exam.duration_minutes} মিনিট</span>
                </div>
                <h3 className="mt-2 text-sm font-bold leading-5 text-slate-950">{exam.title}</h3>
                {exam.description && <p className="mt-1 line-clamp-2 text-xs leading-4 text-slate-600">{exam.description}</p>}
                <Link href={`/exam/${encodeURIComponent(exam.slug)}`} className="mt-2 inline-flex min-h-7 items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900">
                  পরীক্ষার বিবরণ <ArrowIcon />
                </Link>
              </article>
            ))}
          </div>
        </section></Reveal>
      )}

      {featuredQuestion && (
        <Reveal><section aria-labelledby="featured-question-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="featured-question-heading" className="text-lg font-extrabold tracking-tight text-slate-950">একটি প্রশ্ন দিয়ে শুরু করুন</h2>
              <p className="text-xs text-slate-500">প্রশ্নব্যাংক থেকে সাম্প্রতিক প্রকাশিত প্রশ্ন</p>
            </div>
            <Link href="/questions" className="shrink-0 text-xs font-semibold text-indigo-700 hover:text-indigo-900">সব প্রশ্ন →</Link>
          </div>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-medium text-slate-500">
              {[featuredQuestion.topics?.subjects?.name, featuredQuestion.topics?.name, featuredQuestion.language].filter(Boolean).join(" · ")}
            </p>
            <h3 className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold leading-5 text-slate-900">{featuredQuestion.prompt}</h3>
            {featuredOptions.length > 0 && (
              <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {featuredOptions.map((option, index) => (
                  <li key={option.id} className="flex min-w-0 gap-2 rounded-md bg-slate-50 px-2.5 py-2 text-xs leading-4 text-slate-700">
                    <span className="shrink-0 font-semibold text-slate-400">{String.fromCharCode(65 + index)}.</span>
                    <span className="min-w-0 whitespace-pre-wrap break-words">{option.option_text}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-2 text-xs text-slate-500">উত্তর ও ব্যাখ্যা দেখতে প্রশ্নব্যাংকে যান।</p>
            <Link href="/questions" className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100">
              প্রশ্ন অনুশীলন করুন <ArrowIcon />
            </Link>
          </article>
        </section></Reveal>
      )}

      {featuredQuestion && <Reveal><DailyChallenge question={{ id: featuredQuestion.id, prompt: featuredQuestion.prompt, language: featuredQuestion.language, subject: featuredQuestion.topics?.subjects?.name, topic: featuredQuestion.topics?.name, options: featuredOptions.map((option) => ({ id: option.id, text: option.option_text, option_order: option.option_order })) }} /></Reveal>}

      <Reveal><LearningHabitCard /></Reveal>

      <Reveal><section aria-labelledby="learning-links-heading" className="space-y-2">
        <div>
          <h2 id="learning-links-heading" className="text-base font-bold tracking-tight text-slate-950">প্রস্তুতির সহায়ক লিংক</h2>
          <p className="text-xs text-slate-500">প্রয়োজনীয় পেজে দ্রুত পৌঁছান</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href="/exam-categories" className="group flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-indigo-200 hover:bg-indigo-50/40">
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">পরীক্ষার ক্যাটাগরি</span><span className="block text-xs text-slate-500">ক্যাটাগরি অনুযায়ী পরীক্ষা খুঁজুন</span></span>
            <ArrowIcon />
          </Link>
          <Link href="/study-guides" className="group flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-indigo-200 hover:bg-indigo-50/40">
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">Study guides</span><span className="block text-xs text-slate-500">পড়াশোনার কৌশল ও পুনরালোচনা</span></span>
            <ArrowIcon />
          </Link>
          <Link href="/current-affairs" className="group flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-indigo-200 hover:bg-indigo-50/40">
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">Current affairs</span><span className="block text-xs text-slate-500">উৎসভিত্তিক সাম্প্রতিক বিষয়</span></span>
            <ArrowIcon />
          </Link>
          <Link href="/help" className="group flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 hover:border-indigo-200 hover:bg-indigo-50/40">
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">Help & FAQ</span><span className="block text-xs text-slate-500">ব্যবহার সম্পর্কে সহায়তা</span></span>
            <ArrowIcon />
          </Link>
        </div>
      </section></Reveal>
    </>
  );
}

export default function Home() {
  return (
    <div className="space-y-4 pb-3">
      <section aria-labelledby="home-heading" className="relative isolate overflow-hidden rounded-[1.75rem] border border-indigo-100/80 bg-gradient-to-br from-white via-indigo-50/70 to-violet-50/70 p-5 shadow-sm shadow-indigo-100/50 sm:p-7 lg:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-200/35 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-sky-200/35 blur-3xl" />
        <div className="relative grid items-center gap-4 md:grid-cols-[1.1fr_.9fr] md:gap-2">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[.14em] text-indigo-700 shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Careerotic · Exam preparation</p>
            <h1 id="home-heading" className="mt-3 text-3xl font-extrabold leading-[1.12] tracking-tight text-slate-950 sm:text-4xl lg:text-[2.7rem]">প্রস্তুতি হোক <span className="bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent">প্রতিদিনের</span> অনুশীলনে</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">বিষয়ভিত্তিক প্রশ্ন অনুশীলন করুন, উত্তর ও ব্যাখ্যা বুঝুন, এবং প্রকাশিত পরীক্ষায় নিজের প্রস্তুতি যাচাই করুন—একটি শেখার অভ্যাস গড়ে তুলুন প্রতিদিন।</p>
            <div className="mt-5 flex flex-wrap gap-2"><Link href="/questions" className={primaryButton}>প্রশ্ন অনুশীলন <ArrowIcon /></Link><Link href="/exams" className={secondaryButton}>প্রকাশিত পরীক্ষা <ArrowIcon /></Link></div>
            <form action="/search" role="search" className="mt-4 flex max-w-xl gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-indigo-100/50">
              <label htmlFor="homepage-search" className="sr-only">Search published questions, subjects, or exams</label>
              <input id="homepage-search" name="q" type="search" maxLength={100} placeholder="প্রশ্ন, বিষয় বা পরীক্ষা খুঁজুন…" className="h-10 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-indigo-100" />
              <button type="submit" className="h-10 rounded-xl bg-indigo-700 px-4 text-sm font-bold text-white transition hover:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">খুঁজুন</button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-slate-500"><span>✓ বিনামূল্যে অনুশীলন</span><span>✓ ব্যাখ্যাসহ প্রশ্ন</span><span>✓ নিজের গতিতে প্রস্তুতি</span></div>
          </div>
          <div className="relative hidden md:block"><HeroIllustration /></div>
        </div>
      </section>


      <Suspense fallback={<div role="status" aria-label="Loading homepage content" className="min-h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />}>
        <HomeDataContent />
      </Suspense>
    </div>
  );
}
