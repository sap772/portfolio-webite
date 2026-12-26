import Image from "next/image";
import { Download } from "lucide-react";
import { profile } from "@/data/profile";
import { AnimatedSection } from "@/components/AnimatedSection";

export function About() {
  return (
    <AnimatedSection
      id="about"
      className="mx-auto max-w-4xl scroll-mt-24 px-6 py-24"
    >
      <h2 className="text-sm font-semibold uppercase tracking-widest text-accent">
        About
      </h2>

      <div className="mt-6 grid grid-cols-1 gap-12 sm:grid-cols-[200px_1fr]">
        <div className="flex flex-col items-start gap-4">
          <div className="h-40 w-40 overflow-hidden rounded-full border border-border bg-card">
            <Image
              src={profile.photoSrc}
              alt={profile.name}
              width={160}
              height={160}
              className="h-full w-full object-cover"
              priority
            />
          </div>
          <a
            href={profile.resumeSrc}
            download
            className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/50 px-4 py-2 text-sm text-foreground backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
          >
            <Download size={16} />
            Resume
          </a>
        </div>

        <div className="space-y-10">
          <div className="space-y-4 text-muted">
            {profile.bio.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">
              Skills
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-border/80 bg-background/45 px-3 py-1 text-sm text-foreground backdrop-blur-sm"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted">
              Education
            </h3>
            <ul className="mt-3 space-y-4">
              {profile.education.map((entry) => (
                <li
                  key={entry.institution}
                  className="border-l-2 border-border pl-4"
                >
                  <p className="font-medium text-foreground">
                    {entry.degree}
                  </p>
                  <p className="text-sm text-muted">
                    {entry.institution} · {entry.years}
                  </p>
                  {entry.notes && (
                    <p className="mt-1 text-sm text-muted">{entry.notes}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AnimatedSection>
  );
}
