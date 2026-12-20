export interface ResumeEducationItem {
  id: string;
  institution: string;
  degree: string;
  detail: string;
  period: string;
}

export interface ResumeSkillRow {
  id: string;
  category: string;
  items: string;
}

export interface ResumeEntryItem {
  id: string;
  title: string;
  subtitle: string;
  period: string;
  link?: string;
  bullets: string[];
}

export interface ResumeData {
  fullName: string;
  headline: string;
  location: string;
  phone: string;
  email: string;
  github: string;
  linkedin: string;
  summary: string;
  education: ResumeEducationItem[];
  skills: ResumeSkillRow[];
  projects: ResumeEntryItem[];
  openSource: ResumeEntryItem[];
  interests: string;
  certifications: string[];
}

export const RESUME_STORAGE_KEY = 'charan_portfolio_resume_v1';

export const DEFAULT_RESUME: ResumeData = {
  fullName: 'Charan Teja',
  headline: 'B.Tech Computer Science & Engineering (AI & ML) Student',
  location: 'Bengaluru, India',
  phone: '[Phone Number]',
  email: 'sirasapallicharanteja6@gmail.com',
  github: 'https://github.com/sirasapallicharanteja',
  linkedin: 'https://www.linkedin.com/in/charan-teja-sirasapalli-80694342a/',
  summary:
    'First-year B.Tech Computer Science and Engineering (AI & ML) student at Newton School of Technology, S-VYASA Deemed University, with foundational experience in Python programming, frontend web development, and Git-based workflows. Built personal web projects, analyzed YOLO object detection datasets, and contributed technical documentation to open-source repositories. Seeking software engineering, AI/ML, or research internship opportunities to apply core fundamentals and build practical technical solutions.',
  education: [
    {
      id: 'edu-btech',
      institution: 'Newton School of Technology, S-VYASA Deemed University, Bengaluru',
      degree: 'B.Tech in Computer Science and Engineering — Specialization: Artificial Intelligence and Machine Learning',
      detail: 'Current Year: First Year',
      period: 'Present',
    },
    {
      id: 'edu-xii',
      institution: 'Class XII (Senior Secondary)',
      degree: 'Higher Secondary Education',
      detail: 'Score: 93.6%',
      period: 'Completed',
    },
    {
      id: 'edu-x',
      institution: 'Class X (Secondary)',
      degree: 'Secondary Education',
      detail: 'Score: 91.33%',
      period: 'Completed',
    },
  ],
  skills: [
    { id: 'sk-prog', category: 'Programming', items: 'Python' },
    { id: 'sk-web', category: 'Web Development', items: 'HTML, CSS, JavaScript' },
    { id: 'sk-fe', category: 'Frontend', items: 'React, TypeScript, Tailwind CSS' },
    { id: 'sk-vcs', category: 'Version Control', items: 'Git, GitHub' },
    { id: 'sk-tools', category: 'Tools', items: 'VS Code, Terminal' },
    {
      id: 'sk-int',
      category: 'Areas of Interest',
      items: 'Artificial Intelligence, Machine Learning, Data Science, Large Language Models, Quantitative Research',
    },
  ],
  projects: [
    {
      id: 'proj-portfolio',
      title: 'Personal Developer Portfolio',
      subtitle: 'React, TypeScript, Tailwind CSS, GitHub API',
      period: 'Ongoing',
      link: 'https://github.com/sirasapallicharanteja/My-Portfolio',
      bullets: [
        'Developed a responsive personal portfolio using React, TypeScript, and Tailwind CSS to present technical skills, projects, and academic background.',
        'Integrated the GitHub REST API to automatically synchronize public repositories, programming languages, commit activity, and verified live deployment links.',
        'Implemented server-side caching, error handling, and manual refresh controls to keep portfolio data accurate without exposing private credentials.',
      ],
    },
    {
      id: 'proj-yolo',
      title: 'Football Player Detection — YOLO Dataset Analysis',
      subtitle: 'Python, YOLO Annotation Format, Technical Documentation',
      period: 'Project',
      bullets: [
        'Analyzed YOLO object detection annotation files to inspect object classification labels and normalized bounding-box coordinates.',
        'Studied and verified class mappings across four object categories: Ball, Goalkeeper, Player, and Referee.',
        'Prepared clear technical documentation detailing dataset structure, label indices, and verification observations.',
      ],
    },
    {
      id: 'proj-detective',
      title: 'Digital Detective — Python Project',
      subtitle: 'Python, Command Line, Git, GitHub',
      period: 'Completed',
      link: 'https://github.com/sirasapallicharanteja/digital-detective-8487',
      bullets: [
        'Completed structured programming and debugging tasks reinforcing core Python fundamentals and logical problem-solving.',
        'Practiced command-line navigation, file handling operations, and iterative code testing across assigned exercises.',
        'Tracked project progress and maintained clean commit history using Git and GitHub.',
      ],
    },
  ],
  openSource: [
    {
      id: 'oss-recodehive',
      title: 'Recodehive Machine Learning Repository',
      subtitle: 'Git, GitHub, Technical Documentation',
      period: 'Contributor',
      link: 'https://github.com/sirasapallicharanteja/recodehive-machine-learning-repos',
      bullets: [
        'Authored structured technical documentation for assigned issues within the Machine Learning repository.',
        'Practiced collaborative open-source workflows including forking, branching, committing, configuring remotes, and submitting pull requests.',
        'Maintained clear formatting and documentation standards aligned with repository contribution guidelines.',
      ],
    },
  ],
  interests:
    'Artificial Intelligence, Machine Learning, Data Science, Large Language Models (LLMs), Quantitative Research, Open-Source Software Development.',
  certifications: [],
};
