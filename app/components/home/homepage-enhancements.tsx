"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Stat = { label: string; value: number };
type Question = {
  id: string;
  prompt: string;
  language: string;
  subject?: string | null;
  topic?: string | null;
  options: { id: string; text: string; option_order: number }[];
};
type DailyAnswer = {
  correct_option?: { id?: string; text?: string } | null;
  explanation?: string | null;
};

const motionSafe = "motion-safe:transition motion-safe:duration-200";
const iconPaths: Record<string, ReactNode> = {
  "book-open": <><path d="M12 7v14"/><path d="M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-4a4 4 0 0 0-4 2 4 4 0 0 0-4-2H4a1 1 0 0 1-1-1Z"/></>,
  "clipboard-list": <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/></>,
  timer: <><circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l3 2M9 2h6M12 2v2"/></>,
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></>,
  "arrow-up-right": <><path d="M7 17 17 7M7 7h10v10"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
  x: <><path d="m18 6-12 12M6 6l12 12"/></>,
  sparkles: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z"/></>,
  flame: <><path d="M12 22c4.2 0 7-2.8 7-6.8 0-3-1.7-5.4-4.6-8.2.1 2.5-1 3.8-2.2 4.5C12.2 7.4 10 4.5 7 2c.5 4.2-2 6.5-2 11.2C5 18.1 7.8 22 12 22Z"/><path d="M12 22c-2 0-3.3-1.4-3.3-3.4 0-1.5.8-2.7 2.2-4 .1 1.3.6 2 1.3 2.4.4-1.2 1-2 1.8-2.7.5 1.1 1.3 2.3 1.3 4.1 0 2.1-1.3 3.6-3.3 3.6Z"/></>,
  medal: <><circle cx="12" cy="8" r="5"/><path d="m8.5 12-2 9 5.5-3 5.5 3-2-9"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></>,
  check: <><path d="m5 12 4 4L19 6"/></>,
  "arrow-right": <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  "heart-pulse": <><path d="M20.8 8.6c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4Z"/><path d="M3.5 12h4l2-3 3.1 6 2-3h5"/></>,
  "graduation-cap": <><path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3.5 3 8.5 3 12 0v-5M22 10v6"/></>,
  briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/></>,
};
function UiIcon({ name, size = 20, className = "" }: { name: string; size?: number; className?: string }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>{iconPaths[name] ?? iconPaths.sparkles}</svg>;
}


