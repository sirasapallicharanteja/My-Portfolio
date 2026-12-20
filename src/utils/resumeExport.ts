import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { ResumeData, ResumeEntryItem } from '../data/resumeData';

const NAVY_HEX = '1E3A5F';
const INK_HEX = '0F172A';
const BODY_HEX = '1E293B';
const MUTED_HEX = '334155';
const RULE_HEX = 'CBD5E1';

function safeDisplayUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

function buildContactLine(resume: ResumeData): string {
  const parts = [
    resume.location.trim(),
    resume.phone.trim(),
    resume.email.trim(),
    safeDisplayUrl(resume.github),
    safeDisplayUrl(resume.linkedin),
  ].filter(Boolean);
  return parts.join('   ·   ');
}

function isHttpUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatResumeAsPlainText(resume: ResumeData): string {
  const lines: string[] = [];
  lines.push(resume.fullName.toUpperCase());
  if (resume.headline.trim()) lines.push(resume.headline.trim());
  lines.push(buildContactLine(resume));
  lines.push('');

  if (resume.summary.trim()) {
    lines.push('PROFESSIONAL SUMMARY');
    lines.push(resume.summary.trim());
    lines.push('');
  }

  if (resume.education.length > 0) {
    lines.push('EDUCATION');
    for (const edu of resume.education) {
      lines.push(`${edu.institution}${edu.period ? ` | ${edu.period}` : ''}`);
      lines.push(`${edu.degree}${edu.detail ? ` — ${edu.detail}` : ''}`);
    }
    lines.push('');
  }

  if (resume.skills.length > 0) {
    lines.push('TECHNICAL SKILLS');
    for (const skill of resume.skills) {
      lines.push(`${skill.category}: ${skill.items}`);
    }
    lines.push('');
  }

  const writeEntries = (heading: string, entries: ResumeEntryItem[]) => {
    if (entries.length === 0) return;
    lines.push(heading);
    for (const entry of entries) {
      lines.push(`${entry.title}${entry.period ? ` | ${entry.period}` : ''}`);
      if (entry.subtitle.trim()) lines.push(entry.subtitle.trim());
      if (entry.link && isHttpUrl(entry.link)) lines.push(entry.link);
      for (const b of entry.bullets) {
        if (b.trim()) lines.push(`- ${b.trim()}`);
      }
      lines.push('');
    }
  };

  writeEntries('PROJECTS', resume.projects);
  writeEntries('OPEN-SOURCE CONTRIBUTIONS', resume.openSource);

  if (resume.interests.trim()) {
    lines.push('RESEARCH AND TECHNICAL INTERESTS');
    lines.push(resume.interests.trim());
    lines.push('');
  }

  const validCerts = resume.certifications.map((c) => c.trim()).filter(Boolean);
  if (validCerts.length > 0) {
    lines.push('CERTIFICATIONS AND ACHIEVEMENTS');
    for (const cert of validCerts) {
      lines.push(`- ${cert}`);
    }
  }

  return lines.join('\n').trim();
}

/**
 * Generates an executive, one-page, ATS-selectable text PDF (US Letter, navy/black/white).
 */
