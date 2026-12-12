import { Nav } from '../components/landing/Nav';
import { Hero } from '../components/landing/Hero';
import { ScrollStory } from '../components/landing/ScrollStory';
import { Levers } from '../components/landing/Levers';
import { PromiseSection } from '../components/landing/PromiseSection';
import { ProductFrame } from '../components/landing/ProductFrame';
import { Results } from '../components/landing/Results';
import { Safety } from '../components/landing/Safety';
import { CopilotPreview } from '../components/landing/CopilotPreview';
import { FooterCta } from '../components/landing/FooterCta';
import { Pipeline } from '../components/landing/Pipeline';
import { Compare } from '../components/landing/Compare';

export default function Landing() {
  return (
    <div className="min-h-screen bg-night text-fg antialiased selection:bg-glow/25 selection:text-fg">
      <Nav />
      <main>
        <Hero />
        <ScrollStory />
        <div id="results" className="scroll-mt-20">
          <Results />
        </div>
        <Levers />
        <Pipeline />
        <PromiseSection />
        <ProductFrame />
        <Compare />
        <Safety />
        <CopilotPreview />
      </main>
      <FooterCta />
    </div>
  );
}
