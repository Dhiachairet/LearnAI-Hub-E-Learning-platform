import {
  BookmarkSquareIcon,
  ChatBubbleLeftRightIcon,
  CheckBadgeIcon,
  RectangleStackIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import { cn } from '../../lib/cn';
import { Badge, DisplayHeading, Eyebrow, Reveal, RevealGroup, RevealItem } from '../ui';

type Step = {
  title: string;
  body: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tags: string[];
};

const steps: Step[] = [
  {
    title: 'Enrol in a course',
    body: 'Pick a course from the catalogue and join it in one click. Your progress is saved as you go.',
    icon: BookmarkSquareIcon,
    tags: ['One click', 'Self-paced'],
  },
  {
    title: 'Study each lesson',
    body: 'Read the PDFs, watch the videos and work through the images, then mark each lesson done when it clicks.',
    icon: RectangleStackIcon,
    tags: ['PDF', 'Video', 'Image'],
  },
  {
    title: 'Ask the AI tutor',
    body: 'Stuck on a paragraph? The tutor knows which course you are in and explains it in plain words, as often as you need.',
    icon: ChatBubbleLeftRightIcon,
    tags: ['Course-aware', 'Any time'],
  },
  {
    title: 'Pass the quiz',
    body: 'Score 70% or more on the course quiz and your certificate is issued straight away, ready to share.',
    icon: CheckBadgeIcon,
    tags: ['70% to pass', 'Certificate'],
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-24">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-32">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <Reveal className="lg:col-span-7">
            <Eyebrow index={1}>How it works</Eyebrow>
            <DisplayHeading className="mt-6 text-ink">
              <span id="how-title">
                From the first lesson to a <em>certificate</em>.
              </span>
            </DisplayHeading>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-4 lg:col-start-9">
            <p className="text-[15px] leading-relaxed text-muted">
              Four steps and no deadlines. Work through a course at your own pace and bring the tutor along whenever
              something doesn&rsquo;t click.
            </p>
          </Reveal>
        </div>

        <RevealGroup as="ol" className="mt-14 grid border-t border-ink sm:mt-20 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <RevealItem
              as="li"
              key={step.title}
              className={cn(
                'flex flex-col border-line py-7 sm:px-6 sm:py-10 lg:px-7',
                i > 0 && 'border-t sm:border-t-0',
                i % 2 === 1 && 'sm:border-l',
                i >= 2 && 'sm:border-t lg:border-t-0',
                i > 0 && 'lg:border-l',
                i % 2 === 0 && 'sm:pl-0 lg:pl-7',
                i === 0 && 'lg:pl-0',
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="font-display text-[72px] leading-[0.78] tabular-nums text-ink sm:text-[104px]" aria-hidden>
                  <span className="text-line-strong">0</span>
                  {i + 1}
                </span>
                <step.icon className="mt-1 h-5 w-5 text-muted" strokeWidth={1.5} aria-hidden />
              </div>
              <h3 className="mt-6 text-lg font-semibold tracking-tight text-ink sm:mt-10">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{step.body}</p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-5 sm:pt-7">
                {step.tags.map((tag) => (
                  <Badge key={tag} tone="outline" mono>
                    {tag}
                  </Badge>
                ))}
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
