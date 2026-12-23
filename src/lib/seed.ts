import { prisma } from "./prisma";

export async function ensureSeeded() {
  const existingProfile = await prisma.profile.findUnique({
    where: { id: "default" },
  });

  if (!existingProfile) {
    await prisma.profile.create({
      data: {
        id: "default",
        name: "Vrushal Pachupate",
        role: "Full Stack Developer @ Ina Tech FM",
        bio: "I am a full stack developer responsible for building and scaling web/app and automations.",
        email: "",
        website: "",
        logoUrl: "/ina-logo.png",
        defaultThankYou: "Thank you for taking out time to read this.",
      },
    });
  }

  const docCount = await prisma.document.count();
  if (docCount === 0) {
    const sampleHtml = `
<h2 id="overview">Overview</h2>
<p>Welcome to your Next.js + Tailwind document sharing platform. Every file you upload — whether it is a <strong>Word document (.docx)</strong>, <strong>Markdown (.md)</strong>, <strong>plain text (.txt)</strong>, <strong>CSV spreadsheet</strong>, <strong>PDF</strong>, or <strong>image</strong> — is automatically transformed into a clean, readable web page with a unique shareable link.</p>

<h2 id="how-it-works">What Recipients See</h2>
<ol>
  <li><strong>Your Profile Card</strong> — your name, role, and what you do.</li>
  <li><strong>Reason for Sharing</strong> — the personal note explaining why you are sending this document.</li>
  <li><strong>Formatted Document</strong> — clean editorial typography, tables, code blocks, and an automatic table of contents.</li>
  <li><strong>Thank You Line</strong> — a warm closing note thanking them for taking out time to read it.</li>
  <li><strong>Interactive Q&amp;A Panel</strong> — where viewers can submit questions straight to your dashboard inbox.</li>
</ol>

<h2 id="supported-formats">Supported Formats</h2>
<table>
  <thead>
    <tr><th>Format</th><th>Best For</th><th>Conversion</th></tr>
  </thead>
  <tbody>
    <tr><td>Markdown (<code>.md</code>)</td><td>Specs, proposals, architecture notes</td><td>Editorial HTML + Table of Contents</td></tr>
    <tr><td>Word (<code>.docx</code>)</td><td>Client briefs, reports, plans</td><td>Clean styled HTML via Mammoth</td></tr>
    <tr><td>Plain Text (<code>.txt</code>)</td><td>Quick notes &amp; summaries</td><td>Auto-formatted headings &amp; lists</td></tr>
    <tr><td>CSV (<code>.csv</code>)</td><td>Data sheets &amp; metrics</td><td>Responsive styled table</td></tr>
    <tr><td>PDF (<code>.pdf</code>)</td><td>Decks &amp; signed documents</td><td>Embedded reader + download</td></tr>
    <tr><td>Images</td><td>Diagrams &amp; mockups</td><td>Framed high-resolution showcase</td></tr>
  </tbody>
</table>

<blockquote><p>Tip: Edit your profile, customize the default thank-you line, and answer incoming viewer questions right inside your Creator Studio.</p></blockquote>
`.trim();

    const sampleToc = [
      { id: "overview", text: "Overview", level: 2 },
      { id: "how-it-works", text: "What Recipients See", level: 2 },
      { id: "supported-formats", text: "Supported Formats", level: 2 },
    ];

    const doc = await prisma.document.create({
      data: {
        slug: "welcome-guide",
        title: "Welcome to DocShare — Sample Shared Document",
        reason:
          "Sharing this quick walkthrough so you can preview how uploaded documents, your personal intro, and the Q&A panel appear to recipients.",
        thankYou: "Thank you for taking out time to read this.",
        originalName: "welcome-guide.md",
        fileType: "md",
        mimeType: "text/markdown",
        fileSize: 1850,
        htmlContent: sampleHtml,
        tocJson: JSON.stringify(sampleToc),
        wordCount: 195,
        readingTime: 1,
        views: 1,
      },
    });

    await prisma.question.create({
      data: {
        documentId: doc.id,
        askerName: "Alex Morgan",
        askerEmail: "",
        question: "Can viewers submit questions without creating an account?",
        answer:
          "Yes! Recipients can type their question directly in the panel below the document. It lands immediately in your Creator Studio inbox where you can reply.",
        status: "answered",
        isPublic: true,
        answeredAt: new Date(),
      },
    });
  }
}

