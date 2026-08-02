export type Project = {
  title: string;
  description: string;
  tags: string[];
  githubUrl: string;
  liveUrl?: string;
};

export const projects: Project[] = [
  {
    title: "Tackit",
    description:
      "A calorie tracking app built with React Native, TypeScript, and Expo. Users can estimate their maintenance calories, set a daily calorie goal, and log meals to track progress throughout the day. The app uses SQLite for local data storage, works entirely offline, and the APK is available through GitHub Releases.",
    tags: ["React Native", "TypeScript", "Expo", "SQLite"],
    githubUrl: "https://github.com/sap772/trakit",
  },
  {
    title: "Personal Portfolio Website",
    description:
      "This site — a personal portfolio built with the Next.js App Router, TypeScript, and Tailwind CSS, with Framer Motion for scroll animations and next-themes for light/dark mode.",
    tags: ["Next.js", "TypeScript", "Tailwind CSS", "Framer Motion"],
    githubUrl: "https://github.com/sap772/portfolio-webite",
    liveUrl: "https://saptarushi-website.vercel.app",
  },
];
