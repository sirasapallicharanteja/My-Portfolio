export interface SkillItem {
  name: string;
  category: string;
  desc: string;
}

export interface PlatformItem {
  name: string;
  vendor: string;
  desc: string;
  accent: 'cyan' | 'violet' | 'magenta';
}

export interface ProjectItem {
  id: string;
  title: string;
  status: string;
  isCompleted: boolean;
  summary: string;
  focus: string;
  accent: 'cyan' | 'violet' | 'magenta';
}

export interface SandboxPreset {
  id: 'detective' | 'physics' | 'analyzer';
  label: string;
  file: string;
  code: string;
}

export interface EndorsementItem {
  id: string;
  slotLabel: string;
  quote: string;
  initials: string;
  author: string;
  sublabel: string;
  accent: 'cyan' | 'violet' | 'magenta' | 'emerald';
}

export interface SlideDefinition {
  id: string;
  index: number;
  navLabel: string;
  shortTitle: string;
}

export const SLIDES: SlideDefinition[] = [
  { id: 'zone-about', index: 0, navLabel: '01. Portfolio', shortTitle: 'Portfolio' },
  { id: 'zone-skills', index: 1, navLabel: '02. Skills', shortTitle: 'Skills' },
  { id: 'zone-projects', index: 2, navLabel: '03. Projects', shortTitle: 'Projects' },
  { id: 'zone-playground', index: 3, navLabel: '04. Sandbox', shortTitle: 'Sandbox' },
  { id: 'zone-endorsements', index: 4, navLabel: '05. Endorsements', shortTitle: 'Endorsements' },
  { id: 'zone-contact', index: 5, navLabel: '06. Contact', shortTitle: 'Contact' },
];

export const PROFILE = {
  name: 'Charan Teja',
  brand: 'CHARAN TEJA',
  role: 'First-Year B.Tech CSE (AI & ML) Student · Developer · Researcher · Freelancer',
  summary:
    "I'm Charan Teja, a CSE student specializing in AI and ML. I build responsive websites, explore artificial intelligence, conduct technical research, craft presentations, edit videos, and develop practical digital solutions.",
  email: 'sirasapallicharanteja6@gmail.com',
  linkedin: 'https://www.linkedin.com/in/charan-teja-sirasapalli-80694342a/',
  github: 'https://github.com',
};

export const HIGHLIGHTS = [
  {
    title: 'Research Focus',
    text: 'Neural Networks, Deep Learning, LLMs, Transformer Architecture, SaaS & Mechanical Engineering.',
    accent: 'cyan' as const,
  },
  {
    title: 'Freelance Services',
    text: 'Responsive Web Dev, Technical Research, Reports, Canva/Slides Decks, Video Editing & CRM Setup.',
    accent: 'violet' as const,
  },
  {
    title: 'Open-Source Goal',
    text: 'Contributing to open source, preparing for Google Summer of Code (GSoC), and startup collaboration.',
    accent: 'magenta' as const,
  },
];

