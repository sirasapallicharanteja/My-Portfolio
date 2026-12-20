import type {
  GithubCommitInfo,
  LiveProvider,
  ProjectCategory,
  SkillGroup,
} from '../types/github';

export interface SkillItem {
  name: string;
  category: string;
  desc: string;
  source?: 'curated' | 'github';
  kind?: 'language' | 'topic';
  skillGroup?: SkillGroup;
  repoCount?: number;
  totalBytes?: number;
  repositories?: string[];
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
  source?: 'curated' | 'github';
  repoName?: string;
  categoryTag?: ProjectCategory;
  repoUrl?: string;
  liveUrl?: string | null;
  liveProvider?: LiveProvider | null;
  primaryLanguage?: string | null;
  languages?: string[];
  topics?: string[];
  stars?: number;
  forks?: number;
  isFork?: boolean;
  createdAt?: string;
  updatedAt?: string;
  pushedAt?: string;
  latestCommit?: GithubCommitInfo | null;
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
  { id: 'zone-endorsements', index: 3, navLabel: '04. Endorsements', shortTitle: 'Endorsements' },
  { id: 'zone-contact', index: 4, navLabel: '05. Contact', shortTitle: 'Contact' },
  { id: 'zone-resume', index: 5, navLabel: '06. Resume', shortTitle: 'Resume' },
];

export const PROFILE = {
  name: 'Charan Teja',
  brand: 'CHARAN TEJA',
  role: 'First-Year B.Tech CSE (AI & ML) Student · Developer · Researcher',
  summary:
    "I'm Charan Teja, a CSE student specializing in AI and ML. I build responsive websites, explore artificial intelligence, conduct technical research, craft presentations, edit videos, and develop practical digital solutions.",
  email: 'sirasapallicharanteja6@gmail.com',
  linkedin: 'https://www.linkedin.com/in/charan-teja-sirasapalli-80694342a/',
  github: 'https://github.com/sirasapallicharanteja',
};

export const HIGHLIGHTS = [
  {
    title: 'Research Focus',
    text: 'Neural Networks, Deep Learning, LLMs, Transformer Architecture, SaaS & Mechanical Engineering.',
    accent: 'cyan' as const,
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
    desc: 'Used with Tailwind CSS for responsive web applications, Stressora, and Proto Physics.',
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
    category: 'AI Tools',
    desc: 'AI-powered data analysis, visualization, and structured insights for technical reports.',
  },
  {
    name: 'Copy.ai',
    category: 'AI Tools',
    desc: 'Automated web copy, product messaging, and content workflows for digital projects.',
  },
  {
    name: 'Perplexity AI',
    category: 'AI Tools',
    desc: 'Cited literature discovery and rapid fact-checking for AI/ML and market briefs.',
  },
  {
    name: 'Gamma AI',
    category: 'AI Tools',
    desc: 'Interactive decks and clean visual presentations paired with Canva and Slides.',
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
    desc: 'Automated web copy, product messaging, and content workflows for digital projects.',
    accent: 'magenta',
  },
  {
    name: 'Gamma AI',
    vendor: 'Decks & Docs',
    desc: 'Interactive decks and clean visual presentations paired with Canva and Slides.',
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