export function LearningPathways() {
  const paths = [
    { href: "/questions", number: "01", title: "প্রশ্ন অনুশীলন", detail: "বিষয়ভিত্তিক MCQ সমাধান করুন", icon: "clipboard-list", color: "from-cyan-500 to-blue-600" },
    { href: "/exams", number: "02", title: "মডেল পরীক্ষা", detail: "সময় ধরে নিজের প্রস্তুতি যাচাই", icon: "timer", color: "from-violet-500 to-indigo-600" },
    { href: "/study-guides", number: "03", title: "স্টাডি গাইড", detail: "পরিকল্পনা ও রিভিশন কৌশল", icon: "book-open", color: "from-amber-400 to-orange-500" },
    { href: "/current-affairs", number: "04", title: "সাম্প্রতিক বিষয়", detail: "কারেন্ট অ্যাফেয়ার্স ঝালিয়ে নিন", icon: "globe", color: "from-emerald-500 to-teal-600" },
  ];
  return (
    <section aria-labelledby="learning-pathways-title" className="relative isolate overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-4 text-white shadow-xl shadow-indigo-200/40 sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
      <div className="relative">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-300">Your learning universe</p><h2 id="learning-pathways-title" className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">আজ থেকেই এগিয়ে যান</h2><p className="mt-1 text-xs text-indigo-100/75">আপনার প্রস্তুতির পরবর্তী ধাপ বেছে নিন</p></div>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-cyan-100">Learn · Practice · Improve</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {paths.map((path) => (
            <Link key={path.number} href={path.href} className="group rounded-2xl border border-white/10 bg-white/[.07] p-3 backdrop-blur-sm transition duration-200 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[.13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
              <div className="flex items-center justify-between gap-2"><span className={"grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br " + path.color + " text-white shadow-lg"}><UiIcon name={path.icon} size={21} /></span><span className="text-[10px] font-bold tracking-widest text-white/35">{path.number}</span></div>
              <h3 className="mt-3 text-xs font-extrabold text-white sm:text-sm">{path.title}</h3><p className="mt-1 text-[10px] leading-4 text-indigo-100/70">{path.detail}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-cyan-200 transition-transform group-hover:translate-x-1">শুরু করুন <UiIcon name="arrow-right" size={13} /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}



export function HeroIllustration() {
  return (
    <div aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-[340px] select-none">
      <div className="absolute inset-[8%] rounded-[2.5rem] bg-gradient-to-br from-indigo-100 via-sky-50 to-violet-100 blur-[1px]" />
      <div className="absolute inset-[15%] rounded-full border border-indigo-200/80" />
      <div className="absolute inset-[23%] rounded-full border border-dashed border-indigo-300/80" />
      <div className="absolute left-[18%] top-[15%] grid h-12 w-12 place-items-center rounded-2xl border border-white bg-white/90 text-indigo-700 shadow-lg shadow-indigo-200/60 motion-safe:animate-[float_5s_ease-in-out_infinite]">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" stroke="currentColor" strokeWidth="1.7"/><path d="M4 6v14m4-13h8m-8 4h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
      </div>
      <div className="absolute right-[12%] top-[27%] grid h-11 w-11 place-items-center rounded-2xl border border-white bg-white/95 text-violet-700 shadow-lg shadow-violet-200/60 motion-safe:animate-[float_6s_ease-in-out_infinite]">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none"><path d="M12 3 14.3 8.7 20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3L12 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>
      </div>
      <div className="absolute bottom-[16%] left-[12%] grid h-12 w-12 place-items-center rounded-2xl border border-white bg-white/95 text-sky-700 shadow-lg shadow-sky-200/60 motion-safe:animate-[float_5.5s_ease-in-out_infinite]">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none"><path d="M5 4h14v16H5z" stroke="currentColor" strokeWidth="1.6"/><path d="m8 12 2.5 2.5L16 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </div>
      <div className="absolute inset-x-[18%] top-[21%] bottom-[18%] rotate-[-5deg] rounded-[2rem] border border-white/90 bg-white/75 p-3 shadow-2xl shadow-indigo-300/40 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-indigo-50 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-indigo-700">Your next goal</span>
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,.15)]" />
        </div>
        <div className="mt-4 rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-700 p-4 text-white shadow-lg">
          <p className="text-[10px] font-medium text-indigo-100">Daily practice</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight">5 Questions</p>
          <div className="mt-4 flex gap-1.5"><i className="h-1.5 flex-1 rounded-full bg-white"/><i className="h-1.5 flex-1 rounded-full bg-white/80"/><i className="h-1.5 flex-1 rounded-full bg-white/35"/><i className="h-1.5 flex-1 rounded-full bg-white/25"/><i className="h-1.5 flex-1 rounded-full bg-white/25"/></div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700">✓</span>
          <span className="min-w-0 flex-1"><b className="block text-[10px] text-slate-800">Keep learning</b><small className="block text-[9px] text-slate-500">Small steps, strong results</small></span>
          <span className="text-sm font-bold text-indigo-700">→</span>
        </div>
      </div>
      <span className="absolute bottom-[9%] right-[17%] h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_0_7px_rgba(252,211,77,.16)] motion-safe:animate-pulse" />
    </div>
  );
}

export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      node.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        node.classList.add("is-visible");
        observer.disconnect();
      }
    }, { threshold: 0.08, rootMargin: "0px 0px -32px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={`home-reveal ${className}`}>{children}</div>;
}

export function AnimatedStats({ stats }: { stats: Stat[] }) {
  return (
    <section aria-label="Careerotic content statistics" className="grid grid-cols-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/50">
      {stats.map((stat, index) => <Counter key={stat.label} stat={stat} index={index} />)}
    </section>
  );
}

function Counter({ stat, index }: { stat: Stat; index: number }) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let observer: IntersectionObserver | null = null;
    const run = () => {
      if (reduce || stat.value <= 0) { setValue(stat.value); return; }
      const start = performance.now();
      const duration = 850;
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(stat.value * eased));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { run(); observer?.disconnect(); }
      }, { threshold: 0.4 });
      observer.observe(node);
    } else run();
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [stat.value]);
  return (
    <div className={`min-w-0 px-2 py-4 text-center sm:px-4 ${index > 0 ? "border-l border-slate-100" : ""}`}>
      <p ref={ref} className="text-xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-2xl">{value.toLocaleString("en-US")}</p>
      <p className="mt-1 text-[11px] font-medium text-slate-500 sm:text-xs">{stat.label}</p>
    </div>
  );
}

