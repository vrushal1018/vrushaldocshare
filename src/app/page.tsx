"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Upload,
  Inbox,
  User,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
  Check,
  Plus,
  X,
  MessageSquare,
  LogOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Tab = "overview" | "upload" | "inbox" | "profile";

interface Profile {
  name: string;
  role: string;
  bio: string;
  email: string;
  website: string;
  logoUrl: string;
  defaultThankYou: string;
}

interface DocItem {
  id: string;
  slug: string;
  title: string;
  reason: string;
  thankYou: string;
  fileType: string;
  views: number;
  questionCount: number;
  pendingQuestionCount: number;
  createdAt: string;
}

interface QuestionItem {
  id: string;
  documentId: string;
  documentTitle: string;
  askerName: string;
  askerEmail: string;
  question: string;
  answer: string;
  status: string;
  isPublic: boolean;
  createdAt: string;
}

interface Stats {
  totalDocuments: number;
  totalViews: number;
  totalQuestions: number;
  pendingQuestions: number;
  answeredQuestions: number;
}

const TAB_META: Record<Tab, [string, string]> = {
  overview: ["Documents", "Manage your formatted documents and shareable links."],
  upload: ["Upload & Share", "Upload a file or paste notes to generate a formatted share link."],
  inbox: ["Questions Inbox", "Read and answer questions submitted by viewers from your shared links."],
  profile: ["My Profile", "Customize your name, role, bio, and default thank-you note shown on every link."],
};

function initials(name: string) {
  return (
    String(name || "U")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "U"
  );
}

