import Navbar from './components/Navbar';
import { ButtonLink } from './components/ui';

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="dot-grid flex min-h-dvh flex-col items-center justify-center px-5 pb-16 pt-28 text-center">
        <p className="eyebrow text-muted">Error 404</p>
        <h1 className="mt-5 font-display text-6xl leading-[0.95] text-ink sm:text-8xl">
          This page took <em className="italic">a wrong turn</em>.
        </h1>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
          The link may be old, or the course may have been removed. The catalogue has everything that&apos;s live.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-2">
          <ButtonLink href="/courses">Browse courses</ButtonLink>
          <ButtonLink href="/" variant="outline">
            Back home
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
