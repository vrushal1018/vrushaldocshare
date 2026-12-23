"use client";

import React, { useEffect, useState } from "react";
import { Copy, Check, Download, Sparkles } from "lucide-react";
import PdfPageViewer from "@/components/PdfPageViewer";

interface ShareViewerProps {
  profile: {
    name: string;
    role: string;
    bio: string;
    email: string;
    website: string;
    logoUrl?: string;
  };
  doc: {
    slug: string;
    title: string;
    reason: string;
    thankYou: string;
    originalName: string;
    fileType: string;
    downloadUrl: string | null;
    htmlContent: string;
    toc: { id: string; text: string; level: number }[];
    wordCount: number;
    readingTime: number;
    createdAt: string;
  };
  qa: {
    id: string;
    askerName: string;
    question: string;
    answer: string;
    createdAt: string;
  }[];
}

function initials(name: string) {
  return (
    String(name || "A")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "A"
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function ShareViewer({ profile, doc, qa }: ShareViewerProps) {
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);

  const [askerName, setAskerName] = useState("");
  const [askerEmail, setAskerEmail] = useState("");
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const d = document.documentElement;
      const max = d.scrollHeight - d.clientHeight;
      setProgress(max > 0 ? Math.min(100, (d.scrollTop / max) * 100) : 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) {
      setStatus({ text: "Please type your question first.", ok: false });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(doc.slug)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          askerName: askerName.trim(),
          askerEmail: askerEmail.trim(),
          question: question.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send question.");
      setQuestion("");
      setStatus({
        text:
          data.message ||
          "Question received! Once answered, the reply will appear right below under Answered Questions.",
        ok: true,
      });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "Failed to send question.",
        ok: false,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f5f0] text-[#1a1917]">
      {/* Reading progress bar */}
      <div
        className="fixed top-0 left-0 h-[3px] bg-gradient-to-r from-blue-700 to-blue-400 z-50 transition-all duration-75"
        style={{ width: `${progress}%` }}
      />

      {/* Sticky Topbar */}
      <header className="sticky top-0 z-40 bg-[#f7f5f0]/85 backdrop-blur-md border-b border-[#e6e1d6]">
        <div className="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-stone-600">
            <span className="w-6 h-6 rounded-md bg-stone-900 text-white grid place-items-center font-display text-sm">
              D
            </span>
            <span>Shared Document</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-xs font-semibold transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy Link"}
            </button>
            {doc.downloadUrl && (
              <a
                href={doc.downloadUrl}
                download={doc.originalName}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-xs font-semibold transition"
              >
                <Download className="w-3.5 h-3.5" />
                Original
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-9 sm:py-12 space-y-6">
        {/* 1. Author Profile Card */}
        <section className="bg-white border border-[#e6e1d6] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center gap-5 shadow-sm">
          {profile.logoUrl ? (
            <div className="w-20 h-16 rounded-xl border border-[#e6e1d6] bg-white p-1.5 flex items-center justify-center shrink-0">
              <img
                src={profile.logoUrl}
                alt={`${profile.name} logo`}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-white text-lg font-bold grid place-items-center shrink-0">
              {initials(profile.name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
              <h2 className="text-xl font-bold tracking-tight text-stone-900">{profile.name}</h2>
              {profile.role && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                  {profile.role}
                </span>
              )}
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">{profile.bio}</p>
            {(profile.email || profile.website) && (
              <div className="flex flex-wrap gap-4 mt-2.5 text-xs font-medium text-blue-700">
                {profile.email && (
                  <a href={`mailto:${profile.email}`} className="hover:underline">
                    {profile.email}
                  </a>
                )}
                {profile.website && (
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    Portfolio / Website &#8599;
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Reason for Sharing */}
        {doc.reason && (
          <section className="bg-blue-50 border border-blue-200 border-l-4 border-l-blue-700 rounded-xl px-5 py-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
              Why I&apos;m sharing this
            </div>
            <p className="text-sm sm:text-[15px] text-blue-950 leading-relaxed">{doc.reason}</p>
          </section>
        )}

        {/* 3. Formatted Document Sheet */}
        <article className="bg-white border border-[#e6e1d6] rounded-2xl p-7 sm:p-12 shadow-sm">
          <header className="pb-7 mb-8 border-b border-[#e6e1d6]">
            <div className="flex items-center flex-wrap gap-2.5 text-xs text-stone-500 mb-3">
              <span className="uppercase font-bold text-[10px] tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                {doc.fileType}
              </span>
              <span>{formatDate(doc.createdAt)}</span>
              {doc.fileType !== "pdf" && doc.wordCount > 0 && (
                <span>&middot; {doc.readingTime} min read</span>
              )}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl leading-[1.1] text-stone-900">
              {doc.title}
            </h1>
          </header>

          {doc.fileType !== "pdf" && doc.toc && doc.toc.length >= 2 && (
            <nav className="bg-[#faf9f6] border border-[#e6e1d6] rounded-xl p-4 sm:p-5 mb-8">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                In this document
              </div>
              <ul className="space-y-1">
                {doc.toc.map((h) => (
                  <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
                    <a
                      href={`#${h.id}`}
                      className="text-sm text-stone-600 hover:text-blue-700 transition"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {doc.fileType === "pdf" && doc.downloadUrl ? (
            <PdfPageViewer url={doc.downloadUrl} title={doc.title} />
          ) : (
            <div
              className="doc-prose"
              dangerouslySetInnerHTML={{ __html: doc.htmlContent }}
            />
          )}
        </article>

        {/* 4. Thank You Line */}
        <section className="text-center py-8 px-4">
          <Sparkles className="w-5 h-5 text-blue-700/70 mx-auto mb-2.5" />
          <p className="font-display italic text-3xl text-stone-900 leading-snug">
            {doc.thankYou || "Thank you for taking out time to read this."}
          </p>
          <p className="text-xs text-stone-500 mt-2">
            — {profile.name}
            {profile.role ? `, ${profile.role}` : ""}
          </p>
        </section>

        {/* 5. Textual Q&A Panel */}
        <section className="bg-white border border-[#e6e1d6] rounded-2xl p-6 sm:p-9 shadow-sm">
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight text-stone-900">Have any questions?</h2>
            <p className="text-sm text-stone-500 mt-1">
              Drop your question below — it goes straight to my panel and I&apos;ll respond as soon as possible.
            </p>
          </div>

          <form onSubmit={handleSubmitQuestion} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  Your Name (optional)
                </label>
                <input
                  value={askerName}
                  onChange={(e) => setAskerName(e.target.value)}
                  placeholder="e.g., Jordan Lee"
                  maxLength={100}
                  className="w-full rounded-lg border border-[#d4cdbe] bg-[#fdfcfa] px-3.5 py-2.5 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  Email for follow-up (optional)
                </label>
                <input
                  type="email"
                  value={askerEmail}
                  onChange={(e) => setAskerEmail(e.target.value)}
                  placeholder="e.g., jordan@company.com"
                  maxLength={150}
                  className="w-full rounded-lg border border-[#d4cdbe] bg-[#fdfcfa] px-3.5 py-2.5 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                Your Question
              </label>
              <textarea
                rows={4}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                maxLength={2000}
                placeholder="Ask anything about this document, implementation details, timelines, or next steps..."
                className="w-full rounded-lg border border-[#d4cdbe] bg-[#fdfcfa] px-3.5 py-2.5 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <span
                className={`text-xs font-medium ${
                  status ? (status.ok ? "text-emerald-700" : "text-red-700") : ""
                }`}
              >
                {status?.text || ""}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-lg bg-stone-900 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition"
              >
                {submitting ? "Sending..." : "Send Question"}
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-[#e6e1d6]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-4">
              Answered Questions {qa.length > 0 ? `(${qa.length})` : ""}
            </h3>
            {qa.length > 0 ? (
              <div className="space-y-3">
                {qa.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-[#faf9f6] border border-[#e6e1d6]"
                  >
                    <p className="font-semibold text-sm text-stone-900">{item.question}</p>
                    <div className="text-xs text-stone-400 mt-0.5 mb-2.5">
                      Asked by {item.askerName} &middot; {formatDate(item.createdAt)}
                    </div>
                    <p className="text-sm text-stone-700 bg-white border-l-2 border-emerald-600 px-3.5 py-2 rounded-r-lg">
                      <strong>{profile.name}:</strong> {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-stone-500 italic">
                No answered questions yet — replies from {profile.name} will appear right here.
              </p>
            )}
          </div>
        </section>

        <footer className="text-center text-xs text-stone-400 pt-4 pb-8">
          Presented cleanly with DocShare
        </footer>
      </main>
    </div>
  );
}