export function CategoryCards({ categories }: { categories: { id: string; name: string; slug: string }[] }) {
  const [search, setSearch] = useState("");
  const filteredCategories = categories.filter((category) => category.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const palettes = [
    "from-indigo-50 to-blue-50 text-indigo-700",
    "from-violet-50 to-fuchsia-50 text-violet-700",
    "from-sky-50 to-cyan-50 text-sky-700",
    "from-emerald-50 to-teal-50 text-emerald-700",
    "from-amber-50 to-orange-50 text-amber-700",
    "from-rose-50 to-pink-50 text-rose-700",
  ];
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100">
        <UiIcon name="search" size={17} className="text-slate-400" />
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ক্যাটাগরি খুঁজুন…" aria-label="ক্যাটাগরি খুঁজুন" className="h-10 min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" />
        {search && <button type="button" onClick={() => setSearch("")} aria-label="সার্চ মুছুন" className="grid h-8 w-8 place-items-center rounded-md text-indigo-700 hover:bg-indigo-50"><UiIcon name="x" size={15} /></button>}
      </label>
      {filteredCategories.length > 0 ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
      {filteredCategories.map((category, index) => (
        <Link key={category.id} href={`/exams?category=${encodeURIComponent(category.slug)}`} className={`group rounded-2xl border border-slate-200/80 bg-gradient-to-br ${palettes[index % palettes.length]} p-3 shadow-sm shadow-slate-200/30 ${motionSafe} hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500`}>
          <span className="flex items-center justify-between gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/90 text-base font-bold shadow-sm"><UiIcon name={["book-open","clipboard-list","graduation-cap","briefcase","heart-pulse","globe"][index % 6]} size={19} /></span><UiIcon name="arrow-up-right" size={17} className="opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
          <span className="mt-3 block text-sm font-bold leading-5 text-slate-900">{category.name}</span>
          <span className="mt-1 block text-[11px] font-medium text-slate-500">পরীক্ষা দেখুন</span>
        </Link>
      ))}
      </div> : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">এই নামে কোনো ক্যাটাগরি পাওয়া যায়নি। অন্য নামে খুঁজুন।</p>}
    </div>
  );
}

export function DailyChallenge({ question }: { question: Question | null }) {
  const [selected, setSelected] = useState("");
  const [answer, setAnswer] = useState<DailyAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setSelected("");
    setAnswer(null);
    setRevealed(false);
    setError("");
  }, [question?.id]);

  async function checkAnswer() {
    if (!question || !selected || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/questions/answers?ids=${encodeURIComponent(question.id)}`, { cache: "force-cache" });
      if (!response.ok) throw new Error("উত্তর লোড করা যায়নি। আবার চেষ্টা করুন।");
      const payload = await response.json() as { answers?: Record<string, DailyAnswer> };
      const result = payload.answers?.[question.id];
      if (!result?.correct_option?.id) throw new Error("এই প্রশ্নের উত্তর এখন পাওয়া যাচ্ছে না।");
      setAnswer(result);
      setRevealed(true);
      recordDailyPractice();
    } catch (err) {
      setError(err instanceof Error ? err.message : "একটি সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

  if (!question) return null;
  const isCorrect = revealed && answer?.correct_option?.id === selected;
  return (
    <section aria-labelledby="daily-challenge-title" className="overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-violet-50 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100/80 px-4 py-3">
        <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-indigo-700">Daily learning challenge</p><h2 id="daily-challenge-title" className="mt-0.5 text-base font-extrabold text-slate-950">আজকের প্রশ্ন</h2></div>
        <span className="rounded-full bg-white px-3 py-1 text-[10px] font-bold text-indigo-700 shadow-sm">১টি MCQ · ১টি লক্ষ্য</span>
      </div>
      <div className="p-4">
        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500">{question.subject && <span className="rounded-full bg-white px-2 py-1">{question.subject}</span>}{question.topic && <span className="rounded-full bg-white px-2 py-1">{question.topic}</span>}<span className="rounded-full bg-white px-2 py-1">{question.language}</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm font-semibold leading-6 text-slate-900">{question.prompt}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {question.options.map((option, index) => {
            const correct = revealed && answer?.correct_option?.id === option.id;
            const wrong = revealed && selected === option.id && !correct;
            return <button key={option.id} type="button" disabled={revealed} onClick={() => setSelected(option.id)} className={`flex min-h-11 items-start gap-2 rounded-xl border p-3 text-left text-xs leading-5 ${correct ? "border-emerald-300 bg-emerald-50 text-emerald-900" : wrong ? "border-rose-300 bg-rose-50 text-rose-900" : selected === option.id ? "border-indigo-400 bg-indigo-50 text-indigo-900" : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200"} disabled:cursor-default`}>
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-slate-100 text-[10px] font-bold">{String.fromCharCode(65 + index)}</span><span>{option.text}</span>{correct && <UiIcon name="check" size={16} className="ml-auto shrink-0 text-emerald-700" />}
            </button>;
          })}
        </div>
        {error && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{error}</p>}
        {revealed && answer && <div className={`mt-3 rounded-xl border p-3 ${isCorrect ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}><p className="text-xs font-bold">{isCorrect ? "সঠিক উত্তর! দারুণ কাজ।" : "চেষ্টা চালিয়ে যান — সঠিক উত্তরটি দেখে নিন।"}</p><p className="mt-1 text-xs leading-5">সঠিক উত্তর: <b>{answer.correct_option?.text}</b></p>{answer.explanation && <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-600">{answer.explanation}</p>}</div>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!revealed ? <button type="button" disabled={!selected || loading} onClick={checkAnswer} className="inline-flex min-h-10 items-center justify-center rounded-xl bg-indigo-700 px-4 text-xs font-bold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50">{loading ? "যাচাই হচ্ছে…" : "উত্তর যাচাই করুন"}</button> : <Link href="/questions" className="inline-flex min-h-10 items-center rounded-xl bg-indigo-700 px-4 text-xs font-bold text-white hover:bg-indigo-800">আরও প্রশ্ন অনুশীলন করুন</Link>}
          <span className="text-[10px] text-slate-500">প্রশ্নব্যাংকের প্রকাশিত প্রশ্ন থেকে</span>
        </div>
      </div>
    </section>
  );
}

type PracticeState = { lastDate: string; streak: number; best: number; total: number };
const STORAGE_KEY = "careerotic-daily-practice-v1";
function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function recordDailyPractice() {
  try {
    const today = todayKey();
    const previous = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as PracticeState | null;
    if (previous?.lastDate === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    const streak = previous?.lastDate === yesterdayKey ? previous.streak + 1 : 1;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ lastDate: today, streak, best: Math.max(previous?.best ?? 0, streak), total: (previous?.total ?? 0) + 1 } satisfies PracticeState));
    window.dispatchEvent(new Event("careerotic-practice-updated"));
  } catch { /* Storage can be unavailable in private browsing; the challenge still works. */ }
}

type LottieAnimationInstance = { destroy: () => void };
type LottieRuntime = { loadAnimation: (options: { container: Element; renderer: "svg"; loop: boolean; autoplay: boolean; animationData: object }) => LottieAnimationInstance };
type LottieWindow = Window & { lottie?: LottieRuntime };

const learningSparkAnimation = {
  v: "5.7.4", fr: 30, ip: 0, op: 60, w: 120, h: 120, nm: "Careerotic learning spark", ddd: 0, assets: [],
  layers: [{
    ddd: 0, ind: 1, ty: 4, nm: "Floating learning spark", sr: 1,
    ks: {
      o: { a: 0, k: 100 }, r: { a: 0, k: 0 },
      p: { a: 1, k: [
        { i: { x: 0.667, y: 1 }, o: { x: 0.333, y: 0 }, t: 0, s: [60, 64, 0], e: [60, 52, 0] },
        { i: { x: 0.667, y: 1 }, o: { x: 0.333, y: 0 }, t: 30, s: [60, 52, 0], e: [60, 64, 0] },
        { t: 60, s: [60, 64, 0] },
      ] },
      a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0,
    shapes: [{ ty: "gr", it: [
      { d: 1, ty: "el", s: { a: 0, k: [42, 42] }, p: { a: 0, k: [0, 0] }, nm: "Spark circle" },
      { ty: "fl", c: { a: 0, k: [0.31, 0.27, 0.9, 1] }, o: { a: 0, k: 100 }, r: 1, nm: "Indigo fill" },
      { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 }, nm: "Transform" },
    ], nm: "Spark" }],
    ip: 0, op: 60, st: 0, bm: 0,
  }],
  markers: [],
};

export function LazyLottieAnimation() {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    let instance: LottieAnimationInstance | null = null;
    let observer: IntersectionObserver | null = null;
    let cancelled = false;
    const mount = () => {
      if (cancelled) return;
      const runtime = (window as LottieWindow).lottie;
      if (!runtime || !container.current) return;
      instance = runtime.loadAnimation({ container: container.current, renderer: "svg", loop: true, autoplay: true, animationData: learningSparkAnimation });
      setReady(true);
    };
    const load = () => {
      const existing = document.querySelector<HTMLScriptElement>("script[data-careerotic-lottie]");
      if ((window as LottieWindow).lottie) { mount(); return; }
      if (existing) {
        existing.addEventListener("load", mount, { once: true });
        existing.addEventListener("error", () => undefined, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js";
      script.async = true;
      script.dataset.careeroticLottie = "true";
      script.onload = mount;
      document.head.appendChild(script);
    };
    if (!("IntersectionObserver" in window)) load();
    else {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { observer?.disconnect(); load(); }
      }, { rootMargin: "160px" });
      observer.observe(node);
    }
    return () => { cancelled = true; observer?.disconnect(); instance?.destroy(); };
  }, []);
  return <div ref={container} aria-hidden="true" className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-indigo-50 text-indigo-700">{!ready && <svg viewBox="0 0 24 24" className="h-6 w-6 motion-safe:animate-pulse" fill="none"><path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>}</div>;
}

export function LearningHabitCard() {
  const [progress, setProgress] = useState<PracticeState | null>(null);
  useEffect(() => {
    const read = () => {
      try { setProgress(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as PracticeState | null); }
      catch { setProgress(null); }
    };
    read();
    window.addEventListener("careerotic-practice-updated", read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener("careerotic-practice-updated", read); window.removeEventListener("storage", read); };
  }, []);
  const streak = progress?.streak ?? 0;
  const badges = [
    { title: "শুরু", detail: "১ দিন অনুশীলন", unlocked: (progress?.total ?? 0) >= 1, icon: "sparkles" },
    { title: "ধারাবাহিক", detail: "৩ দিনের streak", unlocked: streak >= 3, icon: "flame" },
    { title: "অধ্যবসায়ী", detail: "৭ দিনের streak", unlocked: streak >= 7, icon: "medal" },
  ];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-indigo-700">Your learning habit</p><h2 className="mt-1 text-base font-extrabold text-slate-950">শেখার ধারাবাহিকতা</h2><p className="mt-1 text-xs text-slate-500">এই ব্রাউজারে সংরক্ষিত দৈনিক চ্যালেঞ্জের হিসাব</p></div><LazyLottieAnimation /></div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xl font-extrabold tabular-nums text-slate-950">{streak}</p><p className="text-[10px] text-slate-500">বর্তমান streak</p></div>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xl font-extrabold tabular-nums text-slate-950">{progress?.best ?? 0}</p><p className="text-[10px] text-slate-500">সেরা streak</p></div>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xl font-extrabold tabular-nums text-slate-950">{progress?.total ?? 0}</p><p className="text-[10px] text-slate-500">মোট দিন</p></div>
      </div>
      <div className="mt-4"><p className="text-xs font-bold text-slate-800">আপনার ব্যাজ</p><div className="mt-2 grid grid-cols-3 gap-2">{badges.map((badge) => <div key={badge.title} className={`rounded-xl border p-2 text-center ${badge.unlocked ? "border-amber-200 bg-amber-50" : "border-slate-100 bg-slate-50 opacity-60"}`}><span className="inline-grid h-8 w-8 place-items-center rounded-full bg-white/80 text-amber-700"><UiIcon name={badge.unlocked ? badge.icon : "lock"} size={18} /></span><p className="mt-1 text-[10px] font-bold text-slate-800">{badge.title}</p><p className="mt-0.5 text-[9px] leading-3 text-slate-500">{badge.detail}</p></div>)}</div></div>
      <p className="mt-3 text-[10px] leading-4 text-slate-400">নোট: এই streak শুধু এই browser/device-এ দৈনিক চ্যালেঞ্জ সম্পন্ন করার ভিত্তিতে গণনা করা হয়; অ্যাকাউন্টের exam history নয়।</p>
    </section>
  );
}
