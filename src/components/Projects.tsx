import { projects } from "@/data/projects";
import { AnimatedSection } from "@/components/AnimatedSection";
import { ProjectCard } from "@/components/ProjectCard";

export function Projects() {
  return (
    <AnimatedSection
      id="projects"
      className="mx-auto max-w-4xl scroll-mt-24 px-6 py-24"
    >
      <h2 className="text-sm font-semibold uppercase tracking-widest text-accent">
        Projects
      </h2>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
        {projects.map((project) => (
          <ProjectCard key={project.title} project={project} />
        ))}
      </div>
    </AnimatedSection>
  );
}
