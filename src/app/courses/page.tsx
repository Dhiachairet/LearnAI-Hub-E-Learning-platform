import type { Metadata } from 'next';
import { Suspense } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { CourseCatalog } from './_components/CourseCatalog';
import { CatalogFallback } from './_components/CatalogSkeleton';

export const metadata: Metadata = {
  title: 'Courses',
  description:
    'Browse self-paced, expert-led courses with quizzes, certificates and an AI tutor that knows which lesson you are on.',
};

export default function CoursesPage() {
  return (
    <div className="relative min-h-screen bg-paper">
      <div
        aria-hidden
        className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />
      <Navbar />
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-32 sm:px-8 sm:pb-32 sm:pt-40 xl:px-0">
        <Suspense fallback={<CatalogFallback />}>
          <CourseCatalog />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
