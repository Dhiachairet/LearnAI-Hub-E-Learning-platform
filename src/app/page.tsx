import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { getLandingData } from './components/landing/data';
import { LandingHero } from './components/landing/LandingHero';
import { SubjectMarquee } from './components/landing/SubjectMarquee';
import { HowItWorks } from './components/landing/HowItWorks';
import { TutorSection } from './components/landing/TutorSection';
import { FeaturedCourses } from './components/landing/FeaturedCourses';
import { InstructorsBand } from './components/landing/InstructorsBand';
import { FinalCta } from './components/landing/FinalCta';

// Re-render at most once a minute so new courses and counts show up without a redeploy.
export const revalidate = 60;

export default async function Home() {
  const { latest, featured, subjects, stats } = await getLandingData();

  return (
    <>
      <Navbar />
      <main>
        <LandingHero latest={latest} stats={stats} />
        <SubjectMarquee subjects={subjects} />
        <HowItWorks />
        <TutorSection />
        <FeaturedCourses courses={featured} />
        <InstructorsBand />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
