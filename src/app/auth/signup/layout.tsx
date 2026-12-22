import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Create a LearnAI Hub account to learn or teach.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
