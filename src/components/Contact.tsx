"use client";

import { useState } from "react";
import { Mail, Check } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { SiLeetcode } from "react-icons/si";
import { profile } from "@/data/profile";
import { AnimatedSection } from "@/components/AnimatedSection";

const links = [
  {
    label: "GitHub",
    href: profile.social.github,
    icon: FaGithub,
  },
  {
    label: "LinkedIn",
    href: profile.social.linkedin,
    icon: FaLinkedin,
  },
  {
    label: "LeetCode",
    href: profile.social.leetcode,
    icon: SiLeetcode,
  },
];

export function Contact() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    await navigator.clipboard.writeText(profile.social.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatedSection
      id="contact"
      className="mx-auto max-w-4xl scroll-mt-24 px-6 py-24"
    >
      <h2 className="text-sm font-semibold uppercase tracking-widest text-accent">
        Contact
      </h2>

      <p className="mt-6 max-w-xl text-muted">
        Feel free to reach out — I&apos;m always open to chatting about
        projects, opportunities, or anything interesting.
      </p>

      <div className="mt-8 flex flex-wrap gap-4">
        <a
          href={`mailto:${profile.social.email}`}
          className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/50 px-4 py-2 text-sm text-foreground backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
        >
          <Mail size={16} />
          Email
        </a>
        <button
          type="button"
          onClick={handleCopyEmail}
          className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/50 px-4 py-2 text-sm text-foreground backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
        >
          {copied ? <Check size={16} /> : null}
          {copied ? "Copied!" : "Copy email"}
        </button>
        {links.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/50 px-4 py-2 text-sm text-foreground backdrop-blur-sm transition-colors hover:border-accent hover:text-accent"
          >
            <Icon size={16} />
            {label}
          </a>
        ))}
      </div>
    </AnimatedSection>
  );
}
