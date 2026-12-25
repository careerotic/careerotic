"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";

type Option = { id?: string; option_id?: string; text?: string; option_text?: string; option_order?: number };
type Question = { question_id?: string; id?: string; prompt?: string; question_text?: string; options?: Option[]; selected_option_id?: string | null; question_order?: number };
type ExamInfo = { title?: string; description?: string | null; durationMinutes?: number; correctMarks?: number; negativeMarks?: number };
type Payload = { attemptId?: string; questions?: Question[]; error?: string; state?: "expired" | "completed"; redirectTo?: string; expiresAt?: string; serverNow?: string; resumed?: boolean; exam?: ExamInfo };
type SaveState = "saving" | "saved" | "error";

const questionIdOf = (question: Question) => question.question_id ?? question.id ?? "";

export default function ExamAttemptPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [attemptId, setAttemptId] = useState("");
  const [exam, setExam] = useState<ExamInfo>({});
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<Record<string, SaveState>>({});
  const [deadline, setDeadline] = useState<number | null>(null);
  const [serverOffset, setServerOffset] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [navigatorFilter, setNavigatorFilter] = useState<"all" | "unanswered" | "answered">("all");
  const infoCardRef = useRef<HTMLDivElement | null>(null);
  const infoToggleRef = useRef<HTMLButtonElement | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestVersions = useRef<Record<string, number>>({});
  const saveQueues = useRef<Record<string, Promise<void>>>({});
  const selectedRef = useRef<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/exam/" + encodeURIComponent(params.slug) + "/attempt", { method: "POST", cache: "no-store" });
      const payload = await response.json() as Payload;
      if (payload.redirectTo) { router.replace(payload.redirectTo); return; }
      if (payload.state === "expired") { setExpired(true); setError(payload.error || "This attempt has expired."); return; }
      if (payload.state === "completed") { setNotice(payload.error || "This exam has already been submitted, but its result cannot be opened from this browser."); throw new Error(payload.error || "This exam has already been submitted."); }
      if (!response.ok) throw new Error(payload.error || "Unable to start or resume the attempt.");
      if (!payload.attemptId || !Array.isArray(payload.questions)) throw new Error("The server returned an invalid attempt response.");
      setAttemptId(payload.attemptId);
      setExam(payload.exam ?? {});
      setExpired(false);
      setDeadline(payload.expiresAt ? new Date(payload.expiresAt).getTime() : null);
      setServerOffset(payload.serverNow ? new Date(payload.serverNow).getTime() - Date.now() : 0);
      const ordered = [...payload.questions].sort((a, b) => Number(a.question_order ?? 0) - Number(b.question_order ?? 0));
      setQuestions(ordered);
      const restored = Object.fromEntries(ordered.flatMap((question) => {
        const id = questionIdOf(question);
        return id && question.selected_option_id ? [[id, question.selected_option_id]] : [];
      }));
      selectedRef.current = restored;
      setSelected(restored);
      setSaveState({});
      requestVersions.current = {};
      saveQueues.current = {};
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to start this exam.");
    } finally {
      setLoading(false);
    }
  }, [params.slug, router]);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback((questionId: string, optionId: string) => {
    if (!questionId || !optionId || expired || remaining === 0 || submitting) return;
    const version = (requestVersions.current[questionId] ?? 0) + 1;
    requestVersions.current[questionId] = version;
    selectedRef.current = { ...selectedRef.current, [questionId]: optionId };
    setSelected((old) => ({ ...old, [questionId]: optionId }));
    setSaveState((old) => ({ ...old, [questionId]: "saving" }));
    setError("");
    setNotice("");

    // Serialize writes for the same question. The latest user selection is
    // therefore the last write sent to the database, even on a slow network.
    const previousWrite = saveQueues.current[questionId] ?? Promise.resolve();
    const operation = previousWrite.catch(() => undefined).then(async () => {
      try {
        const response = await fetch("/api/exam/attempt/answer", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId, optionId }),
        });
        const payload = await response.json() as { error?: string; saved?: boolean };
        if (!response.ok || !payload.saved) {
          if (response.status === 409 && /expired|no longer in progress|deadline/i.test(payload.error ?? "")) {
            setExpired(true);
          }
          throw new Error(payload.error || "Answer could not be saved. Retry the selected answer.");
        }
        if (requestVersions.current[questionId] === version) {
          setSaveState((old) => ({ ...old, [questionId]: "saved" }));
          setNotice("All changes are saved on the server.");
        }
      } catch (cause) {
        if (requestVersions.current[questionId] === version) {
          setSaveState((old) => ({ ...old, [questionId]: "error" }));
          setError(cause instanceof Error ? cause.message : "Answer could not be saved. Please retry.");
        }
      }
    });
    saveQueues.current[questionId] = operation;
    return operation;
  }, [expired, remaining, submitting]);

  const answeredCount = Object.keys(selected).filter((id) => Boolean(selected[id])).length;
  const pendingCount = Object.values(saveState).filter((state) => state === "saving").length;
  const failedCount = Object.values(saveState).filter((state) => state === "error").length;
  const unansweredCount = questions.length - answeredCount;
  const completionPercent = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
  const visibleNavigatorQuestions = questions.map((question, index) => ({ question, index })).filter(({ question }) => {
    const isAnswered = Boolean(selected[questionIdOf(question)]);
    return navigatorFilter === "all" || (navigatorFilter === "answered" ? isAnswered : !isAnswered);
  });
  const goToQuestion = (index: number) => {
    const question = questions[index];
    if (!question) return;
    document.getElementById("question-" + questionIdOf(question))?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveQuestionIndex(index);
  };
  const goToNextUnanswered = () => {
    if (!questions.length) return;
    const nextIndex = Array.from({ length: questions.length }, (_, offset) => (activeQuestionIndex + 1 + offset) % questions.length).find((index) => !selected[questionIdOf(questions[index])]);
    if (nextIndex !== undefined) goToQuestion(nextIndex);
  };

  const submit = useCallback(async () => {
    if (submitting || !attemptId || expired || remaining === 0) return;
    if (pendingCount > 0) {
      setError("Please wait while your answers finish saving.");
      return;
    }
    if (failedCount > 0) {
      setError("At least one answer failed to save. Use Retry on each affected question before submitting.");
      return;
    }
    if (unansweredCount > 0) {
      const first = questions.find((question) => !selected[questionIdOf(question)]);
      setError("Please answer all questions before submitting. " + unansweredCount + " remaining.");
      if (first) document.getElementById("question-" + questionIdOf(first))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/exam/attempt/submit", { method: "POST" });
      const payload = await response.json() as { error?: string };
      if (!response.ok) {
        if (response.status === 409 && /expired|deadline|time|no longer in progress/i.test(payload.error ?? "")) {
          setExpired(true);
        }
        throw new Error(payload.error || "Submission failed.");
      }
      router.replace("/result/" + encodeURIComponent(params.slug));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Submission failed.");
      setSubmitting(false);
    }
  }, [attemptId, expired, failedCount, params.slug, pendingCount, questions, remaining, router, selected, submitting, unansweredCount]);

  useEffect(() => {
    if (!isInfoOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (infoCardRef.current?.contains(target) || infoToggleRef.current?.contains(target)) return;
      setIsInfoOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsInfoOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isInfoOpen]);

  useEffect(() => {
    if (!questions.length || typeof IntersectionObserver === "undefined") return;
    const nodes = questions.map((question) => document.getElementById("question-" + questionIdOf(question))).filter((node): node is HTMLElement => Boolean(node));
    if (!nodes.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
      if (!visible.length) return;
      const index = nodes.indexOf(visible[0].target as HTMLElement);
      if (index >= 0) setActiveQuestionIndex(index);
    }, { rootMargin: "-12% 0px -68% 0px", threshold: 0 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [questions]);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const next = Math.max(0, Math.floor((deadline - (Date.now() + serverOffset)) / 1000));
      setRemaining(next);
      if (next === 0) {
        setExpired(true);
        setError("Time has expired. The database does not accept submissions after the attempt deadline.");
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, serverOffset]);

  if (loading) return (
    <main className="mx-auto w-full min-w-0 max-w-5xl overflow-x-clip px-2 py-3 sm:px-4 sm:py-4" aria-busy="true" aria-live="polite">
      <div className="sticky top-0 z-20 mb-3 min-w-0 border-b border-slate-200 bg-white/95 px-1 py-3 sm:px-2">
        <Skeleton className="h-4 w-40 rounded bg-slate-200" />
        <Skeleton className="mt-3 h-2 w-full rounded bg-slate-100" />
      </div>
      <p className="mb-4 text-sm text-slate-600">Restoring your saved exam answers…</p>
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, index) => (
          <section key={index} className="rounded-lg border border-slate-200 p-3 sm:p-4">
            <Skeleton className="mb-4 h-4 w-3/4 rounded bg-slate-200" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Skeleton className="h-10 rounded-md bg-slate-100" />
              <div className="h-10 animate-pulse rounded-md bg-slate-100" />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
  if (error && !questions.length) return <main className="mx-auto w-full min-w-0 max-w-3xl overflow-x-clip px-3 py-5 sm:px-5"><section role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"><h1 className="font-semibold">Exam attempt unavailable</h1><p className="mt-2 text-sm">{error}</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={() => void load()} className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">Try again</button><Link href={"/exam/" + encodeURIComponent(params.slug)} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold">Exam details</Link></div></section></main>;
  if (!questions.length) return <main className="mx-auto max-w-3xl px-3 py-6 sm:px-5"><p>No questions were returned for this attempt.</p><Link className="mt-3 inline-block underline" href={"/exam/" + encodeURIComponent(params.slug)}>Return to exam details</Link></main>;

  const clock = remaining === null ? "—:—" : String(Math.floor(remaining / 60)).padStart(2, "0") + ":" + String(remaining % 60).padStart(2, "0");
  const totalDurationSeconds = Math.max(0, Number(exam.durationMinutes ?? 0) * 60);
  const timeProgress = totalDurationSeconds > 0 && remaining !== null
    ? Math.min(100, Math.max(0, (remaining / totalDurationSeconds) * 100))
    : null;
  const isLowTime = remaining !== null && remaining <= 300;
  const saveStatusLabel = failedCount > 0
    ? failedCount + " answer" + (failedCount === 1 ? "" : "s") + " not saved"
    : pendingCount > 0
      ? pendingCount + " answer" + (pendingCount === 1 ? "" : "s") + " saving"
      : answeredCount > 0 ? "All changes saved" : "No unsaved changes";
  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl overflow-x-clip px-2 pb-4 pt-2 sm:px-4 sm:pb-5 sm:pt-4">
      {isInfoOpen && (
        <div id="exam-information-card" ref={infoCardRef} className="fixed inset-x-3 bottom-24 z-40 mx-auto max-h-[72vh] max-w-2xl overflow-y-auto rounded-2xl shadow-2xl sm:inset-x-auto sm:right-5 sm:top-20 sm:bottom-auto sm:w-[min(42rem,calc(100vw-2.5rem))]">
      <header className="relative min-w-0 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur sm:p-4">
        <button type="button" onClick={() => setIsInfoOpen(false)} aria-label="Close exam information" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-lg leading-none text-slate-600 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">×</button>
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className={"inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold " + (expired ? "bg-red-100 text-red-800" : "bg-emerald-50 text-emerald-800")}>
                <span className={"h-1.5 w-1.5 rounded-full " + (expired ? "bg-red-600" : "animate-pulse bg-emerald-600")} />
                {expired ? "Exam time ended" : "Exam in progress"}
              </span>
              <span className="text-[11px] font-medium text-slate-500">{questions.length} questions</span>
            </div>
            <h1 className="break-words text-base font-bold leading-6 text-slate-950 sm:text-lg">{exam.title || "Exam attempt"}</h1>
            {exam.description && <p className="mt-1 max-w-3xl break-words text-xs leading-5 text-slate-600">{exam.description}</p>}
            <p className="mt-2 text-xs font-medium text-slate-600">
              Correct: <span className="text-slate-900">{exam.correctMarks ?? "—"}</span> marks
              <span className="mx-2 text-slate-300">|</span>
              Negative: <span className="text-slate-900">{exam.negativeMarks ?? "—"}</span> marks
            </p>
          </div>

          <div className={"flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 sm:min-w-[174px] sm:flex-col sm:items-stretch sm:gap-1.5 " + (expired ? "border-red-200 bg-red-50" : isLowTime ? "border-amber-300 bg-amber-50" : "border-indigo-100 bg-indigo-50")}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Time remaining</div>
            <div className={"font-mono text-2xl font-bold tabular-nums tracking-tight " + (expired ? "text-red-700" : isLowTime ? "text-amber-800" : "text-indigo-950")} aria-label={"Time remaining " + clock} aria-live="off">
              {clock}
            </div>
            <div className="text-[10px] text-slate-500">{isLowTime && !expired ? "5 minutes or less" : "Keep an eye on the clock"}</div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <p className="text-[10px] font-medium text-slate-500">Answered</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{answeredCount}<span className="font-medium text-slate-400"> / {questions.length}</span></p>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <p className="text-[10px] font-medium text-slate-500">Remaining questions</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{unansweredCount}</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <p className="text-[10px] font-medium text-slate-500">Save status</p>
            <p className={"mt-0.5 truncate text-xs font-bold " + (failedCount > 0 ? "text-red-700" : pendingCount > 0 ? "text-amber-700" : "text-emerald-700")}>{saveStatusLabel}</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <p className="text-[10px] font-medium text-slate-500">Completion</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{Math.round((answeredCount / questions.length) * 100)}%</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-600">
              <span>Question progress</span>
              <span>{answeredCount} of {questions.length} answered</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount}>
              <div className="h-full rounded-full bg-indigo-600 transition-[width] duration-300" style={{ width: ((answeredCount / questions.length) * 100) + "%" }} />
            </div>
          </div>
          {timeProgress !== null && (
            <div>
              <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-600">
                <span>Time left</span>
                <span>{Math.round(timeProgress)}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Time remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(timeProgress)}>
                <div className={"h-full rounded-full transition-[width] duration-500 " + (isLowTime ? "bg-amber-500" : "bg-sky-500")} style={{ width: timeProgress + "%" }} />
              </div>
            </div>
          )}
        </div>
      </header>
          <section aria-label="Question navigator" className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Question Navigator</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Question {activeQuestionIndex + 1} of {questions.length} · Tap a number to jump</p>
              </div>
              <button type="button" onClick={goToNextUnanswered} disabled={unansweredCount === 0} className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">Next unanswered</button>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter questions">
              {(["all", "unanswered", "answered"] as const).map((filter) => (
                <button key={filter} type="button" onClick={() => setNavigatorFilter(filter)} aria-pressed={navigatorFilter === filter} className={"rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors " + (navigatorFilter === filter ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
                  {filter === "all" ? "All " + questions.length : filter === "answered" ? "Answered " + answeredCount : "Unanswered " + unansweredCount}
                </button>
              ))}
            </div>
            <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Exam completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}>
              <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: completionPercent + "%" }} />
            </div>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 md:grid-cols-10">
              {visibleNavigatorQuestions.map(({ question, index }) => {
                const id = questionIdOf(question);
                const isAnswered = Boolean(selected[id]);
                const hasSaveError = saveState[id] === "error";
                const isCurrent = activeQuestionIndex === index;
                return (
                  <button key={id || index} type="button" aria-current={isCurrent ? "location" : undefined} aria-label={"Go to question " + (index + 1) + (isAnswered ? ", answered" : ", unanswered") + (hasSaveError ? ", save failed" : "")} onClick={() => goToQuestion(index)} className={"relative grid min-h-9 place-items-center rounded-lg border text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 " + (hasSaveError ? "border-red-500 bg-red-50 text-red-800" : isCurrent ? "border-indigo-800 bg-indigo-700 text-white ring-2 ring-indigo-200" : isAnswered ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50")}>
                    {index + 1}
                    {saveState[id] === "saving" && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full border border-white bg-amber-400" />}
                  </button>
                );
              })}
              {visibleNavigatorQuestions.length === 0 && <p className="col-span-full py-4 text-center text-xs text-slate-500">No questions in this filter.</p>}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-emerald-600" /> Answered</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm border border-slate-400 bg-white" /> Unanswered</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-indigo-700" /> Current</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-red-500" /> Save failed</span>
            </div>
          </section>
        </div>
      )}
      <button
        ref={infoToggleRef}
        type="button"
        onClick={() => setIsInfoOpen((open) => !open)}
        aria-label={isInfoOpen ? "Close exam information" : "Open exam information"}
        aria-expanded={isInfoOpen}
        aria-controls="exam-information-card"
        className={"fixed bottom-5 right-4 z-50 grid h-[76px] w-[76px] place-items-center rounded-full shadow-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 sm:bottom-6 sm:right-6 " + (expired ? "bg-red-600 text-white" : isLowTime ? "bg-amber-500 text-slate-950" : "bg-indigo-700 text-white")}
      >
        <span className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from -90deg, " + (expired ? "#fecaca" : isLowTime ? "#fde68a" : "#a5b4fc") + " " + (timeProgress === null ? 0 : timeProgress) + "%, rgba(255,255,255,.2) 0)" }} aria-hidden="true" />
        <span className="relative flex h-[66px] w-[66px] flex-col items-center justify-center rounded-full border border-white/20 bg-inherit leading-none">
          {isInfoOpen ? <span className="text-2xl font-light" aria-hidden="true">×</span> : <><span className="font-mono text-sm font-bold tabular-nums">{clock}</span><span className="mt-1 text-[9px] font-semibold">{answeredCount}/{questions.length} done</span></>}
          <span className="mt-1 text-[8px] font-semibold uppercase tracking-wide">{isInfoOpen ? "Close" : "Controls"}</span>
        </span>
      </button>

      {expired && <section role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><h2 className="font-semibold">This attempt has reached its deadline</h2><p className="mt-1">The frozen database does not allow an expired attempt to be submitted as a result. Your saved answers remain subject to the existing expiry and cleanup rules.</p><Link href={"/exam/" + encodeURIComponent(params.slug)} className="mt-2 inline-block font-semibold underline">Return to exam details</Link></section>}
      {error && <p role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {notice && !error && <p role="status" className="mb-3 text-xs text-emerald-700">{notice}</p>}

      <div className="space-y-3">
        {questions.map((question, index) => {
          const questionId = questionIdOf(question);
          const options = [...(question.options ?? [])].sort((a, b) => Number(a.option_order ?? 0) - Number(b.option_order ?? 0));
          const currentSelection = selected[questionId] ?? "";
          const status = saveState[questionId];
          return (
            <section id={"question-" + questionId} key={questionId || index} className="scroll-mt-40 min-w-0 rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-slate-300 sm:p-4">
              <div className="mb-2 flex min-w-0 items-start gap-2">
                <span className="grid h-7 w-8 shrink-0 place-items-center rounded-md bg-slate-100 text-xs font-bold text-slate-700">{index + 1}</span>
                <h2 className="min-w-0 flex-1 break-words whitespace-pre-line text-sm font-semibold leading-6 text-slate-950 sm:text-base">{question.prompt ?? question.question_text ?? "Question text unavailable"}</h2>
                <span className="shrink-0 pt-1 text-[11px] font-medium text-slate-500" aria-live="polite">
                  {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Not saved" : currentSelection ? "Selected" : ""}
                </span>
              </div>
              <fieldset className="grid gap-1.5 sm:grid-cols-2">
                <legend className="sr-only">Choose one answer for question {index + 1}</legend>
                {options.map((option, optionIndex) => {
                  const optionId = option.id ?? option.option_id ?? "";
                  const text = option.text ?? option.option_text ?? "";
                  const checked = currentSelection === optionId;
                  return (
                    <label key={optionId || optionIndex} className={"flex min-w-0 items-start gap-2.5 rounded-md border px-3 py-2 transition-colors " + (expired || remaining === 0 || submitting ? "cursor-not-allowed opacity-60" : "cursor-pointer") + " " + (checked ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50")}>
                      <input type="radio" name={questionId} value={optionId} checked={checked} disabled={expired || remaining === 0 || submitting || !optionId} onChange={() => { if (optionId) void save(questionId, optionId); }} className="mt-1 shrink-0 accent-indigo-600" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-5 text-slate-800"><b className="mr-1.5 text-xs text-slate-500">{String.fromCharCode(65 + optionIndex)}.</b>{text}</span>
                    </label>
                  );
                })}
              </fieldset>
              {status === "error" && currentSelection && !expired && <button type="button" onClick={() => void save(questionId, currentSelection)} className="mt-2 rounded-md border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50">Retry saving this answer</button>}
            </section>
          );
        })}
      </div>

      <footer className="mt-4 border-t border-slate-200 bg-white px-2 py-3 sm:px-4 sm:py-4">
        <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-center">
          <p className="min-w-0 break-words text-[11px] leading-4 text-slate-600 sm:text-xs">{unansweredCount === 0 ? "All questions answered" : unansweredCount + " unanswered"} · {pendingCount > 0 ? pendingCount + " saving" : failedCount > 0 ? failedCount + " failed to save" : "Server save status up to date"}</p>
          <button onClick={() => {
            if (unansweredCount > 0) {
              void submit();
              return;
            }
            if (window.confirm("Submit this exam? Submission is final and answers cannot be changed afterward.")) void submit();
          }} disabled={submitting || expired || remaining === 0 || pendingCount > 0 || failedCount > 0} className="w-full shrink-0 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto">{submitting ? "Submitting…" : expired ? "Attempt expired" : unansweredCount > 0 ? "Review unanswered" : "Submit exam"}</button>
        </div>
      </footer>
    </main>
  );
}
