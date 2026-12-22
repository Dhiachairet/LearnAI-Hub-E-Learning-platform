import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to continue your courses on LearnAI Hub.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
