import { PortfolioNav } from '@/components/portfolio/PortfolioNav';
import { Hero } from '@/components/portfolio/Hero';
import { StackMarquee } from '@/components/portfolio/StackMarquee';
import { Work } from '@/components/portfolio/Work';
import { About } from '@/components/portfolio/About';
import { Stack } from '@/components/portfolio/Stack';
import { Experience } from '@/components/portfolio/Experience';
import { Contact } from '@/components/portfolio/Contact';

export default function PortfolioPage() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/15 selection:text-foreground">
      <PortfolioNav />
      <main>
        <Hero />
        <StackMarquee />
        <Work />
        <About />
        <Stack />
        <Experience />
        <Contact />
      </main>
    </div>
  );
}