function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function StudioPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [profile, setProfile] = useState<Profile>({
    name: "Vrushal Pachupate",
    role: "Full Stack Developer @ Ina Tech FM",
    bio: "I am a full stack developer responsible for building and scaling web/app and automations.",
    email: "",
    website: "",
    logoUrl: "/ina-logo.png",
    defaultThankYou: "Thank you for taking out time to read this.",
  });
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalDocuments: 0,
    totalViews: 0,
    totalQuestions: 0,
    pendingQuestions: 0,
    answeredQuestions: 0,
  });
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [inboxFilter, setInboxFilter] = useState<"all" | "pending" | "answered">("all");
  const [inboxDocFilter, setInboxDocFilter] = useState("");
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [publicDrafts, setPublicDrafts] = useState<Record<string, boolean>>({});

  // Upload state
  const [uploadMode, setUploadMode] = useState<"file" | "paste">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [rawText, setRawText] = useState("");
  const [rawFormat, setRawFormat] = useState<"markdown" | "text">("markdown");
  const [docTitle, setDocTitle] = useState("");
  const [docReason, setDocReason] = useState("");
  const [docThankYou, setDocThankYou] = useState("Thank you for taking out time to read this.");
  const [uploading, setUploading] = useState(false);
  const [shareResult, setShareResult] = useState<{ title: string; slug: string; url: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleLogoPick = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Please select an image file (PNG, JPG, WebP, or SVG).", true);
      return;
    }
    if (file.size > 1024 * 1024) {
      notify("Logo must be under 1 MB.", true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfile((prev) => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Edit modal
  const [editingDoc, setEditingDoc] = useState<DocItem | null>(null);

  // Toast
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const notify = useCallback((msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadDashboard = useCallback(async () => {
    const [dRes, sRes] = await Promise.all([fetch("/api/documents"), fetch("/api/stats")]);
    if (dRes.ok) setDocs(await dRes.json());
    if (sRes.ok) setStats(await sRes.json());
  }, []);

  const loadProfile = useCallback(async () => {
    const res = await fetch("/api/profile");
    if (res.ok) {
      const data: Profile = await res.json();
      setProfile(data);
      setDocThankYou(data.defaultThankYou || "Thank you for taking out time to read this.");
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    const params = new URLSearchParams();
    if (inboxFilter !== "all") params.set("status", inboxFilter);
    if (inboxDocFilter) params.set("documentId", inboxDocFilter);
    const res = await fetch(`/api/questions?${params.toString()}`);
    if (res.ok) {
      const list: QuestionItem[] = await res.json();
      setQuestions(list);
      const aDrafts: Record<string, string> = {};
      const pDrafts: Record<string, boolean> = {};
      for (const q of list) {
        aDrafts[q.id] = q.answer || "";
        pDrafts[q.id] = q.isPublic;
      }
      setAnswerDrafts(aDrafts);
      setPublicDrafts(pDrafts);
    }
  }, [inboxFilter, inboxDocFilter]);

  useEffect(() => {
    loadProfile();
    loadDashboard();
  }, [loadProfile, loadDashboard]);

  useEffect(() => {
    if (tab === "inbox") loadQuestions();
  }, [tab, loadQuestions]);

  const handleFilePick = (file: File | null) => {
    setSelectedFile(file);
    if (file && !docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " "));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", docTitle.trim());
      fd.append("reason", docReason.trim());
      fd.append("thankYou", docThankYou.trim());
      if (uploadMode === "file") {
        if (!selectedFile) throw new Error("Please select a file to upload.");
        fd.append("file", selectedFile);
      } else {
        if (!rawText.trim()) throw new Error("Please paste some content to convert.");
        fd.append("rawText", rawText.trim());
        fd.append("rawFormat", rawFormat);
      }

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const rawBody = await res.text();
      let data: { error?: string; title?: string; slug?: string } = {};
      try {
        data = JSON.parse(rawBody);
      } catch {
        throw new Error(
          res.status === 413
            ? "File is too large for Vercel upload (max 4.5 MB)."
            : `Server returned an unexpected error (HTTP ${res.status}).`
        );
      }
      if (!res.ok) throw new Error(data.error || "Upload failed");

      const url = `${window.location.origin}/s/${data.slug}`;
      setShareResult({ title: data.title || "Document", slug: data.slug || "", url });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setRawText("");
      setDocTitle("");
      setDocReason("");
      notify("Document converted and share link created!");
      loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to upload", true);
    } finally {
      setUploading(false);
    }
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    notify("Share link copied to clipboard!");
  };

  const handleDeleteDoc = async (id: string) => {
    if (!confirm("Delete this shared document and all its questions?")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Document deleted.");
      loadDashboard();
    } else {
      notify("Failed to delete document", true);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    const res = await fetch(`/api/documents/${editingDoc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingDoc.title,
        reason: editingDoc.reason,
        thankYou: editingDoc.thankYou,
      }),
    });
    if (res.ok) {
      setEditingDoc(null);
      notify("Document updated!");
      loadDashboard();
    } else {
      notify("Failed to update document", true);
    }
  };

  const handleSaveAnswer = async (id: string) => {
    const answer = (answerDrafts[id] || "").trim();
    const isPublic = publicDrafts[id] ?? true;
    const res = await fetch(`/api/questions/${id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer, isPublic }),
    });
    if (res.ok) {
      notify(answer ? "Answer saved & published!" : "Moved back to pending.");
      loadQuestions();
      loadDashboard();
    } else {
      notify("Failed to save answer", true);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm("Delete this question?")) return;
    const res = await fetch(`/api/questions/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Question deleted.");
      loadQuestions();
      loadDashboard();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    if (res.ok) {
      const updated = await res.json();
      setProfile(updated);
      notify("Profile saved! All shared links now reflect your updates.");
    } else {
      notify("Failed to save profile", true);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  };

  const navItems: { id: Tab; label: string; icon: React.ReactNode; badge?: number; alert?: boolean }[] = [
    { id: "overview", label: "Documents", icon: <FileText className="w-4 h-4" />, badge: stats.totalDocuments },
    { id: "upload", label: "Upload & Share", icon: <Upload className="w-4 h-4" /> },
    {
      id: "inbox",
      label: "Questions Inbox",
      icon: <Inbox className="w-4 h-4" />,
      badge: stats.pendingQuestions > 0 ? stats.pendingQuestions : undefined,
      alert: true,
    },
    { id: "profile", label: "My Profile", icon: <User className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-3 px-2 pb-5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-900 to-blue-700 text-white grid place-items-center font-display text-2xl">
            D
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">DocShare</div>
            <div className="text-xs text-slate-500">Creator Studio</div>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1 flex-wrap lg:flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                tab === item.id
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded-full ${
                    item.alert
                      ? "bg-amber-100 text-amber-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 p-3 mt-4 rounded-xl bg-slate-50 border border-slate-200">
          {profile.logoUrl ? (
            <div className="w-11 h-9 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0">
              <img
                src={profile.logoUrl}
                alt={`${profile.name} logo`}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-bold grid place-items-center shrink-0">
              {initials(profile.name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">{profile.name}</div>
            <div className="text-xs text-slate-500 truncate">{profile.role}</div>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 lg:p-10 max-w-5xl w-full mx-auto">
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{TAB_META[tab][0]}</h1>
            <p className="text-sm text-slate-500 mt-1">{TAB_META[tab][1]}</p>
          </div>
          <button
            onClick={() => setTab("upload")}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Shared Document
          </button>
        </header>

        {/* OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-7">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Shared Documents", val: stats.totalDocuments, cls: "text-slate-900" },
                { label: "Total Link Views", val: stats.totalViews, cls: "text-slate-900" },
                { label: "Pending Questions", val: stats.pendingQuestions, cls: "text-amber-600" },
                { label: "Answered Questions", val: stats.answeredQuestions, cls: "text-emerald-600" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
                >
                  <div className="text-xs font-medium text-slate-500">{s.label}</div>
                  <div className={`text-3xl font-bold mt-1 ${s.cls}`}>{s.val}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900">Your Shared Links</h2>
                <span className="text-xs text-slate-500">Copy or preview how recipients see each document.</span>
              </div>

              {docs.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center text-sm text-slate-500">
                  No documents yet. Click <strong>New Shared Document</strong> to create your first link!
                </div>
              ) : (
                <div className="space-y-3">
                  {docs.map((doc) => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/s/${doc.slug}`
                        : `/s/${doc.slug}`;
                    return (
                      <article
                        key={doc.id}
                        className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 shadow-sm flex flex-col md:flex-row justify-between gap-4 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center flex-wrap gap-2 mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                              {doc.fileType}
                            </span>
                            <span className="text-xs text-slate-400">{formatDate(doc.createdAt)}</span>
                            <span className="text-xs text-slate-400">&middot; {doc.views} views</span>
                            <span className="text-xs text-slate-400">&middot; {doc.questionCount} questions</span>
                            {doc.pendingQuestionCount > 0 && (
                              <button
                                onClick={() => {
                                  setInboxDocFilter(doc.id);
                                  setTab("inbox");
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200"
                              >
                                <MessageSquare className="w-3 h-3" />
                                {doc.pendingQuestionCount} pending
                              </button>
                            )}
                          </div>
                          <h3 className="font-semibold text-slate-900">{doc.title}</h3>
                          <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">
                            {doc.reason || "No reason provided."}
                          </p>
                          <a
                            href={`/s/${doc.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mt-2"
                          >
                            {url}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="flex flex-wrap items-start gap-2 shrink-0">
                          <button
                            onClick={() => copyText(url)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </button>
                          <a
                            href={`/s/${doc.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-700 text-xs font-semibold text-white transition"
                          >
                            Open
                          </a>
                          <button
                            onClick={() => setEditingDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                            title="Edit details"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteDoc(doc.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* UPLOAD */}
        {tab === "upload" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 shadow-sm">
            <div className="inline-flex p-1 bg-slate-100 rounded-lg mb-6">
              {(["file", "paste"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setUploadMode(m)}
                  className={`px-4 py-2 rounded-md text-sm font-semibold transition ${
                    uploadMode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {m === "file" ? "Upload a File" : "Paste Text / Markdown"}
                </button>
              ))}
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-5">
              {uploadMode === "file" ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const file = e.dataTransfer.files[0];
                    if (file) handleFilePick(file);
                  }}
                  className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition ${
                    dragOver
                      ? "border-blue-600 bg-blue-50"
                      : "border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/40"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".md,.markdown,.txt,.docx,.pdf,.csv,.json,.html,.htm,.png,.jpg,.jpeg,.webp,.gif,.svg"
                    onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                  />
                  <Upload className="w-8 h-8 text-blue-700 mx-auto mb-3" />
                  <div className="font-semibold text-slate-900">
                    Drop your document here or click to browse
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Supports Markdown, Word (.docx), PDF, Plain Text, CSV, JSON, HTML &amp; Images (up to 25 MB)
                  </div>
                  {selectedFile && (
                    <div className="inline-flex items-center gap-1.5 mt-4 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-semibold text-slate-800">Document Content</label>
                    <select
                      value={rawFormat}
                      onChange={(e) => setRawFormat(e.target.value as "markdown" | "text")}
                      className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white"
                    >
                      <option value="markdown">Format as Markdown</option>
                      <option value="text">Format as Plain Text</option>
                    </select>
                  </div>
                  <textarea
                    rows={10}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="# Project Proposal&#10;&#10;Paste your notes, report, or markdown here. We will format it into a clean shareable page..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Document Title</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g., Q4 Web Platform Scaling Architecture"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Reason for Sharing{" "}
                  <span className="text-xs font-normal text-slate-400">
                    Shown prominently above the document
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={docReason}
                  onChange={(e) => setDocReason(e.target.value)}
                  placeholder="e.g., Sharing this overview ahead of our kickoff call so you can review the architecture, timelines, and automation workflow."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Thank You Message</label>
                <input
                  type="text"
                  value={docThankYou}
                  onChange={(e) => setDocThankYou(e.target.value)}
                  placeholder="Thank you for taking out time to read this."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition"
                >
                  {uploading ? "Converting..." : "Convert & Generate Share Link"}
                </button>
              </div>
            </form>

            {shareResult && (
              <div className="mt-6 p-5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white grid place-items-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-emerald-900 text-sm">
                      Document converted &amp; ready to share!
                    </div>
                    <div className="text-xs text-emerald-700">{shareResult.title}</div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    readOnly
                    value={shareResult.url}
                    className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(shareResult.url)}
                    className="px-4 py-2 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-sm font-semibold text-emerald-900"
                  >
                    Copy Link
                  </button>
                  <a
                    href={`/s/${shareResult.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
                  >
                    Open Page
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* INBOX */}
        {tab === "inbox" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <div className="flex gap-2">
                {(["all", "pending", "answered"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setInboxFilter(f)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize border transition ${
                      inboxFilter === f
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <select
                value={inboxDocFilter}
                onChange={(e) => setInboxDocFilter(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="">All Documents</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>

            {questions.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center text-sm text-slate-500">
                No questions match this filter yet.
              </div>
            ) : (
              <div className="space-y-4">
                {questions.map((q) => (
                  <article
                    key={q.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="font-semibold text-sm text-slate-900">
                          {q.askerName}{" "}
                          {q.askerEmail && (
                            <span className="font-normal text-xs text-slate-400">
                              &lt;{q.askerEmail}&gt;
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          On <strong>{q.documentTitle}</strong> &middot; {formatDate(q.createdAt)}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                          q.status === "answered"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {q.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed mb-4">{q.question}</p>

                    <div className="border-t border-slate-100 pt-4 space-y-3">
                      <textarea
                        rows={3}
                        value={answerDrafts[q.id] ?? ""}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Type your answer here..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={publicDrafts[q.id] ?? true}
                            onChange={(e) =>
                              setPublicDrafts((prev) => ({
                                ...prev,
                                [q.id]: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-300 text-blue-700"
                          />
                          Show answered Q&amp;A publicly on the shared link
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveAnswer(q.id)}
                            className="px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                          >
                            {q.status === "answered" ? "Update Answer" : "Send Answer"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PROFILE */}
        {tab === "profile" && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 shadow-sm">
            <p className="text-sm text-slate-500 mb-6">
              This introduction appears at the top of every link you share, right before your reason for sharing and document.
            </p>
            <form onSubmit={handleSaveProfile} className="space-y-5">
              {/* Profile Logo Upload */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
                {profile.logoUrl ? (
                  <div className="w-24 h-16 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center shrink-0">
                    <img
                      src={profile.logoUrl}
                      alt={`${profile.name} logo`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-slate-900 to-blue-700 text-white text-xl font-bold grid place-items-center shrink-0">
                    {initials(profile.name)}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-slate-800">Profile Logo / Avatar</div>
                  <div className="text-xs text-slate-500">
                    Replaces the initials badge in your Studio sidebar and on every shared link. PNG, JPG, WebP, or SVG (max 1 MB).
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                      className="hidden"
                      onChange={(e) => handleLogoPick(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      {profile.logoUrl ? "Change Logo" : "Upload Logo"}
                    </button>
                    {profile.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setProfile({ ...profile, logoUrl: "" })}
                        className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Your Full Name</label>
                  <input
                    required
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Your Role / Title</label>
                  <input
                    required
                    value={profile.role}
                    onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">What You Do</label>
                <textarea
                  rows={3}
                  required
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Contact Email (optional)</label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Website / Portfolio (optional)</label>
                  <input
                    type="url"
                    value={profile.website}
                    onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                    placeholder="https://yourportfolio.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Default Thank You Line</label>
                <input
                  value={profile.defaultThankYou}
                  onChange={(e) => setProfile({ ...profile, defaultThankYou: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* Edit Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 grid place-items-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Edit Shared Document</h3>
              <button
                onClick={() => setEditingDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Title</label>
                <input
                  required
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Reason for Sharing</label>
                <textarea
                  rows={3}
                  value={editingDoc.reason}
                  onChange={(e) => setEditingDoc({ ...editingDoc, reason: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Thank You Message</label>
                <input
                  value={editingDoc.thankYou}
                  onChange={(e) => setEditingDoc({ ...editingDoc, thankYou: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl text-sm font-medium text-white shadow-lg ${
            toast.err ? "bg-red-700" : "bg-slate-900"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

