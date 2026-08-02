"use client";

import { motion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { profile } from "@/data/profile";

export function Hero() {
  return (
    <section
      id="top"
      className="mx-auto flex min-h-[calc(100vh-65px)] max-w-4xl flex-col justify-center px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <p className="mb-4 text-sm font-medium tracking-wide text-accent">
          Hi, I&apos;m
        </p>
        <h1 className="text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          {profile.name}
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">{profile.tagline}</p>

        <a
          href="#about"
          className="mt-12 inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-accent"
        >
          Scroll to learn more
          <motion.span
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <ArrowDown size={16} />
          </motion.span>
        </a>
      </motion.div>
    </section>
  );
}