export const SKILLS: SkillItem[] = [
  {
    name: 'Python',
    category: 'Programming',
    desc: 'Applied in Digital Detective (Missions 00–08) and GitHub Repository Analyzer concept.',
  },
  {
    name: 'React & TypeScript',
    category: 'Web Development',
    desc: 'Used with Tailwind CSS for responsive freelance sites, Stressora, and Proto Physics.',
  },
  {
    name: 'Tailwind CSS',
    category: 'Web Development',
    desc: 'Utility-first styling for clean, accessible interfaces.',
  },
  {
    name: 'Git & GitHub',
    category: 'Developer Tools',
    desc: 'Version control, Linux/Bash CLI workflows, and open-source preparation.',
  },
  {
    name: 'Julius AI',
    category: 'Freelance AI',
    desc: 'AI-powered data analysis, visualization, and structured insights for technical reports.',
  },
  {
    name: 'Copy.ai',
    category: 'Freelance AI',
    desc: 'Automated web copy, product messaging, and campaign workflows for freelance clients.',
  },
  {
    name: 'Perplexity AI',
    category: 'Freelance AI',
    desc: 'Cited literature discovery and rapid fact-checking for AI/ML and market briefs.',
  },
  {
    name: 'Gamma AI',
    category: 'Freelance AI',
    desc: 'Interactive pitch decks and clean client presentations paired with Canva and Slides.',
  },
  {
    name: 'Google AI Studio',
    category: 'AI Tools',
    desc: 'Rapid LLM prototyping paired with NotebookLM for technical research.',
  },
  {
    name: 'NotebookLM',
    category: 'AI Tools',
    desc: 'Synthesizing research papers on Neural Networks, Deep Learning, and Transformers.',
  },
  {
    name: 'Stitch & Canva',
    category: 'Design Tools',
    desc: 'UI concepts, Google Slides presentations, and Clipchamp video editing.',
  },
  {
    name: 'HubSpot & Zoho',
    category: 'CRM Platforms',
    desc: 'Lead organization and AI-assisted business workflow exploration.',
  },
];