export function exportResumeToPdf(resume: ResumeData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 612pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 792pt
  const marginX = 42;
  const maxWidth = pageWidth - marginX * 2;
  const skillLabelColWidth = 114;

  // Crisp subtle navy top accent bar
  doc.setFillColor(30, 58, 95);
  doc.rect(0, 0, pageWidth, 6.5, 'F');

  let y = 33;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 28) {
      y = pageHeight - 28;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text(resume.fullName || 'Charan Teja', pageWidth / 2, y, { align: 'center' });
  y += 15;

  if (resume.headline.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(30, 58, 95);
    doc.text(resume.headline.trim(), pageWidth / 2, y, { align: 'center' });
    y += 13;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.1);
  doc.setTextColor(51, 65, 85);
  const contactLines = doc.splitTextToSize(buildContactLine(resume), maxWidth) as string[];
  for (const line of contactLines) {
    doc.text(line, pageWidth / 2, y, { align: 'center' });
    y += 10.5;
  }

  // Soft header divider rule
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.line(marginX, y + 1, pageWidth - marginX, y + 1);
  y += 6;

  const drawSectionHeading = (title: string) => {
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(30, 58, 95);
    doc.text(title.toUpperCase(), marginX, y);
    y += 3.2;
    doc.setDrawColor(30, 58, 95);
    doc.setLineWidth(1.0);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 10;
  };

  const drawWrapped = (
    text: string,
    x: number,
    width: number,
    size: number,
    lineHeight: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal'
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, width) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  // Summary
  if (resume.summary.trim()) {
    drawSectionHeading('Professional Summary');
    drawWrapped(resume.summary.trim(), marginX, maxWidth, 9.0, 12.2, [30, 41, 59]);
  }

  // Education
  if (resume.education.length > 0) {
    drawSectionHeading('Education');
    resume.education.forEach((edu, idx) => {
      if (idx > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.45);
        doc.line(marginX, y - 4, pageWidth - marginX, y - 4);
        y += 4;
      }
      ensureSpace(22);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.3);
      doc.setTextColor(15, 23, 42);
      doc.text(edu.institution, marginX, y);
      if (edu.period.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(30, 58, 95);
        doc.text(edu.period.trim(), pageWidth - marginX, y, { align: 'right' });
      }
      y += 11;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(51, 65, 85);
      doc.text(edu.degree, marginX, y);
      if (edu.detail.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(edu.detail.trim(), pageWidth - marginX, y, { align: 'right' });
      }
      y += 12.5;
    });
  }

  // Technical Skills — Razor-Aligned Two-Column Grid
  if (resume.skills.length > 0) {
    drawSectionHeading('Technical Skills');
    for (const row of resume.skills) {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.7);
      doc.setTextColor(15, 23, 42);
      doc.text(row.category, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      const wrappedItems = doc.splitTextToSize(
        row.items,
        maxWidth - skillLabelColWidth
      ) as string[];
      if (wrappedItems.length > 0) {
        for (const line of wrappedItems) {
          doc.text(line, marginX + skillLabelColWidth, y);
          y += 11.4;
        }
      } else {
        y += 11.4;
      }
      y += 1;
    }
  }

  const drawEntriesSection = (title: string, entries: ResumeEntryItem[]) => {
    if (entries.length === 0) return;
    drawSectionHeading(title);

    entries.forEach((entry, idx) => {
      if (idx > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.45);
        doc.line(marginX, y - 4, pageWidth - marginX, y - 4);
        y += 4;
      }
      ensureSpace(22);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.4);
      doc.setTextColor(15, 23, 42);
      doc.text(entry.title, marginX, y);

      if (entry.period.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.1);
        doc.setTextColor(30, 58, 95);
        doc.text(entry.period.trim(), pageWidth - marginX, y, { align: 'right' });
      }
      y += 11;

      if (entry.subtitle.trim() || isHttpUrl(entry.link)) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.3);
        doc.setTextColor(51, 65, 85);
        if (entry.subtitle.trim()) {
          doc.text(entry.subtitle.trim(), marginX, y);
        }
        if (isHttpUrl(entry.link)) {
          const shortLink = safeDisplayUrl(entry.link);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.9);
          doc.setTextColor(30, 58, 95);
          doc.textWithLink(shortLink, pageWidth - marginX, y, {
            align: 'right',
            url: entry.link,
          });
        }
        y += 11.5;
      }

      for (const bullet of entry.bullets) {
        const clean = bullet.trim();
        if (!clean) continue;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.7);
        doc.setTextColor(30, 41, 59);
        const bulletIndent = 11;
        const lines = doc.splitTextToSize(clean, maxWidth - bulletIndent) as string[];
        doc.setTextColor(30, 58, 95);
        doc.text('•', marginX + 2, y);
        doc.setTextColor(30, 41, 59);
        for (const line of lines) {
          ensureSpace(10.8);
          doc.text(line, marginX + bulletIndent, y);
          y += 10.8;
        }
        y += 0.25;
      }
      y += 2.5;
    });
  };

  drawEntriesSection('Projects', resume.projects);
  drawEntriesSection('Open-Source Contributions', resume.openSource);

  if (resume.interests.trim()) {
    drawSectionHeading('Research and Technical Interests');
    drawWrapped(resume.interests.trim(), marginX, maxWidth, 8.8, 11.8, [30, 41, 59]);
  }

  const validCerts = resume.certifications.map((c) => c.trim()).filter(Boolean);
  if (validCerts.length > 0) {
    drawSectionHeading('Certifications and Achievements');
    for (const cert of validCerts) {
      drawWrapped(`•  ${cert}`, marginX, maxWidth, 8.7, 11.5, [30, 41, 59]);
    }
  }

  const safeFile = resume.fullName.trim().replace(/[^A-Za-z0-9]+/g, '_') || 'Charan_Teja';
  doc.save(`${safeFile}_Resume.pdf`);
}

/**
 * Generates an executive, editable Microsoft Word (.docx) document with aligned ATS structure.
 */
