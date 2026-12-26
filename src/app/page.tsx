import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { About } from "@/components/About";
import { Projects } from "@/components/Projects";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { SiteBackground } from "@/components/backgrounds/SiteBackground";

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-1 flex-col">
      <SiteBackground />
      <div className="relative z-10 flex min-h-screen flex-1 flex-col">
        <Nav />
        <main className="flex-1">
          <Hero />
          <About />
          <Projects />
          <Contact />
        </main>
        <Footer />
      </div>
    </div>
  );
}