export const AI_PLATFORMS: PlatformItem[] = [
  {
    name: 'Google AI Studio',
    vendor: 'Gemini',
    desc: 'Prompt engineering, multimodal testing, and rapid Gemini API prototyping for AI workflows.',
    accent: 'cyan',
  },
  {
    name: 'Google Search',
    vendor: 'Grounding',
    desc: 'Real-time technical discovery, documentation lookup, and source-backed verification.',
    accent: 'violet',
  },
  {
    name: 'ChatGPT',
    vendor: 'OpenAI',
    desc: 'Structured reasoning, code iteration, architecture brainstorming, and rapid ideation.',
    accent: 'magenta',
  },
  {
    name: 'Claude',
    vendor: 'Anthropic',
    desc: 'Long-context codebase analysis, technical writing, and nuanced system synthesis.',
    accent: 'violet',
  },
  {
    name: 'NotebookLM',
    vendor: 'Study & Notes',
    desc: 'Source-grounded research notebooks, paper summaries, and structured AI/ML study briefs.',
    accent: 'cyan',
  },
  {
    name: 'Perplexity AI',
    vendor: 'Deep Research',
    desc: 'Cited literature discovery and rapid fact-checking for AI/ML and market briefs.',
    accent: 'violet',
  },
  {
    name: 'Julius AI',
    vendor: 'Data & Charts',
    desc: 'AI-powered data analysis, visualization, and structured insights for technical reports.',
    accent: 'cyan',
  },
  {
    name: 'Copy.ai',
    vendor: 'Content & GTM',
    desc: 'Automated web copy, product messaging, and campaign workflows for freelance projects.',
    accent: 'magenta',
  },
  {
    name: 'Gamma AI',
    vendor: 'Decks & Docs',
    desc: 'Interactive pitch decks and clean presentations paired with Canva and Slides.',
    accent: 'cyan',
  },
  {
    name: 'Cursor',
    vendor: 'AI Editor',
    desc: 'Agentic code editing, multi-file refactoring, and rapid full-stack prototyping.',
    accent: 'cyan',
  },
  {
    name: 'Higgsfield',
    vendor: 'AI Video',
    desc: 'Cinematic AI video generation, camera motion control, and visual storytelling edits.',
    accent: 'violet',
  },
  {
    name: 'Runway',
    vendor: 'Video Editing',
    desc: 'AI-assisted video editing, rotoscoping, scene cleanup, and motion synthesis.',
    accent: 'magenta',
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'proto-physics',
    title: 'PROTO PHYSICS',
    status: 'Concept / In Development',
    isCompleted: false,
    summary:
      'Interactive physics and mechanical engineering learning platform concept with 3D mechanism visualizations, engineering calculations, construction guides, and quizzes.',
    focus: 'Research · EdTech · 3D Frontend',
    accent: 'violet',
  },
  {
    id: 'stressora',
    title: 'STRESSORA',
    status: 'Concept',
    isCompleted: false,
    summary:
      'Gen Z-focused stress-management platform concept featuring interactive activities, AI-powered features, and a calm modern user interface.',
    focus: 'Product Research · UI/UX · Web Dev',
    accent: 'magenta',
  },
  {
    id: 'github-repo-analyzer',
    title: 'GITHUB REPOSITORY ANALYZER',
    status: 'Concept',
    isCompleted: false,
    summary:
      'Proposed developer tool for exploring GitHub repositories, programming languages, repository structures, and project activity.',
    focus: 'Python · GitHub Integration · DevTools',
    accent: 'cyan',
  },
  {
    id: 'ai-crm',
    title: 'AI-POWERED CRM',
    status: 'Concept',
    isCompleted: false,
    summary:
      'AI-assisted CRM application concept for organizing leads, customer information, and automated business workflows.',
    focus: 'CRM · AI Applications · Automation',
    accent: 'violet',
  },
  {
    id: 'digital-detective',
    title: 'DIGITAL DETECTIVE',
    status: 'Completed',
    isCompleted: true,
    summary:
      'Independent programming assignment with Missions 00–08 completed, covering Python fundamentals, CLI operations, Git, and GitHub.',
    focus: 'Python · Command Line · Git & GitHub',
    accent: 'cyan',
  },
];

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'detective',
    label: 'Digital Detective',
    file: 'digital_detective_missions.js',
    code: `// Digital Detective (Completed: Missions 00–08)
const missions = Array.from({ length: 9 }, (_, i) => \`Mission 0\${i}\`);
console.log("Initializing Digital Detective CLI...");
console.log("Completed:", missions.join(" -> "));
console.log("Stack: Python | Bash | Git | GitHub");`,
  },
  {
    id: 'physics',
    label: 'Proto Physics',
    file: 'proto_physics_kinematics.js',
    code: `// Proto Physics Concept — Projectile Range Calculator
const v0 = 24; // m/s
const angleDeg = 45;
const g = 9.81;
const range = (v0 * v0 * Math.sin((2 * angleDeg * Math.PI) / 180)) / g;
console.log("Launch Velocity:", v0, "m/s at", angleDeg + "deg");
console.log("Computed Range:", range.toFixed(2), "meters");`,
  },
  {
    id: 'analyzer',
    label: 'Repo Analyzer',
    file: 'github_repo_analyzer.js',
    code: `// GitHub Repository Analyzer Concept
const repo = { name: "charan-ai-lab", Python: 64, TypeScript: 28, CSS: 8 };
console.log("Inspecting repository:", repo.name);
console.log("Language Mix -> Python:", repo.Python + "% | TS:", repo.TypeScript + "%");`,
  },
];

export const INITIAL_ENDORSEMENTS: EndorsementItem[] = [
  {
    id: 'slot-peer',
    slotLabel: 'Peer Slot · Open',
    quote:
      'Reserved for B.Tech CSE (AI & ML) classmates, study-group collaborators, and lab partners sharing notes on code and research.',
    initials: 'CS',
    author: 'CSE & AI/ML Peer',
    sublabel: 'Awaiting first peer note',
    accent: 'cyan',
  },
  {
    id: 'slot-client',
    slotLabel: 'Client Slot · Open',
    quote:
      'Reserved for early-stage founders and clients following delivery of responsive websites, technical reports, pitch decks, or CRM setups.',
    initials: 'FC',
    author: 'Freelance Client',
    sublabel: 'Ready for first engagement',
    accent: 'violet',
  },
  {
    id: 'slot-oss',
    slotLabel: 'Open Source · Open',
    quote:
      'Reserved for open-source maintainers, hackathon teammates, and engineering reviewers collaborating on repositories.',
    initials: 'OS',
    author: 'GitHub Collaborator',
    sublabel: 'GSoC & open-source prep',
    accent: 'magenta',
  },
];
