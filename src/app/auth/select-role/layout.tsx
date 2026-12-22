import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Choose your role',
  description: "Choose whether you'll learn or teach on LearnAI Hub.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
