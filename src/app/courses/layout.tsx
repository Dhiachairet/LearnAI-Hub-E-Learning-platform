import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: 'Course catalogue', template: '%s · LearnAI Hub' },
  description: 'Browse self-paced, expert-led courses with quizzes, certificates and an AI tutor.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
