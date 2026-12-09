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

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper text-ink antialiased selection:bg-teal-soft selection:text-ink">
      <Nav />
      <main>
        <Hero />
        <ScrollStory />
        <Levers />
        <PromiseSection />
        <ProductFrame />
        <Results />
        <Safety />
        <CopilotPreview />
      </main>
      <FooterCta />
    </div>
  );
}
