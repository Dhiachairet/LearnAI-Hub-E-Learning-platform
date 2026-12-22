'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckBadgeIcon,
  CheckIcon,
  LockClosedIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { cn } from '@/app/lib/cn';
import { Badge, Button, Eyebrow, Notice, Panel, ProgressRing, SegmentedProgress } from '@/app/components/ui';
import { pad, passMark, plural } from './materials';
import type { QuizAttemptSummary, QuizQuestion, QuizResultItem, QuizSubmission } from './types';

const letter = (i: number) => String.fromCharCode(65 + i);

type Phase = 'intro' | 'taking' | 'result';

export interface QuizPanelProps {
  questions: QuizQuestion[];
  attempts: QuizAttemptSummary[];
  /** Every lesson is done (or the course was already completed), so the quiz is unlocked. */
  unlocked: boolean;
  remainingLessons: number;
  passed: boolean;
  preview?: boolean;
  submitting: boolean;
  certificateLoading: boolean;
  onSubmit: (answers: number[]) => Promise<QuizSubmission | { error: string }>;
  onGoToLessons: () => void;
  onViewCertificate: () => void;
}

export function QuizPanel(props: QuizPanelProps) {
  const { questions, attempts, unlocked, remainingLessons, passed, preview, submitting, onSubmit } = props;
  const total = questions.length;
  const passing = passMark(total);

  const [phase, setPhase] = useState<Phase>('intro');
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [index, setIndex] = useState(0);
  const [submission, setSubmission] = useState<QuizSubmission | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answeredCount = answers.filter((a) => a !== undefined).length;
  const allAnswered = total > 0 && answeredCount === total;

  const start = () => {
    if (answeredCount === 0 || submission) {
      setAnswers([]);
      setIndex(0);
    }
    setSubmission(null);
    setError(null);
    setPhase('taking');
  };

  const choose = useCallback(
    (option: number) => {
      setAnswers((prev) => {
        const next = [...prev];
        next[index] = option;
        return next;
      });
    },
    [index],
  );

  const submit = async () => {
    if (!allAnswered || submitting) return;
    setError(null);
    const result = await onSubmit(answers as number[]);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setSubmission(result);
    setPhase('result');
  };

  // Keyboard: A–D / 1–9 pick an option while answering.
  useEffect(() => {
    if (phase !== 'taking') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      const options = questions[index]?.options.length ?? 0;
      const key = e.key.toLowerCase();
      const pick = /^[1-9]$/.test(key) ? Number(key) - 1 : /^[a-z]$/.test(key) ? key.charCodeAt(0) - 97 : -1;
      if (pick >= 0 && pick < options) {
        e.preventDefault();
        choose(pick);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, index, questions, choose]);

  if (total === 0) return null;

  if (preview) return <QuizPreview questions={questions} passing={passing} />;

  if (!unlocked) {
    return (
      <Panel className="p-6 sm:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink-2">
          <LockClosedIcon className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <h2 className="mt-6 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
          The quiz unlocks <em className="italic">soon</em>
        </h2>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
          Mark every lesson as done to take the final quiz — {plural(remainingLessons, 'lesson', 'lessons')} to go.
        </p>
        <Button className="mt-8" onClick={props.onGoToLessons} trailing={<ArrowRightIcon className="h-4 w-4" />}>
          Continue learning
        </Button>
      </Panel>
    );
  }

  if (phase === 'result' && submission) {
    return (
      <QuizResults
        questions={questions}
        submission={submission}
        certificateLoading={props.certificateLoading}
        onRetake={start}
        onGoToLessons={props.onGoToLessons}
        onViewCertificate={props.onViewCertificate}
      />
    );
  }

  if (phase === 'taking') {
    const question = questions[index];
    const selected = answers[index];
    const last = index === total - 1;
    return (
      <Panel padded={false}>
        <div className="flex items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
          <p className="eyebrow text-muted">
            Question <span className="text-ink">{pad(index + 1)}</span> / {pad(total)}
          </p>
          <Button variant="ghost" size="sm" onClick={() => setPhase('intro')} leading={<XMarkIcon className="h-4 w-4" />}>
            Exit quiz
          </Button>
        </div>
        <div className="mt-4 px-5 sm:px-8">
          <SegmentedProgress total={total} done={answeredCount} />
        </div>

        <QuestionBlock
          key={question._id ?? index}
          question={question}
          selected={selected}
          onChoose={choose}
        />

        {error && (
          <div className="px-5 pb-4 sm:px-8">
            <Notice tone="danger" onDismiss={() => setError(null)}>
              {error}
            </Notice>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3.5 sm:px-6">
          <Button
            variant="ghost"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0 || submitting}
            leading={<ArrowLeftIcon className="h-4 w-4" />}
          >
            Previous
          </Button>
          <span className="hidden font-mono text-xs tabular-nums text-muted sm:inline">
            {answeredCount}/{total} answered
          </span>
          {last ? (
            <Button variant="accent" onClick={submit} loading={submitting} disabled={!allAnswered}>
              {submitting ? 'Grading…' : 'Submit answers'}
            </Button>
          ) : (
            <Button
              onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
              disabled={selected === undefined}
              trailing={<ArrowRightIcon className="h-4 w-4" />}
            >
              Next
            </Button>
          )}
        </div>
      </Panel>
    );
  }

  // Intro
  const latest = attempts[0];
  const best = attempts.filter((a) => a.passed).sort((a, b) => b.score - a.score)[0];

  if (passed) {
    return (
      <Panel className="p-6 sm:p-8">
        <Eyebrow>Final quiz</Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
          Quiz <em className="italic">passed</em>
        </h2>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
          {best
            ? `Your best score is ${best.score} of ${best.totalQuestions} (${best.percentage}%).`
            : 'You passed the final quiz for this course.'}{' '}
          Your certificate is ready.
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          <Button
            variant="accent"
            onClick={props.onViewCertificate}
            loading={props.certificateLoading}
            leading={<CheckBadgeIcon className="h-4 w-4" strokeWidth={1.8} />}
          >
            View certificate
          </Button>
          <Button variant="outline" onClick={start}>
            Practise again
          </Button>
        </div>
      </Panel>
    );
  }

  return (
    <Panel padded={false} className="overflow-hidden">
      <div className="p-6 sm:p-8">
        <Eyebrow>Final quiz</Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
          Check what you’ve <em className="italic">learned</em>
        </h2>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
          {plural(total, 'multiple-choice question', 'multiple-choice questions')}, one at a time. Get {passing} or more
          right to pass and earn your certificate — retake it as often as you need.
        </p>
      </div>
      <dl className="grid grid-cols-3 border-t border-line">
        {[
          { term: 'Questions', value: total },
          { term: 'Pass mark', value: `${passing}/${total}` },
          { term: 'Attempts', value: attempts.length },
        ].map((item, i) => (
          <div key={item.term} className={cn('px-5 py-4 sm:px-8', i > 0 && 'border-l border-line')}>
            <dt className="eyebrow text-muted">{item.term}</dt>
            <dd className="mt-2 font-display text-3xl leading-none tabular-nums text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/50 px-5 py-4 sm:px-8">
        {latest ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            Last attempt
            <Badge tone={latest.passed ? 'success' : 'danger'}>
              {latest.score}/{latest.totalQuestions} · {latest.passed ? 'passed' : 'not passed'}
            </Badge>
          </p>
        ) : (
          <p className="text-sm text-muted">Tip: press A–D to pick an answer.</p>
        )}
        <Button variant="accent" onClick={start} trailing={<ArrowRightIcon className="h-4 w-4" />}>
          {answeredCount > 0 ? 'Resume quiz' : latest ? 'Retake quiz' : 'Start quiz'}
        </Button>
      </div>
    </Panel>
  );
}

function QuestionBlock({
  question,
  selected,
  onChoose,
}: {
  question: QuizQuestion;
  selected: number | undefined;
  onChoose: (option: number) => void;
}) {
  const headingId = useId();
  return (
    <div className="px-5 pb-8 pt-8 sm:px-8 sm:pt-10">
      <h3 id={headingId} className="max-w-3xl font-display text-[28px] leading-[1.08] text-ink sm:text-[34px]">
        {question.question}
      </h3>
      <div role="radiogroup" aria-labelledby={headingId} className="mt-8 grid gap-2.5">
        {question.options.map((option, i) => {
          const active = selected === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChoose(i)}
              className={cn(
                'group flex w-full items-center gap-4 rounded-xl border px-4 py-4 text-left transition-[border-color,background-color,box-shadow] duration-200 sm:px-5',
                active
                  ? 'border-ink bg-card shadow-[inset_0_0_0_1px_var(--color-ink)]'
                  : 'border-line bg-card/60 hover:border-line-strong hover:bg-card',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-colors',
                  active ? 'border-ink bg-ink text-paper' : 'border-line text-muted group-hover:border-line-strong',
                )}
              >
                {letter(i)}
              </span>
              <span className={cn('flex-1 text-[15px] leading-snug', active ? 'text-ink' : 'text-ink-2')}>{option}</span>
              <span
                aria-hidden
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg transition-opacity',
                  active ? 'opacity-100' : 'opacity-0',
                )}
              >
                <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function QuizResults({
  questions,
  submission,
  certificateLoading,
  onRetake,
  onGoToLessons,
  onViewCertificate,
}: {
  questions: QuizQuestion[];
  submission: QuizSubmission;
  certificateLoading: boolean;
  onRetake: () => void;
  onGoToLessons: () => void;
  onViewCertificate: () => void;
}) {
  const { attempt, results } = submission;
  const [reviewing, setReviewing] = useState(false);
  const passing = attempt.passingScore ?? passMark(attempt.totalQuestions);

  return (
    <div className="space-y-4">
      <Panel tone="night" padded={false} className="relative overflow-hidden">
        <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative grid items-center gap-8 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10 sm:p-10">
          <ProgressRing value={attempt.percentage} size={156} stroke={6} tone="night" className="mx-auto sm:mx-0">
            <span className="font-display text-[56px] leading-none tabular-nums text-bone">
              {attempt.percentage}
              <span className="text-2xl text-bone-muted">%</span>
            </span>
          </ProgressRing>
          <div>
            <p className={cn('eyebrow flex items-center gap-2', attempt.passed ? 'text-brand-on-night' : 'text-bone-muted')}>
              <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', attempt.passed ? 'bg-brand-on-night' : 'bg-ember')} />
              {attempt.passed ? 'Passed' : 'Not passed yet'}
            </p>
            <h2 className="mt-4 font-display text-4xl leading-[0.95] text-bone sm:text-5xl">
              {attempt.passed ? (
                <>
                  You <em className="italic">passed</em> the quiz.
                </>
              ) : (
                <>
                  Not quite <em className="italic">there</em> yet.
                </>
              )}
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-bone-muted">
              {attempt.score} of {attempt.totalQuestions} correct — the pass mark is {passing}.{' '}
              {attempt.passed
                ? 'Your certificate is ready.'
                : 'Look back over the lessons and try again. There’s no limit on retakes.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {attempt.passed ? (
                <Button
                  variant="accent"
                  onClick={onViewCertificate}
                  loading={certificateLoading}
                  leading={<CheckBadgeIcon className="h-4 w-4" strokeWidth={1.8} />}
                >
                  View certificate
                </Button>
              ) : (
                <>
                  <Button variant="night" onClick={onRetake}>
                    Retake quiz
                  </Button>
                  <Button variant="night-outline" onClick={onGoToLessons}>
                    Back to lessons
                  </Button>
                </>
              )}
              <Button variant="night-outline" onClick={() => setReviewing((v) => !v)} aria-expanded={reviewing}>
                {reviewing ? 'Hide answers' : 'Review answers'}
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      {reviewing && <AnswerReview questions={questions} results={results} score={attempt.score} />}
    </div>
  );
}

function AnswerReview({
  questions,
  results,
  score,
}: {
  questions: QuizQuestion[];
  results: QuizResultItem[];
  score: number;
}) {
  return (
    <Panel padded={false}>
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-8">
        <p className="eyebrow text-muted">Answer review</p>
        <p className="font-mono text-xs tabular-nums text-ink-2">
          {score}/{results.length} correct
        </p>
      </div>
      <ol className="divide-y divide-line">
        {results.map((result) => {
          const question = questions[result.questionIndex];
          if (!question) return null;
          return (
            <li key={result.questionIndex} className="flex gap-4 px-5 py-6 sm:px-8">
              <span
                className={cn(
                  'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                  result.isCorrect ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
                )}
                role="img"
                aria-label={result.isCorrect ? 'Correct' : 'Incorrect'}
              >
                {result.isCorrect ? (
                  <CheckIcon className="h-4 w-4" strokeWidth={2.2} />
                ) : (
                  <XMarkIcon className="h-4 w-4" strokeWidth={2.2} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="eyebrow text-muted">Question {pad(result.questionIndex + 1)}</p>
                <p className="mt-1.5 text-[15px] font-medium leading-snug text-ink">{question.question}</p>
                <ul className="mt-3 space-y-1.5">
                  {question.options.map((option, i) => {
                    const correct = i === result.correctAnswer;
                    const chosen = i === result.selectedAnswer;
                    return (
                      <li
                        key={i}
                        className={cn(
                          'flex flex-wrap items-start gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm leading-snug',
                          correct
                            ? 'border-success/25 bg-success-soft text-success'
                            : chosen
                              ? 'border-danger/25 bg-danger-soft text-danger'
                              : 'border-transparent text-muted',
                        )}
                      >
                        <span className="mt-px font-mono text-xs">{letter(i)}</span>
                        <span className="min-w-0 flex-1">{option}</span>
                        {(correct || chosen) && (
                          <span className="eyebrow mt-0.5 w-full shrink-0 pl-5 text-[10px] sm:w-auto sm:pl-0">
                            {correct && chosen ? 'Your answer · correct' : correct ? 'Correct answer' : 'Your answer'}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function QuizPreview({ questions, passing }: { questions: QuizQuestion[]; passing: number }) {
  return (
    <Panel padded={false}>
      <div className="border-b border-line p-6 sm:p-8">
        <Eyebrow>Final quiz · preview</Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[0.95] text-ink">
          {plural(questions.length, 'question', 'questions')}
        </h2>
        <p className="mt-3 text-sm text-muted">
          Students answer one question at a time and need {passing}/{questions.length} to pass. Answers are graded on
          the server and never shown before submission.
        </p>
      </div>
      <ol className="divide-y divide-line">
        {questions.map((q, i) => (
          <li key={q._id ?? i} className="flex gap-4 px-6 py-5 sm:px-8">
            <span className="font-mono text-xs tabular-nums text-muted">{pad(i + 1)}</span>
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-ink">{q.question}</p>
              <ul className="mt-2 grid gap-1 text-sm text-muted sm:grid-cols-2">
                {q.options.map((o, oi) => (
                  <li key={oi}>
                    <span className="font-mono text-xs">{letter(oi)}</span> {o}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