export async function exportResumeToDocx(resume: ResumeData): Promise<void> {
  const contentWidthTwips = 10656; // 7.4in at 0.55in margins
  const skillTabTwips = 2350;

  const makeSectionHeader = (title: string) =>
    new Paragraph({
      spacing: { before: 170, after: 75 },
      border: {
        bottom: {
          color: NAVY_HEX,
          space: 2,
          style: BorderStyle.SINGLE,
          size: 10,
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: 18, // 9pt
          color: NAVY_HEX,
          font: 'Calibri',
          characterSpacing: 18,
        }),
      ],
    });

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      border: {
        top: {
          color: NAVY_HEX,
          space: 10,
          style: BorderStyle.SINGLE,
          size: 28,
        },
      },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: resume.fullName || 'Charan Teja',
          bold: true,
          size: 40, // 20pt
          color: INK_HEX,
          font: 'Calibri',
        }),
      ],
    }),
  ];

  if (resume.headline.trim()) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 35 },
        children: [
          new TextRun({
            text: resume.headline.trim(),
            size: 19,
            color: NAVY_HEX,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 90 },
      border: {
        bottom: {
          color: RULE_HEX,
          space: 6,
          style: BorderStyle.SINGLE,
          size: 4,
        },
      },
      children: [
        new TextRun({
          text: buildContactLine(resume),
          size: 17,
          color: MUTED_HEX,
          font: 'Calibri',
        }),
      ],
    })
  );

  if (resume.summary.trim()) {
    children.push(makeSectionHeader('Professional Summary'));
    children.push(
      new Paragraph({
        spacing: { after: 40, line: 276 },
        children: [
          new TextRun({
            text: resume.summary.trim(),
            size: 18,
            color: BODY_HEX,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  if (resume.education.length > 0) {
    children.push(makeSectionHeader('Education'));
    resume.education.forEach((edu, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: idx > 0 ? 75 : 30, after: 12 },
          border:
            idx > 0
              ? { top: { color: 'E2E8F0', space: 4, style: BorderStyle.SINGLE, size: 4 } }
              : undefined,
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwips }],
          children: [
            new TextRun({
              text: edu.institution,
              bold: true,
              size: 19,
              color: INK_HEX,
              font: 'Calibri',
            }),
            new TextRun({
              text: edu.period ? `\t${edu.period}` : '',
              bold: true,
              size: 16,
              color: NAVY_HEX,
              font: 'Calibri',
            }),
          ],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 30 },
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwips }],
          children: [
            new TextRun({
              text: edu.degree.trim(),
              size: 17,
              color: MUTED_HEX,
              font: 'Calibri',
            }),
            new TextRun({
              text: edu.detail.trim() ? `\t${edu.detail.trim()}` : '',
              bold: true,
              size: 17,
              color: INK_HEX,
              font: 'Calibri',
            }),
          ],
        })
      );
    });
  }

  if (resume.skills.length > 0) {
    children.push(makeSectionHeader('Technical Skills'));
    for (const row of resume.skills) {
      children.push(
        new Paragraph({
          spacing: { after: 32 },
          tabStops: [{ type: TabStopType.LEFT, position: skillTabTwips }],
          indent: { left: skillTabTwips, hanging: skillTabTwips },
          children: [
            new TextRun({
              text: `${row.category}\t`,
              bold: true,
              size: 18,
              color: INK_HEX,
              font: 'Calibri',
            }),
            new TextRun({
              text: row.items,
              size: 18,
              color: BODY_HEX,
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  const pushEntries = (title: string, entries: ResumeEntryItem[]) => {
    if (entries.length === 0) return;
    children.push(makeSectionHeader(title));
    entries.forEach((entry, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: idx > 0 ? 90 : 40, after: 10 },
          border:
            idx > 0
              ? { top: { color: 'E2E8F0', space: 5, style: BorderStyle.SINGLE, size: 4 } }
              : undefined,
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwips }],
          children: [
            new TextRun({
              text: entry.title,
              bold: true,
              size: 19,
              color: INK_HEX,
              font: 'Calibri',
            }),
            new TextRun({
              text: entry.period ? `\t${entry.period}` : '',
              bold: true,
              size: 16,
              color: NAVY_HEX,
              font: 'Calibri',
            }),
          ],
        })
      );

      if (entry.subtitle.trim() || isHttpUrl(entry.link)) {
        children.push(
          new Paragraph({
            spacing: { after: 28 },
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwips }],
            children: [
              new TextRun({
                text: entry.subtitle.trim(),
                italics: true,
                size: 17,
                color: MUTED_HEX,
                font: 'Calibri',
              }),
              new TextRun({
                text: isHttpUrl(entry.link) ? `\t${safeDisplayUrl(entry.link)}` : '',
                size: 16,
                color: NAVY_HEX,
                font: 'Calibri',
              }),
            ],
          })
        );
      }

      for (const bullet of entry.bullets) {
        const clean = bullet.trim();
        if (!clean) continue;
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 22, line: 260 },
            children: [
              new TextRun({
                text: clean,
                size: 17,
                color: BODY_HEX,
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    });
  };

  pushEntries('Projects', resume.projects);
  pushEntries('Open-Source Contributions', resume.openSource);

  if (resume.interests.trim()) {
    children.push(makeSectionHeader('Research and Technical Interests'));
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: resume.interests.trim(),
            size: 18,
            color: BODY_HEX,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  const validCerts = resume.certifications.map((c) => c.trim()).filter(Boolean);
  if (validCerts.length > 0) {
    children.push(makeSectionHeader('Certifications and Achievements'));
    for (const cert of validCerts) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: cert,
              size: 17,
              color: BODY_HEX,
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 560,
              bottom: 560,
              left: 792,
              right: 792,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeFile = resume.fullName.trim().replace(/[^A-Za-z0-9]+/g, '_') || 'Charan_Teja';
  anchor.href = url;
  anchor.download = `${safeFile}_Resume.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
