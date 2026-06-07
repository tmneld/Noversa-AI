import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence, useInView, useScroll, useTransform } from "framer-motion";
import {
  FileText, Sparkles, Zap, Lock, Wand2, ArrowRight, Layers, CheckCircle2,
  Menu, X, ChevronUp, MessageSquare, Scissors, Unlock, RotateCw, Trash2,
  Image as ImageIcon, Files, Type, Shield, Twitter, Linkedin, Github, Send, Star,
  Scale, Palette, DollarSign, Briefcase, XCircle, Check, Download, Bot,
  Globe, ChevronDown, Highlighter, Languages, Cpu, FlaskConical,
  GitMerge, Hash, Droplet, Search, EyeOff, Crop, Maximize2, Monitor,
  FileImage, FileSpreadsheet, Presentation, Edit3, Copy, FileType2,
  Eraser, ScanLine, FileCode2, Brain, BookOpen, Crown, Sigma, ExternalLink
} from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { type Language } from "@/contexts/language-context";

const PUBLIC_LANG_KEY = "noversa-public-lang";

function getPublicLang(): Language {
  const saved = typeof window !== "undefined" ? localStorage.getItem(PUBLIC_LANG_KEY) : null;
  if (saved === "ar" || saved === "en" || saved === "fr" || saved === "es") return saved;
  return "en";
}

function setPublicLangStorage(lang: Language) {
  localStorage.setItem(PUBLIC_LANG_KEY, lang);
}

/* ─── translations ───────────────────────────────────────────────────────────── */

const T: Record<Language, {
  nav: { features: string; howItWorks: string; tools: string; pricing: string };
  login: string; getStarted: string; openChat: string; getStartedFree: string;
  language: string;
  heroBadge: string;
  heroTitle: string;
  rotatingWords: string[];
  heroSubtitle: string;
  heroPlaceholder: string;
  tryIt: string;
  heroHint: string;
  tryFree: string;
  trustedBy: string;
  stats: { documents: string; tools: string; uptime: string; avgProcessing: string };
  demoSection: { badge: string; heading: string; sub: string };
  demoMessages: { user1: string; ai1: string; user2: string; user2files: string[]; ai2: string; aiFinal: string; aiDownload: string };
  heroChat: { user: string; ai: string; aiDownloadLabel: string };
  featuresHeading: string;
  featuresSub: string;
  features: Array<{ title: string; desc: string; bullets: string[] }>;
  extraBadge: string;
  extraHeading: string;
  extraSub: string;
  extraFeatures: Array<{ title: string; desc: string }>;
  compressHeading: string;
  compressSub: string;
  before: string;
  after: string;
  originalSize: string;
  aiCompressed: string;
  comparisonHeading: string;
  comparisonSub: string;
  traditionalTools: string;
  comparisonRows: Array<{ label: string; old: string; neu: string }>;
  howHeading: string;
  howSub: string;
  steps: Array<{ title: string; desc: string }>;
  usecasesHeading: string;
  usecasesSub: string;
  useCases: Array<{ title: string; desc: string }>;
  toolsHeading: string;
  toolsSub: string;
  toolsShowAll: string;
  toolsShowFewer: string;
  tools: Array<{ name: string; desc: string }>;
  categoriesBadge: string;
  categoriesHeading: string;
  categoriesSub: string;
  categories: Array<{ name: string; desc: string }>;
  formatsHeading: string;
  formatsSub: string;
  testimonialsHeading: string;
  testimonialsSub: string;
  testimonials: Array<{ name: string; role: string; avatar: string; rating: number; text: string }>;
  pricingHeading: string;
  pricingSub: string;
  monthly: string;
  yearly: string;
  perMonth: string;
  billedAnnually: string;
  trialNote: string;
  getPlan: string;
  mostPopular: string;
  plans: Array<{ name: string; badge?: string | null; desc: string; features: string[] }>;
  bestValue: string;
  productsHeading: string;
  productsSub: string;
  productsSection: Array<{ badge: string; name: string; tagline: string; desc: string; features: string[]; cta: string; href: string }>;
  ctaHeading1: string;
  ctaHeading2: string;
  ctaSub: string;
  startFree: string;
  goToChat: string;
  seeHowItWorks: string;
  footerDesc: string;
  footerProduct: string;
  footerCompany: string;
  footerLegal: string;
  footerLinks: { features: string; tools: string; howItWorks: string; pricing: string; about: string; blog: string; careers: string; contact: string; privacy: string; terms: string; cookies: string; gdpr: string };
  copyright: string;
  builtWith: string;
  cookieText: string;
  cookiePolicy: string;
  manage: string;
  acceptAll: string;
  authModalTitle: string;
  authModalSub: string;
  createAccount: string;
  haveAccount: string;
  cancel: string;
  tryItFree: string;
  poweredByAI: string;
  seeInAction: string;
  download: string;
}> = {
  en: {
    nav: { features: "Features", howItWorks: "How It Works", tools: "Tools", pricing: "Pricing" },
    login: "Log in", getStarted: "Get Started", openChat: "Open Chat", getStartedFree: "Get Started Free",
    language: "Language",
    heroBadge: "Documents & Images meet AI",
    heroTitle: "Ask the AI to",
    rotatingWords: ["compress PDFs", "convert to Word", "extract text with OCR", "remove backgrounds", "merge documents", "convert Excel to PDF", "edit images"],
    heroSubtitle: "Stop juggling 10 apps. Compress, convert, OCR, edit and transform PDFs, images, Word, Excel and PowerPoint — all from one chat.",
    heroPlaceholder: "e.g. Convert my PDF to Word, Remove background…",
    tryIt: "Try it",
    heroHint: "Enter to submit · No credit card required",
    tryFree: "Try it for free",
    trustedBy: "Trusted by teams using",
    stats: { documents: "Documents Processed", tools: "AI Tools", uptime: "Uptime", avgProcessing: "Average Processing" },
    demoSection: { badge: "See it in action", heading: "Watch the AI handle it all", sub: "No setup. No menus. Just type what you need." },
    demoMessages: {
      user1: "Hey, I have 3 invoices I need to compress and then merge into a single PDF.",
      ai1: "Sure! Please upload your 3 invoice PDFs and I'll handle the compression and merging.",
      user2: "Here they are",
      user2files: ["invoice-jan.pdf", "invoice-feb.pdf", "invoice-mar.pdf"],
      ai2: "Processing now — compressing all 3 files and merging them into one...",
      aiFinal: "Done! All 3 invoices compressed by 72% and merged into one clean PDF.",
      aiDownload: "merged_invoices.pdf",
    },
    heroChat: { user: "Hey, compress these 3 invoices and merge them into one PDF.", ai: "Done! Compressed and merged all 3 files. Total size reduced by", aiDownloadLabel: "Download" },
    featuresHeading: "One interface. Endless capabilities.",
    featuresSub: "Upload your document and tell the AI what you need. No clunky menus. No learning curve.",
    features: [
      { title: "Lightning Fast Processing", desc: "Process huge documents in seconds using optimized workers. No waiting, no queues.", bullets: ["Sub-2-second processing", "Handles files up to 100MB", "Parallel job execution"] },
      { title: "Natural Language Interface", desc: "Just describe what you need in plain English. No learning curve, no menus, no buttons.", bullets: ["Understands vague requests", "Context-aware conversations", "Multi-step task chaining"] },
      { title: "Bank-Grade Security", desc: "Files are encrypted at rest and deleted automatically after processing. Your data stays yours.", bullets: ["AES-256 encryption", "Auto-deletion after 24h", "No third-party sharing"] },
    ],
    extraBadge: "Powered by AI",
    extraHeading: "Everything you need, nothing you don't.",
    extraSub: "From smart compression to multilingual annotations — all through a single conversational interface.",
    extraFeatures: [
      { title: "Smart Compression", desc: "AI analyzes each file and offers precise size estimates before processing. Choose Light, Balanced, or Maximum compression per file." },
      { title: "Intelligent Merge", desc: "Merge full PDFs or specific page ranges in any order. Combine page 3 of file A with the last page of file B — just describe it." },
      { title: "Word & PDF Annotation", desc: "Highlight any word or phrase across an entire PDF or DOCX file in any color. Add comments on every occurrence — all through chat." },
      { title: "Multi-language AI", desc: "Write to the AI in Arabic, English, French, Spanish — or any language. It detects your language and always replies in kind." },
      { title: "Secure Processing", desc: "Files are encrypted in transit, processed in isolated sandboxes, and automatically deleted after 24 hours. Your data stays yours." },
      { title: "Instant Download", desc: "Every processed file is available for immediate download directly inside the chat. No waiting, no email links, no extra steps." },
    ],
    compressHeading: "See the difference instantly",
    compressSub: "Just say \"compress this PDF\" and Noversa AI handles the rest.",
    before: "Before",
    after: "After",
    originalSize: "Original file size",
    aiCompressed: "AI-compressed · quality preserved",
    comparisonHeading: "Old way vs. Noversa AI",
    comparisonSub: "See why thousands are switching.",
    traditionalTools: "Traditional Tools",
    comparisonRows: [
      { label: "Processing speed", old: "Minutes per file", neu: "Under 2 seconds" },
      { label: "Learning curve", old: "Hours of tutorials", neu: "Just describe it" },
      { label: "Cost", old: "$30–$100/month", neu: "From $7/month" },
      { label: "Multi-step tasks", old: "Juggle 3+ separate apps", neu: "One conversation" },
      { label: "Natural language", old: "No — menus only", neu: "Yes — any language" },
      { label: "File security", old: "Stored on their servers", neu: "Deleted after processing" },
      { label: "Annotation & comments", old: "Requires Acrobat Pro", neu: "Just ask the AI" },
    ],
    howHeading: "How it works",
    howSub: "From question to finished document in four simple steps.",
    steps: [
      { title: "Ask", desc: "Type your request in plain English — no technical knowledge required." },
      { title: "Upload", desc: "The AI prompts you to attach your PDF with a simple drag-and-drop." },
      { title: "Process", desc: "Our engine applies the correct operation instantly with zero configuration." },
      { title: "Download", desc: "Your processed file is ready — download it directly from the chat." },
    ],
    usecasesHeading: "Built for every professional",
    usecasesSub: "Whether you're in law, design, finance, or HR — Noversa AI adapts to your workflow.",
    useCases: [
      { title: "Legal Teams", desc: "Redact sensitive info, merge case files, protect confidential documents, and split lengthy contracts — all through a single chat window." },
      { title: "Creative Designers", desc: "Compress large portfolio PDFs, extract individual pages, add watermarks to proofs, and merge client deliverables without leaving your flow." },
      { title: "Finance Teams", desc: "Batch-process hundreds of invoices, add page numbers to reports, protect payroll documents with passwords, and merge quarterly filings." },
      { title: "HR Managers", desc: "Assemble onboarding packets, split policy documents, protect employee records, and rotate scanned forms — done in seconds, not hours." },
    ],
    toolsHeading: "Every document tool you'll ever need",
    toolsSub: "25+ powerful AI tools — PDFs, images, Word, Excel, PowerPoint & OCR — all from a single chat.",
    toolsShowAll: "Show all {n} tools",
    toolsShowFewer: "Show fewer tools",
    tools: [
      { name: "Merge PDF",         desc: "Combine multiple PDFs into one" },
      { name: "Split PDF",         desc: "Extract or separate pages" },
      { name: "Compress PDF",      desc: "Reduce file size without quality loss" },
      { name: "Rotate PDF",        desc: "Rotate pages to the correct orientation" },
      { name: "Extract Pages",     desc: "Pull specific pages from any PDF" },
      { name: "Delete Pages",      desc: "Remove unwanted pages" },
      { name: "PDF to Word",       desc: "Convert PDF to an editable DOCX file" },
      { name: "PDF to JPG",        desc: "Convert each PDF page to a JPG image" },
      { name: "PDF to PNG",        desc: "Convert each PDF page to a PNG image" },
      { name: "Word to PDF",       desc: "Convert DOC/DOCX to PDF" },
      { name: "Images to PDF",     desc: "Merge multiple images into a single PDF" },
      { name: "PowerPoint to PDF", desc: "Convert PPTX presentation to PDF" },
      { name: "PowerPoint to PNG", desc: "Export each slide as a PNG image" },
      { name: "Excel to PDF",      desc: "Convert XLSX spreadsheet to PDF" },
      { name: "Excel to CSV",      desc: "Export each sheet to a CSV file" },
      { name: "Word to Text",      desc: "Extract plain text from DOC/DOCX" },
      { name: "Protect PDF",       desc: "Add password protection" },
      { name: "Unlock PDF",        desc: "Remove password from PDF" },
      { name: "Redact PDF",        desc: "Black out sensitive text permanently" },
      { name: "Annotate PDF",      desc: "Highlight words or add annotations" },
      { name: "Remove Background", desc: "AI-powered background removal" },
      { name: "Convert Image",     desc: "Convert between PNG, JPG, WebP, GIF" },
      { name: "Resize Image",      desc: "Scale image to specific dimensions" },
      { name: "Crop Image",        desc: "Trim image to a specific area" },
      { name: "AI OCR (PDF)",      desc: "Make scanned PDFs text-searchable" },
      { name: "OCR Image",         desc: "Extract text from any image or photo" },
      { name: "Watermark PDF",     desc: "Add custom text watermarks" },
      { name: "Number Pages",      desc: "Add page numbers automatically" },
    ],
    categoriesBadge: "All-in-one toolbox",
    categoriesHeading: "Six categories, one chat.",
    categoriesSub: "From organizing PDFs to OCR and image editing — Noversa AI replaces a whole stack of apps.",
    categories: [
      { name: "Organize PDF",        desc: "Merge, split, rotate, compress, extract or delete pages." },
      { name: "Convert PDF",         desc: "PDF ↔ Word, JPG, PNG. Images to PDF in one click." },
      { name: "Office Conversion",   desc: "Word, Excel, PowerPoint to PDF or other formats." },
      { name: "Security & Edit",     desc: "Protect, unlock, redact and annotate documents." },
      { name: "Image Tools",         desc: "Remove background, convert, resize and crop images." },
      { name: "AI OCR & Advanced",   desc: "Extract text from scans and images, watermark, number." },
    ],
    formatsHeading: "Works with every format you use",
    formatsSub: "PDF · DOCX · XLSX · PPTX · JPG · PNG · WebP · CSV · TXT and more.",
    testimonialsHeading: "Loved by professionals",
    testimonialsSub: "Join thousands saving hours every week.",
    testimonials: [
      { name: "Sarah K.", role: "Operations Manager", avatar: "S", rating: 5, text: "I used to spend 30 minutes compressing and merging reports. Now I just type what I want and it's done in seconds. Game changer." },
      { name: "Marcus R.", role: "Legal Assistant", avatar: "M", rating: 5, text: "Protecting and redacting sensitive documents used to require expensive software. This does it all through a chat window. Brilliant." },
      { name: "Priya N.", role: "Freelance Designer", avatar: "P", rating: 5, text: "The AI understands what I mean even when I describe things vaguely. It just works. The dark theme is gorgeous too." },
      { name: "Daniel W.", role: "Finance Analyst", avatar: "D", rating: 5, text: "We process hundreds of financial PDFs per week. This tool cut our document processing time by 80%. Absolutely indispensable." },
      { name: "Lena M.", role: "HR Manager", avatar: "L", rating: 5, text: "Onboarding packets, contracts, policy docs — I just ask the AI and everything is handled. My team loves it." },
      { name: "James T.", role: "Startup Founder", avatar: "J", rating: 5, text: "Replaced three separate PDF tools with this one chat interface. Cheaper, faster, and honestly way more fun to use." },
    ],
    pricingHeading: "Simple, transparent pricing",
    pricingSub: "No surprises. Cancel anytime.",
    monthly: "Monthly",
    yearly: "Yearly",
    perMonth: "/month",
    billedAnnually: "billed annually · save 22%",
    trialNote: "All plans include a 7-day free trial. No credit card required to start.",
    getPlan: "Get {plan}",
    mostPopular: "Most Popular",
    plans: [
      { name: "PDF Chat", badge: null, desc: "For individuals who process documents.", features: ["100 documents / month", "10 MB max file size", "All 25+ PDF & image tools", "AI chat interface", "Email support"] },
      { name: "LaTeX Pro", badge: null, desc: "For researchers and academic writers.", features: ["Unlimited compilations", "Real-time LaTeX preview", "AI equation assistance", "Template library", "Instant PDF export"] },
      { name: "CalmFlow", badge: null, desc: "For focused reading and deep study.", features: ["Bionic reading mode", "AI Read Aloud (TTS)", "ADHD focus & timer tools", "Custom fonts, themes & spacing", "Arabic & multilingual support"] },
      { name: "Ultimate", badge: "Best Value", desc: "All three products, one unbeatable price.", features: ["Everything in all plans", "Unlimited documents", "Priority processing", "Advanced AI (GPT-5)", "API access", "Priority support", "Early access to new tools"] },
    ],
    bestValue: "Best Value",
    productsHeading: "Three tools. One platform.",
    productsSub: "AI PDF chat, professional LaTeX editing, and science-backed focus tools — all under one roof.",
    productsSection: [
      { badge: "AI Document Tools", name: "Noversa AI Chat", tagline: "All your document tasks, done in one conversation.", desc: "Process PDFs, images, Word, Excel and PowerPoint through natural language. No menus, no learning curve — just ask.", features: ["25+ PDF & image tools", "Natural language interface", "OCR, convert, compress, merge", "Multi-language support", "Bank-grade security"], cta: "Open Chat", href: "/chat" },
      { badge: "LaTeX Editor", name: "Noversa LaTeX", tagline: "Write LaTeX like a pro. No setup required.", desc: "A powerful AI-assisted LaTeX editor with live preview, smart auto-complete, and instant PDF compilation right in the browser.", features: ["Real-time LaTeX preview", "AI equation & formula help", "Rich template library", "Instant PDF export", "Supports all major packages"], cta: "Open Editor", href: "/latex/" },
      { badge: "Focus & Reading", name: "Noversa CalmFlow", tagline: "Read better. Focus deeper. Work calmer.", desc: "Science-backed reading tools with bionic reading, Azure-powered TTS read-aloud, and an ADHD-friendly focus interface.", features: ["Bionic reading mode", "AI Read Aloud (TTS)", "ADHD focus & Pomodoro timer", "Custom fonts, themes & spacing", "Arabic & multilingual TTS"], cta: "Try CalmFlow", href: "/clarity/" },
    ],
    ctaHeading1: "Your documents,",
    ctaHeading2: "handled by AI.",
    ctaSub: "Join thousands of professionals saving hours every week.",
    startFree: "Start for Free",
    goToChat: "Go to Chat",
    seeHowItWorks: "See how it works",
    footerDesc: "AI-powered PDF processing through natural language. The smartest way to work with documents.",
    footerProduct: "Product",
    footerCompany: "Company",
    footerLegal: "Legal",
    footerLinks: { features: "Features", tools: "Tools", howItWorks: "How It Works", pricing: "Pricing", about: "About", blog: "Blog", careers: "Careers", contact: "Contact", privacy: "Privacy Policy", terms: "Terms of Service", cookies: "Cookie Policy", gdpr: "GDPR" },
    copyright: "All rights reserved.",
    builtWith: "Built with AI. Powered by humans.",
    cookieText: "We use cookies to improve your experience and analyse site usage. By continuing you accept our",
    cookiePolicy: "Cookie Policy",
    manage: "Manage",
    acceptAll: "Accept All",
    authModalTitle: "Create a free account",
    authModalSub: "Sign up to use the AI chat — it's completely free.",
    createAccount: "Create Free Account",
    haveAccount: "I already have an account",
    cancel: "Cancel",
    tryItFree: "Try it free",
    poweredByAI: "Powered by AI",
    seeInAction: "See it in action",
    download: "Download",
  },

  ar: {
    nav: { features: "الميزات", howItWorks: "كيف يعمل", tools: "الأدوات", pricing: "الأسعار" },
    login: "تسجيل الدخول", getStarted: "ابدأ الآن", openChat: "فتح المحادثة", getStartedFree: "ابدأ مجاناً",
    language: "اللغة",
    heroBadge: "المستندات والصور تلتقي بالذكاء الاصطناعي",
    heroTitle: "اطلب من الذكاء الاصطناعي أن",
    rotatingWords: ["يضغط ملفات PDF", "يحوّل إلى Word", "يستخرج النص بـ OCR", "يزيل الخلفيات", "يدمج المستندات", "يحوّل Excel إلى PDF", "يحرّر الصور"],
    heroSubtitle: "لا تتنقّل بين ١٠ تطبيقات. اضغط، حوّل، استخرج، حرّر وعدّل PDF والصور وWord وExcel وPowerPoint — كل ذلك من محادثة واحدة.",
    heroPlaceholder: "مثال: حوّل PDF إلى Word، أزل الخلفية…",
    tryIt: "جرّبه",
    heroHint: "اضغط Enter للإرسال · لا تحتاج بطاقة ائتمان",
    tryFree: "جرّبه مجاناً",
    trustedBy: "موثوق به من الفرق التي تستخدم",
    stats: { documents: "مستند تمت معالجته", tools: "أدوات ذكية", uptime: "وقت التشغيل", avgProcessing: "متوسط المعالجة" },
    demoSection: { badge: "شاهده أثناء العمل", heading: "شاهد الذكاء الاصطناعي يتعامل مع كل شيء", sub: "بلا إعداد. بلا قوائم. فقط اكتب ما تريد." },
    demoMessages: {
      user1: "مرحباً، لدي ٣ فواتير أريد ضغطها ثم دمجها في ملف PDF واحد.",
      ai1: "بالتأكيد! يرجى رفع ملفات PDF الثلاثة وسأتعامل مع الضغط والدمج.",
      user2: "هذه هي",
      user2files: ["invoice-jan.pdf", "invoice-feb.pdf", "invoice-mar.pdf"],
      ai2: "جارٍ المعالجة الآن — ضغط ٣ ملفات ودمجها في واحد...",
      aiFinal: "تم! تم ضغط ٣ فواتير بنسبة ٧٢٪ ودمجها في ملف PDF واحد نظيف.",
      aiDownload: "merged_invoices.pdf",
    },
    heroChat: { user: "مرحباً، اضغط هذه الـ ٣ فواتير وادمجها في ملف PDF واحد.", ai: "تم! تم ضغط ودمج جميع الملفات الثلاثة. تقليص الحجم الإجمالي بنسبة", aiDownloadLabel: "تحميل" },
    featuresHeading: "واجهة واحدة. إمكانيات لا تنتهي.",
    featuresSub: "قم بتحميل مستندك وأخبر الذكاء الاصطناعي بما تريد. بلا قوائم معقدة. بلا منحنى تعليمي.",
    features: [
      { title: "معالجة سريعة كالبرق", desc: "معالجة المستندات الضخمة في ثوانٍ باستخدام معالجات محسّنة. بلا انتظار، بلا قوائم انتظار.", bullets: ["معالجة أقل من ثانيتين", "يدعم ملفات حتى ١٠٠ ميجابايت", "تنفيذ متوازي للمهام"] },
      { title: "واجهة اللغة الطبيعية", desc: "فقط صف ما تريد بلغتك الطبيعية. بلا منحنى تعليمي، بلا قوائم، بلا أزرار.", bullets: ["يفهم الطلبات الغامضة", "محادثات واعية بالسياق", "ربط المهام متعددة الخطوات"] },
      { title: "أمان على مستوى البنوك", desc: "الملفات مشفرة ومحذوفة تلقائياً بعد المعالجة. بياناتك تبقى ملكك.", bullets: ["تشفير AES-256", "حذف تلقائي بعد ٢٤ ساعة", "بلا مشاركة مع أطراف ثالثة"] },
    ],
    extraBadge: "مدعوم بالذكاء الاصطناعي",
    extraHeading: "كل ما تحتاجه، وليس ما لا تحتاجه.",
    extraSub: "من الضغط الذكي إلى التعليقات متعددة اللغات — كل ذلك من خلال واجهة محادثة واحدة.",
    extraFeatures: [
      { title: "ضغط ذكي", desc: "يحلل الذكاء الاصطناعي كل ملف ويقدم تقديرات دقيقة للحجم. اختر الضغط خفيف أو متوازن أو أقصى لكل ملف." },
      { title: "دمج ذكي", desc: "ادمج ملفات PDF كاملة أو نطاقات صفحات محددة بأي ترتيب. ادمج صفحة ٣ من الملف أ مع آخر صفحة من الملف ب — فقط صف ذلك." },
      { title: "تعليق Word وPDF", desc: "ظلّل أي كلمة أو عبارة عبر ملف PDF أو DOCX كامل بأي لون. أضف تعليقات على كل تكرار — كل ذلك من خلال المحادثة." },
      { title: "ذكاء اصطناعي متعدد اللغات", desc: "اكتب للذكاء الاصطناعي بالعربية أو الإنجليزية أو الفرنسية أو الإسبانية — أو أي لغة. يكتشف لغتك ويرد بها دائماً." },
      { title: "معالجة آمنة", desc: "الملفات مشفرة أثناء النقل، وتُعالج في بيئات معزولة، وتُحذف تلقائياً بعد ٢٤ ساعة. بياناتك تبقى ملكك." },
      { title: "تحميل فوري", desc: "كل ملف معالج متاح للتحميل الفوري مباشرة داخل المحادثة. بلا انتظار، بلا روابط بريد إلكتروني، بلا خطوات إضافية." },
    ],
    compressHeading: "شاهد الفرق فوراً",
    compressSub: "فقط قل \"اضغط هذا الـ PDF\" وNoversa AI يتعامل مع الباقي.",
    before: "قبل",
    after: "بعد",
    originalSize: "حجم الملف الأصلي",
    aiCompressed: "مضغوط بالذكاء الاصطناعي · جودة محفوظة",
    comparisonHeading: "الطريقة القديمة مقابل Noversa AI",
    comparisonSub: "شاهد لماذا يتحول الآلاف.",
    traditionalTools: "الأدوات التقليدية",
    comparisonRows: [
      { label: "سرعة المعالجة", old: "دقائق لكل ملف", neu: "أقل من ثانيتين" },
      { label: "منحنى التعلم", old: "ساعات من الدروس", neu: "فقط صفه" },
      { label: "التكلفة", old: "٣٠–١٠٠ دولار/شهر", neu: "من ٧ دولار/شهر" },
      { label: "المهام متعددة الخطوات", old: "التنقل بين ٣+ تطبيقات", neu: "محادثة واحدة" },
      { label: "اللغة الطبيعية", old: "لا — قوائم فقط", neu: "نعم — أي لغة" },
      { label: "أمان الملفات", old: "مخزنة على خوادمهم", neu: "محذوفة بعد المعالجة" },
      { label: "التعليقات والتحرير", old: "يتطلب Acrobat Pro", neu: "فقط اسأل الذكاء الاصطناعي" },
    ],
    howHeading: "كيف يعمل",
    howSub: "من السؤال إلى المستند المكتمل في أربع خطوات بسيطة.",
    steps: [
      { title: "اسأل", desc: "اكتب طلبك بلغة طبيعية — لا تحتاج معرفة تقنية." },
      { title: "ارفع", desc: "يطلب منك الذكاء الاصطناعي إرفاق ملف PDF بسحب وإفلات بسيط." },
      { title: "عالج", desc: "يُطبّق محركنا العملية الصحيحة فوراً بدون أي إعداد." },
      { title: "حمّل", desc: "ملفك المعالج جاهز — قم بتحميله مباشرة من المحادثة." },
    ],
    usecasesHeading: "مبني لكل محترف",
    usecasesSub: "سواء كنت في القانون أو التصميم أو المالية أو الموارد البشرية — يتكيف Noversa AI مع سير عملك.",
    useCases: [
      { title: "الفرق القانونية", desc: "احذف المعلومات الحساسة، ادمج ملفات القضايا، احمِ المستندات السرية، وقسّم العقود الطويلة — كل ذلك من نافذة محادثة واحدة." },
      { title: "المصممون الإبداعيون", desc: "اضغط ملفات PDF كبيرة، استخرج صفحات فردية، أضف علامات مائية للمسودات، وادمج مستندات العملاء دون مغادرة سير عملك." },
      { title: "فرق المالية", desc: "معالجة مئات الفواتير، إضافة أرقام الصفحات للتقارير، حماية وثائق الرواتب بكلمات مرور، ودمج الملفات الربع سنوية." },
      { title: "مديرو الموارد البشرية", desc: "إعداد حزم الاستقبال، تقسيم وثائق السياسات، حماية سجلات الموظفين، وتدوير النماذج الممسوحة ضوئياً — في ثوانٍ لا ساعات." },
    ],
    toolsHeading: "كل أداة مستندات ستحتاجها",
    toolsSub: "أكثر من ٢٥ أداة ذكية — PDF وصور وWord وExcel وPowerPoint وOCR — كلها من محادثة واحدة.",
    toolsShowAll: "عرض جميع الـ {n} أداة",
    toolsShowFewer: "عرض أدوات أقل",
    tools: [
      { name: "دمج PDF",            desc: "دمج عدة ملفات PDF في ملف واحد" },
      { name: "تقسيم PDF",          desc: "استخراج أو فصل الصفحات" },
      { name: "ضغط PDF",            desc: "تقليل حجم الملف دون فقدان الجودة" },
      { name: "تدوير PDF",          desc: "تدوير الصفحات للاتجاه الصحيح" },
      { name: "استخراج الصفحات",     desc: "سحب صفحات محددة من أي PDF" },
      { name: "حذف الصفحات",         desc: "إزالة الصفحات غير المرغوب فيها" },
      { name: "PDF إلى Word",        desc: "تحويل PDF إلى ملف DOCX قابل للتحرير" },
      { name: "PDF إلى JPG",         desc: "تحويل كل صفحة PDF إلى صورة JPG" },
      { name: "PDF إلى PNG",         desc: "تحويل كل صفحة PDF إلى صورة PNG" },
      { name: "Word إلى PDF",        desc: "تحويل DOC/DOCX إلى PDF" },
      { name: "صور إلى PDF",         desc: "دمج عدة صور في ملف PDF واحد" },
      { name: "PowerPoint إلى PDF",  desc: "تحويل عرض PPTX إلى PDF" },
      { name: "PowerPoint إلى PNG",  desc: "تصدير كل شريحة كصورة PNG" },
      { name: "Excel إلى PDF",       desc: "تحويل جدول XLSX إلى PDF" },
      { name: "Excel إلى CSV",       desc: "تصدير كل ورقة إلى ملف CSV" },
      { name: "Word إلى نص",         desc: "استخراج النص العادي من DOC/DOCX" },
      { name: "حماية PDF",           desc: "إضافة حماية بكلمة مرور" },
      { name: "فك قفل PDF",          desc: "إزالة كلمة المرور من PDF" },
      { name: "إخفاء PDF",           desc: "تظليل النص الحساس بشكل دائم" },
      { name: "تعليق على PDF",       desc: "تمييز الكلمات أو إضافة تعليقات" },
      { name: "إزالة الخلفية",        desc: "إزالة الخلفية بالذكاء الاصطناعي" },
      { name: "تحويل الصور",          desc: "التحويل بين PNG وJPG وWebP وGIF" },
      { name: "تغيير حجم الصورة",     desc: "تكبير أو تصغير الصورة لأبعاد محددة" },
      { name: "قص الصورة",            desc: "اقتطاع الصورة إلى منطقة محددة" },
      { name: "OCR ذكي (PDF)",        desc: "جعل ملفات PDF الممسوحة قابلة للبحث" },
      { name: "OCR للصور",            desc: "استخراج النص من أي صورة" },
      { name: "علامة مائية PDF",      desc: "إضافة علامات مائية نصية مخصصة" },
      { name: "ترقيم الصفحات",        desc: "إضافة أرقام الصفحات تلقائياً" },
    ],
    categoriesBadge: "صندوق أدوات شامل",
    categoriesHeading: "ست فئات، محادثة واحدة.",
    categoriesSub: "من تنظيم PDF إلى OCR وتحرير الصور — Noversa AI يستبدل حزمة كاملة من التطبيقات.",
    categories: [
      { name: "تنظيم PDF",            desc: "دمج وتقسيم وتدوير وضغط واستخراج وحذف الصفحات." },
      { name: "تحويل PDF",            desc: "PDF ↔ Word وJPG وPNG. حوّل الصور إلى PDF بنقرة." },
      { name: "تحويل ملفات Office",   desc: "Word وExcel وPowerPoint إلى PDF وصيغ أخرى." },
      { name: "الحماية والتحرير",     desc: "حماية وفك قفل وإخفاء وإضافة تعليقات للمستندات." },
      { name: "أدوات الصور",          desc: "إزالة الخلفية وتحويل وتغيير حجم وقص الصور." },
      { name: "OCR وأدوات متقدمة",     desc: "استخراج النص من المسحوبات والصور، علامات مائية، ترقيم." },
    ],
    formatsHeading: "يعمل مع كل الصيغ التي تستخدمها",
    formatsSub: "PDF · DOCX · XLSX · PPTX · JPG · PNG · WebP · CSV · TXT والمزيد.",
    testimonialsHeading: "محبوب من المحترفين",
    testimonialsSub: "انضم لآلاف يوفرون ساعات كل أسبوع.",
    testimonials: [
      { name: "سارة ك.", role: "مدير العمليات", avatar: "س", rating: 5, text: "كنت أقضي ٣٠ دقيقة في ضغط ودمج التقارير. الآن أكتب فقط ما أريد وينتهي في ثوانٍ. غيّر طريقة عملي تماماً." },
      { name: "ماركوس ر.", role: "مساعد قانوني", avatar: "م", rating: 5, text: "حماية المستندات الحساسة كانت تتطلب برامج مكلفة. هذا يفعل كل شيء من نافذة محادثة. رائع جداً." },
      { name: "بريا ن.", role: "مصممة مستقلة", avatar: "ب", rating: 5, text: "الذكاء الاصطناعي يفهم ما أعنيه حتى عندما أصف الأمور بشكل مبهم. يعمل ببساطة. والمظهر الداكن رائع أيضاً." },
      { name: "دانيال و.", role: "محلل مالي", avatar: "د", rating: 5, text: "نعالج مئات ملفات PDF المالية أسبوعياً. هذه الأداة قللت وقت معالجة المستندات بنسبة ٨٠٪. لا غنى عنها." },
      { name: "لينا م.", role: "مدير الموارد البشرية", avatar: "ل", rating: 5, text: "حزم الاستقبال، العقود، وثائق السياسات — فقط أسأل الذكاء الاصطناعي وكل شيء ينجز. فريقي يحبه." },
      { name: "جيمس ت.", role: "مؤسس ناشئة", avatar: "ج", rating: 5, text: "استبدلت ثلاث أدوات PDF منفصلة بواجهة محادثة واحدة. أرخص، أسرع، وبصراحة أكثر متعة في الاستخدام." },
    ],
    pricingHeading: "تسعير بسيط وشفاف",
    pricingSub: "بلا مفاجآت. يمكنك الإلغاء في أي وقت.",
    monthly: "شهري",
    yearly: "سنوي",
    perMonth: "/شهر",
    billedAnnually: "تُفوتر سنوياً · وفّر ٢٢٪",
    trialNote: "جميع الخطط تتضمن تجربة مجانية لمدة ٧ أيام. لا تحتاج بطاقة ائتمان للبدء.",
    getPlan: "احصل على {plan}",
    mostPopular: "الأكثر شعبية",
    plans: [
      { name: "PDF Chat", badge: null, desc: "للأفراد الذين يعالجون المستندات.", features: ["١٠٠ مستند / شهر", "حجم ملف أقصى ١٠ ميجابايت", "جميع أدوات PDF والصور (٢٥+)", "واجهة محادثة ذكية", "دعم بالبريد الإلكتروني"] },
      { name: "LaTeX Pro", badge: null, desc: "للباحثين والكتّاب الأكاديميين.", features: ["تجميع غير محدود", "معاينة LaTeX فورية", "مساعدة ذكاء اصطناعي للمعادلات", "مكتبة قوالب", "تصدير PDF فوري"] },
      { name: "CalmFlow", badge: null, desc: "للقراءة المركّزة والدراسة العميقة.", features: ["وضع القراءة البيونية", "قراءة بصوت عالٍ بالذكاء الاصطناعي", "أدوات تركيز ADHD وموقّت", "خطوط وثيمات وتباعد مخصص", "دعم العربية ومتعدد اللغات"] },
      { name: "Ultimate", badge: "أفضل قيمة", desc: "المنتجات الثلاثة بسعر واحد لا يُقاوَم.", features: ["كل شيء في جميع الخطط", "مستندات غير محدودة", "معالجة ذات أولوية", "ذكاء اصطناعي متقدم (GPT-5)", "وصول API", "دعم ذو أولوية", "وصول مبكر للأدوات الجديدة"] },
    ],
    bestValue: "أفضل قيمة",
    productsHeading: "ثلاث أدوات. منصة واحدة.",
    productsSub: "محادثة PDF بالذكاء الاصطناعي، محرر LaTeX احترافي، وأدوات تركيز مدعومة علمياً — كلها تحت سقف واحد.",
    productsSection: [
      { badge: "أدوات المستندات الذكية", name: "Noversa AI Chat", tagline: "جميع مهام مستنداتك، في محادثة واحدة.", desc: "عالج PDF والصور وWord وExcel وPowerPoint بلغة طبيعية. بلا قوائم، بلا تعقيد — فقط اسأل.", features: ["أكثر من ٢٥ أداة PDF وصور", "واجهة اللغة الطبيعية", "OCR وتحويل وضغط ودمج", "دعم متعدد اللغات", "أمان على مستوى البنوك"], cta: "افتح المحادثة", href: "/chat" },
      { badge: "محرر LaTeX", name: "Noversa LaTeX", tagline: "اكتب LaTeX كالمحترفين. بلا إعداد.", desc: "محرر LaTeX قوي مدعوم بالذكاء الاصطناعي مع معاينة فورية وإكمال تلقائي ذكي وتجميع PDF مباشرة في المتصفح.", features: ["معاينة LaTeX الفورية", "مساعدة ذكاء اصطناعي للمعادلات", "مكتبة قوالب غنية", "تصدير PDF فوري", "يدعم جميع الحزم الرئيسية"], cta: "افتح المحرر", href: "/latex/" },
      { badge: "التركيز والقراءة", name: "Noversa CalmFlow", tagline: "اقرأ أفضل. ركّز أعمق. اعمل بهدوء.", desc: "أدوات قراءة مدعومة علمياً مع القراءة البيونية، قراءة بصوت عالٍ بتقنية Azure TTS، وواجهة مناسبة لـ ADHD.", features: ["وضع القراءة البيونية", "قراءة بصوت عالٍ بالذكاء الاصطناعي", "أدوات تركيز ADHD وموقّت بومودورو", "خطوط وثيمات وتباعد مخصص", "TTS بالعربية ومتعدد اللغات"], cta: "جرّب CalmFlow", href: "/clarity/" },
    ],
    ctaHeading1: "مستنداتك،",
    ctaHeading2: "يعالجها الذكاء الاصطناعي.",
    ctaSub: "انضم لآلاف المحترفين الذين يوفرون ساعات كل أسبوع.",
    startFree: "ابدأ مجاناً",
    goToChat: "اذهب للمحادثة",
    seeHowItWorks: "شاهد كيف يعمل",
    footerDesc: "معالجة PDF بالذكاء الاصطناعي من خلال اللغة الطبيعية. أذكى طريقة للتعامل مع المستندات.",
    footerProduct: "المنتج",
    footerCompany: "الشركة",
    footerLegal: "القانوني",
    footerLinks: { features: "الميزات", tools: "الأدوات", howItWorks: "كيف يعمل", pricing: "الأسعار", about: "حول", blog: "مدونة", careers: "وظائف", contact: "تواصل", privacy: "سياسة الخصوصية", terms: "شروط الخدمة", cookies: "سياسة الكوكيز", gdpr: "اللائحة العامة لحماية البيانات" },
    copyright: "جميع الحقوق محفوظة.",
    builtWith: "مبني بالذكاء الاصطناعي. مدعوم بالبشر.",
    cookieText: "نستخدم ملفات تعريف الارتباط لتحسين تجربتك وتحليل استخدام الموقع. بالاستمرار فإنك تقبل",
    cookiePolicy: "سياسة الكوكيز",
    manage: "إدارة",
    acceptAll: "قبول الكل",
    authModalTitle: "إنشاء حساب مجاني",
    authModalSub: "سجل لاستخدام محادثة الذكاء الاصطناعي — إنها مجانية تماماً.",
    createAccount: "إنشاء حساب مجاني",
    haveAccount: "لدي حساب بالفعل",
    cancel: "إلغاء",
    tryItFree: "جرّبه مجاناً",
    poweredByAI: "مدعوم بالذكاء الاصطناعي",
    seeInAction: "شاهده أثناء العمل",
    download: "تحميل",
  },

  fr: {
    nav: { features: "Fonctionnalités", howItWorks: "Comment ça marche", tools: "Outils", pricing: "Tarifs" },
    login: "Se connecter", getStarted: "Commencer", openChat: "Ouvrir le Chat", getStartedFree: "Commencer gratuitement",
    language: "Langue",
    heroBadge: "Documents et images rencontrent l'IA",
    heroTitle: "Demandez à l'IA de",
    rotatingWords: ["compresser des PDFs", "convertir en Word", "extraire du texte par OCR", "supprimer les arrière-plans", "fusionner des documents", "convertir Excel en PDF", "éditer des images"],
    heroSubtitle: "Fini de jongler entre 10 applications. Compressez, convertissez, OCR, éditez PDF, images, Word, Excel et PowerPoint — depuis un seul chat.",
    heroPlaceholder: "ex. Convertir mon PDF en Word, Supprimer l'arrière-plan…",
    tryIt: "Essayer",
    heroHint: "Entrée pour soumettre · Sans carte de crédit",
    tryFree: "Essayer gratuitement",
    trustedBy: "Approuvé par les équipes utilisant",
    stats: { documents: "Documents traités", tools: "Outils IA", uptime: "Disponibilité", avgProcessing: "Traitement moyen" },
    demoSection: { badge: "Voyez-le en action", heading: "Regardez l'IA tout gérer", sub: "Sans configuration. Sans menus. Tapez juste ce dont vous avez besoin." },
    demoMessages: {
      user1: "Bonjour, j'ai 3 factures à compresser puis fusionner en un seul PDF.",
      ai1: "Bien sûr ! Veuillez télécharger vos 3 fichiers PDF et je m'occupe de la compression et de la fusion.",
      user2: "Les voici",
      user2files: ["invoice-jan.pdf", "invoice-feb.pdf", "invoice-mar.pdf"],
      ai2: "Traitement en cours — compression des 3 fichiers et fusion en un seul...",
      aiFinal: "Terminé ! Les 3 factures ont été compressées de 72 % et fusionnées en un seul PDF.",
      aiDownload: "factures_fusionnées.pdf",
    },
    heroChat: { user: "Salut, compresse ces 3 factures et fusionne-les en un seul PDF.", ai: "Terminé ! Compressé et fusionné les 3 fichiers. Taille totale réduite de", aiDownloadLabel: "Télécharger" },
    featuresHeading: "Une interface. Des capacités infinies.",
    featuresSub: "Téléchargez votre document et dites à l'IA ce dont vous avez besoin. Sans menus compliqués. Sans courbe d'apprentissage.",
    features: [
      { title: "Traitement ultra-rapide", desc: "Traitez de gros documents en quelques secondes grâce à des workers optimisés. Sans attente, sans files.", bullets: ["Traitement en moins de 2 secondes", "Gère des fichiers jusqu'à 100 Mo", "Exécution parallèle des tâches"] },
      { title: "Interface en langage naturel", desc: "Décrivez simplement ce dont vous avez besoin. Sans courbe d'apprentissage, sans menus, sans boutons.", bullets: ["Comprend les requêtes vagues", "Conversations contextuelles", "Enchaînement de tâches multi-étapes"] },
      { title: "Sécurité de niveau bancaire", desc: "Les fichiers sont chiffrés et supprimés automatiquement après traitement. Vos données restent les vôtres.", bullets: ["Chiffrement AES-256", "Suppression automatique après 24h", "Pas de partage avec des tiers"] },
    ],
    extraBadge: "Propulsé par l'IA",
    extraHeading: "Tout ce dont vous avez besoin, rien de plus.",
    extraSub: "De la compression intelligente aux annotations multilingues — tout via une seule interface conversationnelle.",
    extraFeatures: [
      { title: "Compression intelligente", desc: "L'IA analyse chaque fichier et propose des estimations précises. Choisissez une compression Légère, Équilibrée ou Maximale par fichier." },
      { title: "Fusion intelligente", desc: "Fusionnez des PDFs complets ou des plages de pages spécifiques dans n'importe quel ordre. Combinez la page 3 du fichier A avec la dernière page du fichier B — décrivez-le simplement." },
      { title: "Annotation Word et PDF", desc: "Surlignez n'importe quel mot ou phrase dans un PDF ou DOCX entier, dans n'importe quelle couleur. Ajoutez des commentaires sur chaque occurrence — tout via le chat." },
      { title: "IA multilingue", desc: "Écrivez à l'IA en arabe, anglais, français, espagnol — ou n'importe quelle langue. Elle détecte votre langue et répond toujours en kind." },
      { title: "Traitement sécurisé", desc: "Les fichiers sont chiffrés en transit, traités dans des environnements isolés et supprimés automatiquement après 24 heures. Vos données restent les vôtres." },
      { title: "Téléchargement instantané", desc: "Chaque fichier traité est disponible pour un téléchargement immédiat directement dans le chat. Sans attente, sans liens par email, sans étapes supplémentaires." },
    ],
    compressHeading: "Voyez la différence instantanément",
    compressSub: "Dites simplement \"compressez ce PDF\" et Noversa AI s'occupe du reste.",
    before: "Avant",
    after: "Après",
    originalSize: "Taille du fichier original",
    aiCompressed: "Compressé par IA · qualité préservée",
    comparisonHeading: "Ancienne méthode vs. Noversa AI",
    comparisonSub: "Découvrez pourquoi des milliers changent.",
    traditionalTools: "Outils traditionnels",
    comparisonRows: [
      { label: "Vitesse de traitement", old: "Minutes par fichier", neu: "Moins de 2 secondes" },
      { label: "Courbe d'apprentissage", old: "Des heures de tutoriels", neu: "Décrivez-le simplement" },
      { label: "Coût", old: "30–100 $/mois", neu: "À partir de 7 $/mois" },
      { label: "Tâches multi-étapes", old: "Jongler avec 3+ applications", neu: "Une seule conversation" },
      { label: "Langage naturel", old: "Non — menus uniquement", neu: "Oui — n'importe quelle langue" },
      { label: "Sécurité des fichiers", old: "Stockés sur leurs serveurs", neu: "Supprimés après traitement" },
      { label: "Annotation & commentaires", old: "Requiert Acrobat Pro", neu: "Demandez simplement à l'IA" },
    ],
    howHeading: "Comment ça marche",
    howSub: "De la question au document finalisé en quatre étapes simples.",
    steps: [
      { title: "Demandez", desc: "Tapez votre demande en français — aucune connaissance technique requise." },
      { title: "Téléchargez", desc: "L'IA vous invite à joindre votre PDF par simple glisser-déposer." },
      { title: "Traitement", desc: "Notre moteur applique la bonne opération instantanément, sans configuration." },
      { title: "Téléchargez", desc: "Votre fichier traité est prêt — téléchargez-le directement depuis le chat." },
    ],
    usecasesHeading: "Conçu pour chaque professionnel",
    usecasesSub: "Que vous soyez dans le droit, le design, la finance ou les RH — Noversa AI s'adapte à votre flux de travail.",
    useCases: [
      { title: "Équipes juridiques", desc: "Rédigez des informations sensibles, fusionnez des dossiers, protégez les documents confidentiels et divisez les longs contrats — depuis une seule fenêtre de chat." },
      { title: "Designers créatifs", desc: "Compressez de grands portfolios PDF, extrayez des pages individuelles, ajoutez des filigranes aux épreuves et fusionnez les livrables clients sans quitter votre flux." },
      { title: "Équipes financières", desc: "Traitez des centaines de factures en lot, numérotez les rapports, protégez les fiches de paie et fusionnez les déclarations trimestrielles." },
      { title: "Responsables RH", desc: "Préparez les dossiers d'intégration, divisez les documents de politique, protégez les dossiers des employés et faites pivoter les formulaires scannés — en secondes, pas en heures." },
    ],
    toolsHeading: "Tous les outils documentaires dont vous aurez besoin",
    toolsSub: "Plus de 25 outils IA — PDF, images, Word, Excel, PowerPoint et OCR — depuis un seul chat.",
    toolsShowAll: "Voir tous les {n} outils",
    toolsShowFewer: "Voir moins d'outils",
    tools: [
      { name: "Fusionner PDF",        desc: "Combiner plusieurs PDFs en un seul" },
      { name: "Diviser PDF",          desc: "Extraire ou séparer des pages" },
      { name: "Compresser PDF",       desc: "Réduire la taille sans perte de qualité" },
      { name: "Pivoter PDF",          desc: "Faire pivoter les pages dans le bon sens" },
      { name: "Extraire des pages",   desc: "Récupérer des pages spécifiques d'un PDF" },
      { name: "Supprimer des pages",  desc: "Supprimer les pages indésirables" },
      { name: "PDF en Word",          desc: "Convertir un PDF en DOCX modifiable" },
      { name: "PDF en JPG",           desc: "Convertir chaque page en image JPG" },
      { name: "PDF en PNG",           desc: "Convertir chaque page en image PNG" },
      { name: "Word en PDF",          desc: "Convertir DOC/DOCX en PDF" },
      { name: "Images en PDF",        desc: "Fusionner plusieurs images en un PDF" },
      { name: "PowerPoint en PDF",    desc: "Convertir une présentation PPTX en PDF" },
      { name: "PowerPoint en PNG",    desc: "Exporter chaque diapositive en PNG" },
      { name: "Excel en PDF",         desc: "Convertir une feuille XLSX en PDF" },
      { name: "Excel en CSV",         desc: "Exporter chaque feuille en CSV" },
      { name: "Word en Texte",        desc: "Extraire le texte brut d'un DOC/DOCX" },
      { name: "Protéger PDF",         desc: "Ajouter une protection par mot de passe" },
      { name: "Déverrouiller PDF",    desc: "Supprimer le mot de passe d'un PDF" },
      { name: "Caviarder PDF",        desc: "Masquer définitivement le texte sensible" },
      { name: "Annoter PDF",          desc: "Surligner ou ajouter des annotations" },
      { name: "Supprimer l'arrière-plan", desc: "Suppression d'arrière-plan par IA" },
      { name: "Convertir une image",  desc: "Conversion entre PNG, JPG, WebP, GIF" },
      { name: "Redimensionner",       desc: "Mettre l'image aux dimensions souhaitées" },
      { name: "Recadrer l'image",     desc: "Rogner l'image sur une zone précise" },
      { name: "OCR IA (PDF)",         desc: "Rendre les PDF scannés cherchables" },
      { name: "OCR Image",            desc: "Extraire le texte de n'importe quelle image" },
      { name: "Filigrane PDF",        desc: "Ajouter des filigranes textuels personnalisés" },
      { name: "Numéroter les pages",  desc: "Numéroter les pages automatiquement" },
    ],
    categoriesBadge: "Boîte à outils tout-en-un",
    categoriesHeading: "Six catégories, un seul chat.",
    categoriesSub: "De l'organisation de PDF à l'OCR et l'édition d'images — Noversa AI remplace toute une pile d'applications.",
    categories: [
      { name: "Organiser PDF",         desc: "Fusionner, diviser, pivoter, compresser, extraire ou supprimer." },
      { name: "Convertir PDF",         desc: "PDF ↔ Word, JPG, PNG. Images en PDF en un clic." },
      { name: "Conversion Office",     desc: "Word, Excel, PowerPoint en PDF ou autres formats." },
      { name: "Sécurité et édition",   desc: "Protéger, déverrouiller, masquer et annoter." },
      { name: "Outils d'image",        desc: "Supprimer l'arrière-plan, convertir, redimensionner, recadrer." },
      { name: "OCR et avancé",         desc: "Extraire le texte des scans et images, filigrane, numérotation." },
    ],
    formatsHeading: "Compatible avec tous les formats que vous utilisez",
    formatsSub: "PDF · DOCX · XLSX · PPTX · JPG · PNG · WebP · CSV · TXT et plus.",
    testimonialsHeading: "Plébiscité par les professionnels",
    testimonialsSub: "Rejoignez des milliers qui économisent des heures chaque semaine.",
    testimonials: [
      { name: "Sarah K.", role: "Responsable des opérations", avatar: "S", rating: 5, text: "Je passais 30 minutes à compresser et fusionner des rapports. Maintenant je tape juste ce que je veux et c'est fait en secondes. Révolutionnaire." },
      { name: "Marcus R.", role: "Assistant juridique", avatar: "M", rating: 5, text: "Protéger et masquer des documents sensibles nécessitait des logiciels coûteux. Ici, tout se fait via une fenêtre de chat. Brillant." },
      { name: "Priya N.", role: "Designer freelance", avatar: "P", rating: 5, text: "L'IA comprend ce que je veux même quand je décris les choses vaguement. Ça fonctionne tout simplement. Le thème sombre est magnifique aussi." },
      { name: "Daniel W.", role: "Analyste financier", avatar: "D", rating: 5, text: "Nous traitons des centaines de PDFs financiers par semaine. Cet outil a réduit notre temps de traitement de 80 %. Absolument indispensable." },
      { name: "Lena M.", role: "Responsable RH", avatar: "L", rating: 5, text: "Dossiers d'intégration, contrats, docs de politique — je demande à l'IA et tout est géré. Mon équipe adore." },
      { name: "James T.", role: "Fondateur startup", avatar: "J", rating: 5, text: "J'ai remplacé trois outils PDF séparés par cette interface de chat. Moins cher, plus rapide, et franchement bien plus agréable à utiliser." },
    ],
    pricingHeading: "Tarification simple et transparente",
    pricingSub: "Pas de surprises. Annulez à tout moment.",
    monthly: "Mensuel",
    yearly: "Annuel",
    perMonth: "/mois",
    billedAnnually: "facturé annuellement · économisez 22%",
    trialNote: "Tous les plans comprennent un essai gratuit de 7 jours. Sans carte de crédit pour commencer.",
    getPlan: "Obtenir {plan}",
    mostPopular: "Le Plus Populaire",
    plans: [
      { name: "PDF Chat", badge: null, desc: "Pour les particuliers qui traitent des documents.", features: ["100 documents / mois", "Taille max 10 Mo", "Tous les 25+ outils PDF & image", "Interface de chat IA", "Support par email"] },
      { name: "LaTeX Pro", badge: null, desc: "Pour les chercheurs et rédacteurs académiques.", features: ["Compilations illimitées", "Aperçu LaTeX en temps réel", "Aide IA aux équations", "Bibliothèque de modèles", "Export PDF instantané"] },
      { name: "CalmFlow", badge: null, desc: "Pour la lecture concentrée et l'étude profonde.", features: ["Mode lecture bionique", "Lecture IA à voix haute (TTS)", "Outils focus ADHD & minuterie", "Polices, thèmes & espacement", "Support arabe & multilingue"] },
      { name: "Ultimate", badge: "Meilleure Valeur", desc: "Les trois produits, un seul prix imbattable.", features: ["Tout des autres plans", "Documents illimités", "Traitement prioritaire", "IA avancée (GPT-5)", "Accès API", "Support prioritaire", "Accès anticipé aux nouveaux outils"] },
    ],
    bestValue: "Meilleure Valeur",
    productsHeading: "Trois outils. Une plateforme.",
    productsSub: "Chat PDF IA, éditeur LaTeX professionnel et outils de concentration scientifiques — tout sous un même toit.",
    productsSection: [
      { badge: "Outils Documentaires IA", name: "Noversa AI Chat", tagline: "Toutes vos tâches documentaires, en une conversation.", desc: "Traitez PDFs, images, Word, Excel et PowerPoint en langage naturel. Sans menus, sans courbe d'apprentissage — demandez simplement.", features: ["25+ outils PDF & image", "Interface en langage naturel", "OCR, convertir, compresser, fusionner", "Support multilingue", "Sécurité de niveau bancaire"], cta: "Ouvrir le Chat", href: "/chat" },
      { badge: "Éditeur LaTeX", name: "Noversa LaTeX", tagline: "Rédigez en LaTeX comme un pro. Sans configuration.", desc: "Un puissant éditeur LaTeX assisté par IA avec aperçu en direct, auto-complétion intelligente et compilation PDF instantanée dans le navigateur.", features: ["Aperçu LaTeX en temps réel", "Aide IA aux équations & formules", "Riche bibliothèque de modèles", "Export PDF instantané", "Supporte tous les packages majeurs"], cta: "Ouvrir l'Éditeur", href: "/latex/" },
      { badge: "Focus & Lecture", name: "Noversa CalmFlow", tagline: "Lisez mieux. Concentrez-vous plus. Travaillez sereinement.", desc: "Outils de lecture scientifiques avec lecture bionique, TTS Azure alimenté par IA, et une interface adaptée aux personnes TDAH.", features: ["Mode lecture bionique", "Lecture IA à voix haute (TTS)", "Focus ADHD & minuterie Pomodoro", "Polices, thèmes & espacement", "TTS arabe & multilingue"], cta: "Essayer CalmFlow", href: "/clarity/" },
    ],
    ctaHeading1: "Vos documents,",
    ctaHeading2: "gérés par l'IA.",
    ctaSub: "Rejoignez des milliers de professionnels qui économisent des heures chaque semaine.",
    startFree: "Commencer gratuitement",
    goToChat: "Aller au Chat",
    seeHowItWorks: "Voir comment ça marche",
    footerDesc: "Traitement PDF par IA via le langage naturel. La façon la plus intelligente de travailler avec des documents.",
    footerProduct: "Produit",
    footerCompany: "Entreprise",
    footerLegal: "Légal",
    footerLinks: { features: "Fonctionnalités", tools: "Outils", howItWorks: "Comment ça marche", pricing: "Tarifs", about: "À propos", blog: "Blog", careers: "Carrières", contact: "Contact", privacy: "Politique de confidentialité", terms: "Conditions d'utilisation", cookies: "Politique des cookies", gdpr: "RGPD" },
    copyright: "Tous droits réservés.",
    builtWith: "Construit avec l'IA. Alimenté par des humains.",
    cookieText: "Nous utilisons des cookies pour améliorer votre expérience et analyser l'utilisation du site. En continuant, vous acceptez notre",
    cookiePolicy: "Politique des cookies",
    manage: "Gérer",
    acceptAll: "Tout accepter",
    authModalTitle: "Créer un compte gratuit",
    authModalSub: "Inscrivez-vous pour utiliser le chat IA — c'est entièrement gratuit.",
    createAccount: "Créer un compte gratuit",
    haveAccount: "J'ai déjà un compte",
    cancel: "Annuler",
    tryItFree: "Essayer gratuitement",
    poweredByAI: "Propulsé par l'IA",
    seeInAction: "Voyez-le en action",
    download: "Télécharger",
  },

  es: {
    nav: { features: "Características", howItWorks: "Cómo funciona", tools: "Herramientas", pricing: "Precios" },
    login: "Iniciar sesión", getStarted: "Empezar", openChat: "Abrir Chat", getStartedFree: "Empezar gratis",
    language: "Idioma",
    heroBadge: "Documentos e imágenes se encuentran con la IA",
    heroTitle: "Pídele a la IA que",
    rotatingWords: ["comprima PDFs", "convierta a Word", "extraiga texto con OCR", "elimine fondos", "fusione documentos", "convierta Excel a PDF", "edite imágenes"],
    heroSubtitle: "Deja de saltar entre 10 apps. Comprime, convierte, OCR, edita PDFs, imágenes, Word, Excel y PowerPoint — todo desde un chat.",
    heroPlaceholder: "ej. Convertir PDF a Word, Quitar fondo…",
    tryIt: "Probar",
    heroHint: "Enter para enviar · Sin tarjeta de crédito",
    tryFree: "Pruébalo gratis",
    trustedBy: "Confiado por equipos que usan",
    stats: { documents: "Documentos procesados", tools: "Herramientas IA", uptime: "Disponibilidad", avgProcessing: "Procesamiento promedio" },
    demoSection: { badge: "Véalo en acción", heading: "Vea cómo la IA lo maneja todo", sub: "Sin configuración. Sin menús. Solo escribe lo que necesitas." },
    demoMessages: {
      user1: "Hola, tengo 3 facturas que necesito comprimir y luego fusionar en un solo PDF.",
      ai1: "¡Claro! Por favor sube tus 3 archivos PDF y me encargo de la compresión y la fusión.",
      user2: "Aquí están",
      user2files: ["invoice-jan.pdf", "invoice-feb.pdf", "invoice-mar.pdf"],
      ai2: "Procesando ahora — comprimiendo los 3 archivos y fusionándolos en uno...",
      aiFinal: "¡Listo! Las 3 facturas comprimidas un 72 % y fusionadas en un PDF limpio.",
      aiDownload: "facturas_fusionadas.pdf",
    },
    heroChat: { user: "Oye, comprime estas 3 facturas y fusiónelas en un solo PDF.", ai: "¡Listo! Comprimí y fusioné los 3 archivos. Tamaño total reducido en", aiDownloadLabel: "Descargar" },
    featuresHeading: "Una interfaz. Capacidades infinitas.",
    featuresSub: "Sube tu documento y dile a la IA lo que necesitas. Sin menús torpes. Sin curva de aprendizaje.",
    features: [
      { title: "Procesamiento ultrarrápido", desc: "Procesa documentos enormes en segundos con workers optimizados. Sin esperas, sin colas.", bullets: ["Procesamiento en menos de 2 segundos", "Maneja archivos de hasta 100 MB", "Ejecución paralela de tareas"] },
      { title: "Interfaz de lenguaje natural", desc: "Solo describe lo que necesitas. Sin curva de aprendizaje, sin menús, sin botones.", bullets: ["Entiende solicitudes vagas", "Conversaciones con contexto", "Encadenamiento de tareas"] },
      { title: "Seguridad de nivel bancario", desc: "Los archivos se cifran y eliminan automáticamente tras el procesamiento. Tus datos son tuyos.", bullets: ["Cifrado AES-256", "Eliminación automática en 24h", "Sin compartir con terceros"] },
    ],
    extraBadge: "Impulsado por IA",
    extraHeading: "Todo lo que necesitas, nada más.",
    extraSub: "Desde compresión inteligente hasta anotaciones multilingüe — todo a través de una única interfaz conversacional.",
    extraFeatures: [
      { title: "Compresión inteligente", desc: "La IA analiza cada archivo y ofrece estimaciones precisas de tamaño. Elige compresión Ligera, Equilibrada o Máxima por archivo." },
      { title: "Fusión inteligente", desc: "Fusiona PDFs completos o rangos de páginas específicos en cualquier orden. Combina la página 3 del archivo A con la última del archivo B — solo descríbelo." },
      { title: "Anotación Word y PDF", desc: "Resalta cualquier palabra o frase en un PDF o DOCX completo en cualquier color. Añade comentarios en cada aparición — todo a través del chat." },
      { title: "IA multilingüe", desc: "Escríbele a la IA en árabe, inglés, francés, español — o cualquier idioma. Detecta tu idioma y siempre responde en él." },
      { title: "Procesamiento seguro", desc: "Los archivos se cifran en tránsito, se procesan en sandboxes aislados y se eliminan automáticamente tras 24 horas. Tus datos son tuyos." },
      { title: "Descarga instantánea", desc: "Cada archivo procesado está disponible para descarga inmediata directamente en el chat. Sin esperas, sin enlaces por email, sin pasos extra." },
    ],
    compressHeading: "Ve la diferencia al instante",
    compressSub: "Solo di \"comprime este PDF\" y Noversa AI se encarga del resto.",
    before: "Antes",
    after: "Después",
    originalSize: "Tamaño del archivo original",
    aiCompressed: "Comprimido por IA · calidad preservada",
    comparisonHeading: "Método antiguo vs. Noversa AI",
    comparisonSub: "Descubre por qué miles están cambiando.",
    traditionalTools: "Herramientas tradicionales",
    comparisonRows: [
      { label: "Velocidad de proceso", old: "Minutos por archivo", neu: "Menos de 2 segundos" },
      { label: "Curva de aprendizaje", old: "Horas de tutoriales", neu: "Solo descríbelo" },
      { label: "Costo", old: "$30–$100/mes", neu: "Desde $7/mes" },
      { label: "Tareas de varios pasos", old: "Manejar 3+ apps separadas", neu: "Una conversación" },
      { label: "Lenguaje natural", old: "No — solo menús", neu: "Sí — cualquier idioma" },
      { label: "Seguridad de archivos", old: "Almacenados en sus servidores", neu: "Eliminados tras el procesamiento" },
      { label: "Anotaciones y comentarios", old: "Requiere Acrobat Pro", neu: "Solo pídele a la IA" },
    ],
    howHeading: "Cómo funciona",
    howSub: "De la pregunta al documento terminado en cuatro pasos simples.",
    steps: [
      { title: "Pregunta", desc: "Escribe tu solicitud en lenguaje natural — sin conocimientos técnicos." },
      { title: "Sube", desc: "La IA te pide que adjuntes tu PDF con un simple arrastrar y soltar." },
      { title: "Procesa", desc: "Nuestro motor aplica la operación correcta al instante sin configuración." },
      { title: "Descarga", desc: "Tu archivo procesado está listo — descárgalo directamente desde el chat." },
    ],
    usecasesHeading: "Creado para cada profesional",
    usecasesSub: "Ya sea en derecho, diseño, finanzas o RRHH — Noversa AI se adapta a tu flujo de trabajo.",
    useCases: [
      { title: "Equipos legales", desc: "Redacta información sensible, fusiona archivos de casos, protege documentos confidenciales y divide contratos largos — todo desde una ventana de chat." },
      { title: "Diseñadores creativos", desc: "Comprime portafolios PDF grandes, extrae páginas individuales, añade marcas de agua a pruebas y fusiona entregables de clientes sin interrumpir tu flujo." },
      { title: "Equipos de finanzas", desc: "Procesa cientos de facturas en lote, numera informes, protege documentos de nómina y fusiona presentaciones trimestrales." },
      { title: "Gestores de RRHH", desc: "Prepara paquetes de incorporación, divide documentos de políticas, protege registros de empleados y rota formularios escaneados — en segundos, no horas." },
    ],
    toolsHeading: "Todas las herramientas documentales que necesitarás",
    toolsSub: "Más de 25 herramientas IA — PDFs, imágenes, Word, Excel, PowerPoint y OCR — desde un solo chat.",
    toolsShowAll: "Mostrar las {n} herramientas",
    toolsShowFewer: "Mostrar menos herramientas",
    tools: [
      { name: "Fusionar PDF",         desc: "Combinar varios PDFs en uno" },
      { name: "Dividir PDF",          desc: "Extraer o separar páginas" },
      { name: "Comprimir PDF",        desc: "Reducir el tamaño sin pérdida de calidad" },
      { name: "Rotar PDF",            desc: "Rotar páginas a la orientación correcta" },
      { name: "Extraer páginas",      desc: "Extraer páginas específicas de un PDF" },
      { name: "Eliminar páginas",     desc: "Eliminar páginas no deseadas" },
      { name: "PDF a Word",           desc: "Convertir PDF en un DOCX editable" },
      { name: "PDF a JPG",            desc: "Convertir cada página en una imagen JPG" },
      { name: "PDF a PNG",            desc: "Convertir cada página en una imagen PNG" },
      { name: "Word a PDF",           desc: "Convertir DOC/DOCX a PDF" },
      { name: "Imágenes a PDF",       desc: "Combinar varias imágenes en un solo PDF" },
      { name: "PowerPoint a PDF",     desc: "Convertir una presentación PPTX a PDF" },
      { name: "PowerPoint a PNG",     desc: "Exportar cada diapositiva como PNG" },
      { name: "Excel a PDF",          desc: "Convertir una hoja XLSX a PDF" },
      { name: "Excel a CSV",          desc: "Exportar cada hoja a un archivo CSV" },
      { name: "Word a texto",         desc: "Extraer texto plano de un DOC/DOCX" },
      { name: "Proteger PDF",         desc: "Añadir protección con contraseña" },
      { name: "Desbloquear PDF",      desc: "Eliminar la contraseña de un PDF" },
      { name: "Censurar PDF",         desc: "Ocultar texto sensible de forma permanente" },
      { name: "Anotar PDF",           desc: "Resaltar palabras o añadir anotaciones" },
      { name: "Quitar fondo",         desc: "Eliminación de fondo con IA" },
      { name: "Convertir imagen",     desc: "Conversión entre PNG, JPG, WebP, GIF" },
      { name: "Redimensionar",        desc: "Escalar imagen a dimensiones específicas" },
      { name: "Recortar imagen",      desc: "Recortar la imagen a un área concreta" },
      { name: "OCR con IA (PDF)",     desc: "Hacer que los PDFs escaneados sean buscables" },
      { name: "OCR de imagen",        desc: "Extraer texto de cualquier imagen o foto" },
      { name: "Marca de agua PDF",    desc: "Añadir marcas de agua de texto personalizadas" },
      { name: "Numerar páginas",      desc: "Numerar las páginas automáticamente" },
    ],
    categoriesBadge: "Caja de herramientas todo en uno",
    categoriesHeading: "Seis categorías, un chat.",
    categoriesSub: "Desde organizar PDFs hasta OCR y edición de imágenes — Noversa AI reemplaza toda una pila de aplicaciones.",
    categories: [
      { name: "Organizar PDF",         desc: "Fusionar, dividir, rotar, comprimir, extraer o eliminar páginas." },
      { name: "Convertir PDF",         desc: "PDF ↔ Word, JPG, PNG. Imágenes a PDF en un clic." },
      { name: "Conversión Office",     desc: "Word, Excel, PowerPoint a PDF u otros formatos." },
      { name: "Seguridad y edición",   desc: "Proteger, desbloquear, ocultar y anotar documentos." },
      { name: "Herramientas de imagen",desc: "Quitar fondo, convertir, redimensionar y recortar." },
      { name: "OCR y avanzado",        desc: "Extraer texto de escaneos e imágenes, marca de agua, numeración." },
    ],
    formatsHeading: "Funciona con todos los formatos que usas",
    formatsSub: "PDF · DOCX · XLSX · PPTX · JPG · PNG · WebP · CSV · TXT y más.",
    testimonialsHeading: "Amado por los profesionales",
    testimonialsSub: "Únete a miles que ahorran horas cada semana.",
    testimonials: [
      { name: "Sarah K.", role: "Gerente de operaciones", avatar: "S", rating: 5, text: "Antes tardaba 30 minutos comprimiendo y fusionando informes. Ahora solo escribo lo que quiero y está listo en segundos. Un cambio radical." },
      { name: "Marcus R.", role: "Asistente legal", avatar: "M", rating: 5, text: "Proteger y redactar documentos sensibles requería software costoso. Esto lo hace todo desde una ventana de chat. Brillante." },
      { name: "Priya N.", role: "Diseñadora freelance", avatar: "P", rating: 5, text: "La IA entiende lo que quiero incluso cuando lo describo vagamente. Simplemente funciona. El tema oscuro también es precioso." },
      { name: "Daniel W.", role: "Analista financiero", avatar: "D", rating: 5, text: "Procesamos cientos de PDFs financieros por semana. Esta herramienta redujo nuestro tiempo de procesamiento un 80%. Absolutamente indispensable." },
      { name: "Lena M.", role: "Gerente de RRHH", avatar: "L", rating: 5, text: "Paquetes de incorporación, contratos, documentos de política — solo le pregunto a la IA y todo está listo. Mi equipo la adora." },
      { name: "James T.", role: "Fundador startup", avatar: "J", rating: 5, text: "Reemplacé tres herramientas PDF separadas con esta interfaz de chat. Más barato, más rápido y francamente mucho más divertido de usar." },
    ],
    pricingHeading: "Precios simples y transparentes",
    pricingSub: "Sin sorpresas. Cancela cuando quieras.",
    monthly: "Mensual",
    yearly: "Anual",
    perMonth: "/mes",
    billedAnnually: "facturado anualmente · ahorra 22%",
    trialNote: "Todos los planes incluyen una prueba gratuita de 7 días. Sin tarjeta de crédito para empezar.",
    getPlan: "Obtener {plan}",
    mostPopular: "Más Popular",
    plans: [
      { name: "PDF Chat", badge: null, desc: "Para individuos que procesan documentos.", features: ["100 documentos / mes", "Tamaño máximo 10 MB", "Todas las 25+ herramientas PDF & imagen", "Interfaz de chat IA", "Soporte por email"] },
      { name: "LaTeX Pro", badge: null, desc: "Para investigadores y escritores académicos.", features: ["Compilaciones ilimitadas", "Vista previa LaTeX en tiempo real", "Asistencia IA para ecuaciones", "Biblioteca de plantillas", "Exportación PDF instantánea"] },
      { name: "CalmFlow", badge: null, desc: "Para lectura concentrada y estudio profundo.", features: ["Modo lectura biónica", "Lectura IA en voz alta (TTS)", "Herramientas ADHD & temporizador", "Fuentes, temas & espaciado", "Soporte árabe & multilingüe"] },
      { name: "Ultimate", badge: "Mejor Valor", desc: "Los tres productos, un precio inigualable.", features: ["Todo de todos los planes", "Documentos ilimitados", "Procesamiento prioritario", "IA avanzada (GPT-5)", "Acceso API", "Soporte prioritario", "Acceso anticipado a nuevas herramientas"] },
    ],
    bestValue: "Mejor Valor",
    productsHeading: "Tres herramientas. Una plataforma.",
    productsSub: "Chat PDF con IA, editor LaTeX profesional y herramientas de concentración respaldadas por la ciencia — todo bajo un mismo techo.",
    productsSection: [
      { badge: "Herramientas de Documentos IA", name: "Noversa AI Chat", tagline: "Todas tus tareas de documentos, en una conversación.", desc: "Procesa PDFs, imágenes, Word, Excel y PowerPoint mediante lenguaje natural. Sin menús, sin curva de aprendizaje — solo pregunta.", features: ["25+ herramientas PDF & imagen", "Interfaz en lenguaje natural", "OCR, convertir, comprimir, fusionar", "Soporte multilingüe", "Seguridad de nivel bancario"], cta: "Abrir Chat", href: "/chat" },
      { badge: "Editor LaTeX", name: "Noversa LaTeX", tagline: "Escribe LaTeX como un pro. Sin configuración.", desc: "Un potente editor LaTeX asistido por IA con vista previa en vivo, autocompletado inteligente y compilación PDF instantánea en el navegador.", features: ["Vista previa LaTeX en tiempo real", "Ayuda IA para ecuaciones & fórmulas", "Rica biblioteca de plantillas", "Exportación PDF instantánea", "Soporta todos los paquetes principales"], cta: "Abrir Editor", href: "/latex/" },
      { badge: "Enfoque & Lectura", name: "Noversa CalmFlow", tagline: "Lee mejor. Concéntrate más. Trabaja con calma.", desc: "Herramientas de lectura respaldadas por la ciencia con lectura biónica, TTS de Azure impulsado por IA y una interfaz amigable con TDAH.", features: ["Modo lectura biónica", "Lectura IA en voz alta (TTS)", "Enfoque TDAH & temporizador Pomodoro", "Fuentes, temas & espaciado personalizado", "TTS árabe & multilingüe"], cta: "Probar CalmFlow", href: "/clarity/" },
    ],
    ctaHeading1: "Tus documentos,",
    ctaHeading2: "gestionados por IA.",
    ctaSub: "Únete a miles de profesionales que ahorran horas cada semana.",
    startFree: "Empezar gratis",
    goToChat: "Ir al Chat",
    seeHowItWorks: "Ver cómo funciona",
    footerDesc: "Procesamiento de PDF con IA mediante lenguaje natural. La forma más inteligente de trabajar con documentos.",
    footerProduct: "Producto",
    footerCompany: "Empresa",
    footerLegal: "Legal",
    footerLinks: { features: "Características", tools: "Herramientas", howItWorks: "Cómo funciona", pricing: "Precios", about: "Acerca de", blog: "Blog", careers: "Empleos", contact: "Contacto", privacy: "Política de privacidad", terms: "Términos de servicio", cookies: "Política de cookies", gdpr: "RGPD" },
    copyright: "Todos los derechos reservados.",
    builtWith: "Construido con IA. Impulsado por humanos.",
    cookieText: "Usamos cookies para mejorar tu experiencia y analizar el uso del sitio. Al continuar, aceptas nuestra",
    cookiePolicy: "Política de cookies",
    manage: "Gestionar",
    acceptAll: "Aceptar todo",
    authModalTitle: "Crear una cuenta gratis",
    authModalSub: "Regístrate para usar el chat de IA — es completamente gratis.",
    createAccount: "Crear cuenta gratis",
    haveAccount: "Ya tengo una cuenta",
    cancel: "Cancelar",
    tryItFree: "Pruébalo gratis",
    poweredByAI: "Impulsado por IA",
    seeInAction: "Véalo en acción",
    download: "Descargar",
  },
};

/* ─── static data ────────────────────────────────────────────────────────────── */

type ToolCategoryId = "organize" | "convert-pdf" | "convert-office" | "security" | "image" | "advanced";

const TOOLS_DATA: Array<{
  name: string; desc: string;
  icon: typeof Zap; color: string; bg: string;
  category: ToolCategoryId;
}> = [
  // Organize
  { name: "Merge PDF",        desc: "Combine multiple PDFs into one",            icon: GitMerge,        color: "text-blue-400",    bg: "bg-blue-400/10",    category: "organize" },
  { name: "Split PDF",        desc: "Extract or separate pages",                 icon: Scissors,        color: "text-amber-400",   bg: "bg-amber-400/10",   category: "organize" },
  { name: "Compress PDF",     desc: "Reduce file size without quality loss",     icon: Zap,             color: "text-violet-400",  bg: "bg-violet-400/10",  category: "organize" },
  { name: "Rotate PDF",       desc: "Rotate pages to the correct orientation",   icon: RotateCw,        color: "text-cyan-400",    bg: "bg-cyan-400/10",    category: "organize" },
  { name: "Extract Pages",    desc: "Pull specific pages from any PDF",          icon: Copy,            color: "text-teal-400",    bg: "bg-teal-400/10",    category: "organize" },
  { name: "Delete Pages",     desc: "Remove unwanted pages",                     icon: Trash2,          color: "text-rose-400",    bg: "bg-rose-400/10",    category: "organize" },
  // Convert — PDF
  { name: "PDF to Word",      desc: "Convert PDF to an editable DOCX file",      icon: FileText,        color: "text-indigo-400",  bg: "bg-indigo-400/10",  category: "convert-pdf" },
  { name: "PDF to JPG",       desc: "Convert each PDF page to a JPG image",      icon: FileImage,       color: "text-pink-400",    bg: "bg-pink-400/10",    category: "convert-pdf" },
  { name: "PDF to PNG",       desc: "Convert each PDF page to a PNG image",      icon: ImageIcon,       color: "text-fuchsia-400", bg: "bg-fuchsia-400/10", category: "convert-pdf" },
  { name: "Word to PDF",      desc: "Convert DOC/DOCX to PDF",                   icon: FileText,        color: "text-sky-400",     bg: "bg-sky-400/10",     category: "convert-pdf" },
  { name: "Images to PDF",    desc: "Merge multiple images into a single PDF",   icon: Files,           color: "text-purple-400",  bg: "bg-purple-400/10",  category: "convert-pdf" },
  // Convert — Office
  { name: "PowerPoint to PDF",desc: "Convert PPTX presentation to PDF",          icon: Presentation,    color: "text-orange-400",  bg: "bg-orange-400/10",  category: "convert-office" },
  { name: "PowerPoint to PNG",desc: "Export each slide as a PNG image",          icon: Monitor,         color: "text-rose-400",    bg: "bg-rose-400/10",    category: "convert-office" },
  { name: "Excel to PDF",     desc: "Convert XLSX spreadsheet to PDF",           icon: FileSpreadsheet, color: "text-emerald-400", bg: "bg-emerald-400/10", category: "convert-office" },
  { name: "Excel to CSV",     desc: "Export each sheet to a CSV file",           icon: FileSpreadsheet, color: "text-teal-400",    bg: "bg-teal-400/10",    category: "convert-office" },
  { name: "Word to Text",     desc: "Extract plain text from DOC/DOCX",          icon: FileType2,       color: "text-slate-400",   bg: "bg-slate-400/10",   category: "convert-office" },
  // Security & Edit
  { name: "Protect PDF",      desc: "Add password protection",                   icon: Lock,            color: "text-emerald-400", bg: "bg-emerald-400/10", category: "security" },
  { name: "Unlock PDF",       desc: "Remove password from PDF",                  icon: Unlock,          color: "text-amber-400",   bg: "bg-amber-400/10",   category: "security" },
  { name: "Redact PDF",       desc: "Black out sensitive text permanently",      icon: EyeOff,          color: "text-slate-400",   bg: "bg-slate-400/10",   category: "security" },
  { name: "Annotate PDF",     desc: "Highlight words or add annotations",        icon: Edit3,           color: "text-orange-400",  bg: "bg-orange-400/10",  category: "security" },
  // Image Tools
  { name: "Remove Background",desc: "AI-powered background removal",             icon: Eraser,          color: "text-fuchsia-400", bg: "bg-fuchsia-400/10", category: "image" },
  { name: "Convert Image",    desc: "Convert between PNG, JPG, WebP, GIF",       icon: Layers,          color: "text-indigo-400",  bg: "bg-indigo-400/10",  category: "image" },
  { name: "Resize Image",     desc: "Scale image to specific dimensions",        icon: Maximize2,       color: "text-cyan-400",    bg: "bg-cyan-400/10",    category: "image" },
  { name: "Crop Image",       desc: "Trim image to a specific area",             icon: Crop,            color: "text-pink-400",    bg: "bg-pink-400/10",    category: "image" },
  // Advanced
  { name: "AI OCR (PDF)",     desc: "Make scanned PDFs text-searchable",         icon: ScanLine,        color: "text-lime-400",    bg: "bg-lime-400/10",    category: "advanced" },
  { name: "OCR Image",        desc: "Extract text from any image or photo",      icon: Search,          color: "text-sky-400",     bg: "bg-sky-400/10",     category: "advanced" },
  { name: "Watermark PDF",    desc: "Add custom text watermarks",                icon: Droplet,         color: "text-blue-400",    bg: "bg-blue-400/10",    category: "advanced" },
  { name: "Number Pages",     desc: "Add page numbers automatically",            icon: Hash,            color: "text-teal-400",    bg: "bg-teal-400/10",    category: "advanced" },
];

const CATEGORIES_META: Array<{ icon: typeof Zap; gradient: string; iconColor: string }> = [
  { icon: Layers,        gradient: "from-amber-500 to-orange-500",   iconColor: "text-amber-300" },
  { icon: GitMerge,      gradient: "from-indigo-500 to-purple-500",  iconColor: "text-indigo-300" },
  { icon: Briefcase,     gradient: "from-emerald-500 to-teal-500",   iconColor: "text-emerald-300" },
  { icon: Shield,        gradient: "from-rose-500 to-pink-500",      iconColor: "text-rose-300" },
  { icon: ImageIcon,     gradient: "from-fuchsia-500 to-pink-500",   iconColor: "text-fuchsia-300" },
  { icon: ScanLine,      gradient: "from-cyan-500 to-sky-500",       iconColor: "text-cyan-300" },
];

const FORMATS_META: Array<{ label: string; icon: typeof Zap; color: string }> = [
  { label: "PDF",  icon: FileText,        color: "text-rose-400" },
  { label: "DOCX", icon: FileText,        color: "text-blue-400" },
  { label: "XLSX", icon: FileSpreadsheet, color: "text-emerald-400" },
  { label: "PPTX", icon: Presentation,    color: "text-orange-400" },
  { label: "JPG",  icon: ImageIcon,       color: "text-pink-400" },
  { label: "PNG",  icon: ImageIcon,       color: "text-fuchsia-400" },
  { label: "WebP", icon: FileImage,       color: "text-cyan-400" },
  { label: "CSV",  icon: FileSpreadsheet, color: "text-teal-400" },
  { label: "TXT",  icon: FileType2,       color: "text-slate-400" },
];

const FEATURES_META = [
  { icon: Zap, gradient: "from-amber-500/20 to-orange-500/20", iconColor: "text-amber-400" },
  { icon: MessageSquare, gradient: "from-primary/20 to-accent/20", iconColor: "text-primary" },
  { icon: Shield, gradient: "from-emerald-500/20 to-teal-500/20", iconColor: "text-emerald-400" },
];

const EXTRA_FEATURES_META = [
  { icon: Zap, color: "from-amber-500 to-orange-500", iconClass: "text-amber-300" },
  { icon: Layers, color: "from-blue-500 to-indigo-500", iconClass: "text-blue-300" },
  { icon: Highlighter, color: "from-rose-500 to-pink-500", iconClass: "text-rose-300" },
  { icon: Languages, color: "from-emerald-500 to-teal-500", iconClass: "text-emerald-300" },
  { icon: Shield, color: "from-violet-500 to-purple-500", iconClass: "text-violet-300" },
  { icon: Download, color: "from-cyan-500 to-sky-500", iconClass: "text-cyan-300" },
];

const USE_CASES_META = [
  { icon: Scale, color: "from-blue-500 to-indigo-500" },
  { icon: Palette, color: "from-purple-500 to-pink-500" },
  { icon: DollarSign, color: "from-emerald-500 to-teal-500" },
  { icon: Briefcase, color: "from-amber-500 to-orange-500" },
];

const STEPS_ICONS = [MessageSquare, FileText, Zap, Download];

const STATS_VALUES = ["50K+", "25+", "99.9%", "< 2s"];

const MARQUEE_LOGOS = [
  "Notion", "Figma", "Linear", "Stripe", "Vercel", "Supabase",
  "GitHub", "Slack", "Intercom", "Loom", "Airtable", "Zapier",
];

const PUBLIC_LANGS: { code: Language; label: string; flag: string }[] = [
  { code: "en", label: "English", flag: "🇺🇸" },
  { code: "ar", label: "العربية", flag: "🇪🇬" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "es", label: "Español", flag: "🇪🇸" },
];

/* ─── helpers ─────────────────────────────────────────────────────────────── */

function FadeInSection({ children, className = "", delay = 0, direction = "up" }: {
  children: React.ReactNode; className?: string; delay?: number; direction?: "up" | "left" | "right"
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const initial = direction === "left" ? { opacity: 0, x: -48 }
    : direction === "right" ? { opacity: 0, x: 48 }
    : { opacity: 0, y: 32 };
  return (
    <motion.div
      ref={ref}
      initial={initial}
      animate={inView ? { opacity: 1, x: 0, y: 0 } : {}}
      transition={{ duration: 0.65, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─── components ────────────────────────────────────────────────────────────── */

function RotatingText({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let innerTimer: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setVisible(false);
      innerTimer = setTimeout(() => {
        setIndex((i) => (i + 1) % words.length);
        setVisible(true);
      }, 350);
    }, 2800);
    return () => { clearInterval(interval); clearTimeout(innerTimer); };
  }, [words.length]);

  return (
    <span className="relative inline-block min-w-[280px] sm:min-w-[360px]">
      <AnimatePresence mode="wait">
        {visible && (
          <motion.span
            key={index}
            initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="text-gradient inline-block"
          >
            {words[index]}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function MarqueeRow({ logos, direction = "left" }: { logos: string[]; direction?: "left" | "right" }) {
  const doubled = [...logos, ...logos];
  return (
    <div className="overflow-hidden">
      <div className={`flex gap-4 ${direction === "left" ? "marquee-left" : "marquee-right"}`}>
        {doubled.map((logo, i) => (
          <div
            key={i}
            className="flex-shrink-0 px-5 py-2.5 rounded-full bg-white/5 border border-white/8 text-white/40 text-sm font-medium whitespace-nowrap hover:text-white/60 hover:border-white/15 transition-colors"
          >
            {logo}
          </div>
        ))}
      </div>
    </div>
  );
}

function AiDemoSection({ lang }: { lang: Language }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });
  const [phase, setPhase] = useState(0);
  const tr = T[lang];

  useEffect(() => {
    if (!inView) return;
    const delays = [400, 1000, 1800, 2800, 3400, 4200, 5600];
    const timers = delays.map((d, i) => setTimeout(() => setPhase(i + 1), d));
    return () => timers.forEach(clearTimeout);
  }, [inView]);

  return (
    <section ref={ref} className="py-24 px-4" aria-label="AI Demo">
      <div className="max-w-5xl mx-auto">
        <FadeInSection className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-5">
            <Bot className="w-4 h-4" /> {tr.demoSection.badge}
          </div>
          <h2 className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
            {tr.demoSection.heading.split(" ").slice(0, -2).join(" ")}{" "}
            <span className="text-gradient">{tr.demoSection.heading.split(" ").slice(-2).join(" ")}</span>
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            {tr.demoSection.sub}
          </p>
        </FadeInSection>

        <FadeInSection>
          <div className="relative max-w-2xl mx-auto">
            <div className="absolute -inset-2 bg-gradient-to-r from-primary/20 to-accent/20 rounded-[32px] blur-2xl opacity-40" aria-hidden />
            <div className="relative glass rounded-3xl overflow-hidden border-white/10">
              <div className="h-11 border-b border-white/5 flex items-center px-4 gap-2 bg-white/[0.03]">
                <div className="w-3 h-3 rounded-full bg-red-500/60" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
                <div className="w-3 h-3 rounded-full bg-green-500/60" />
                <span className="text-xs text-white/30 ml-3 font-mono flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-primary" /> Noversa AI Chat
                </span>
              </div>

              <div className="p-6 space-y-5 min-h-[380px]">
                <AnimatePresence>
                  {phase >= 1 && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 justify-end">
                      <div className="bg-white/8 border border-white/8 p-3.5 rounded-2xl rounded-tr-sm text-white/90 text-sm max-w-sm">
                        {tr.demoMessages.user1}
                      </div>
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center flex-shrink-0 mt-1">
                        <span className="text-white text-xs font-bold">U</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {phase === 2 && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-1 shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="bg-primary/10 border border-primary/20 p-3.5 rounded-2xl rounded-tl-sm">
                        <div className="flex gap-1 items-center h-4">
                          <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-1.5 h-1.5 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {phase >= 3 && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-1 shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="bg-primary/10 border border-primary/20 p-3.5 rounded-2xl rounded-tl-sm text-white/90 text-sm max-w-sm">
                        {tr.demoMessages.ai1}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {phase >= 4 && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 justify-end">
                      <div className="bg-white/8 border border-white/8 p-3.5 rounded-2xl rounded-tr-sm text-white/90 text-sm max-w-sm">
                        <p className="mb-2.5">{tr.demoMessages.user2}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {tr.demoMessages.user2files.map((f) => (
                            <div key={f} className="flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-lg text-xs text-white/50 font-mono">
                              <FileText className="w-3 h-3 text-primary" /> {f}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center flex-shrink-0 mt-1">
                        <span className="text-white text-xs font-bold">U</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {phase >= 5 && phase < 7 && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-1 shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="bg-primary/10 border border-primary/20 p-3.5 rounded-2xl rounded-tl-sm text-white/90 text-sm max-w-sm">
                        <p className="mb-2.5">{tr.demoMessages.ai2}</p>
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <motion.div className="h-full bg-gradient-to-r from-primary to-accent rounded-full" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 1.2, ease: "easeInOut" }} />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {phase >= 7 && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-1 shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="bg-primary/10 border border-primary/20 p-3.5 rounded-2xl rounded-tl-sm text-white/90 text-sm max-w-sm">
                        <p className="mb-3">{tr.demoMessages.aiFinal}</p>
                        <div className="p-3 bg-black/40 rounded-xl border border-white/8 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white">{tr.demoMessages.aiDownload}</p>
                              <p className="text-xs text-white/40">840 KB</p>
                            </div>
                          </div>
                          <Button size="sm" variant="secondary" className="rounded-lg h-7 text-xs px-3 shrink-0">
                            <Download className="w-3 h-3 mr-1" /> {tr.download}
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </FadeInSection>
      </div>
    </section>
  );
}

const STEP_COLORS = [
  { gradient: "from-violet-500 to-indigo-600", glow: "shadow-violet-500/30", num: "text-violet-300", ring: "border-violet-500/30" },
  { gradient: "from-blue-500 to-cyan-600",     glow: "shadow-blue-500/30",   num: "text-blue-300",   ring: "border-blue-500/30" },
  { gradient: "from-emerald-500 to-teal-600",  glow: "shadow-emerald-500/30",num: "text-emerald-300",ring: "border-emerald-500/30" },
  { gradient: "from-amber-500 to-orange-600",  glow: "shadow-amber-500/30",  num: "text-amber-300",  ring: "border-amber-500/30" },
];

function VerticalTimeline({ lang, onTryNow }: { lang: Language; onTryNow?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const tr = T[lang];

  return (
    <section id="how-it-works" className="py-24 px-4 scroll-mt-20" aria-labelledby="how-heading">
      <div className="max-w-3xl mx-auto" ref={ref}>
        <FadeInSection className="text-center mb-16">
          <h2 id="how-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
            {tr.howHeading}
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            {tr.howSub}
          </p>
        </FadeInSection>

        <div className="relative">
          {/* Static track */}
          <div className="absolute left-7 top-10 bottom-10 w-px bg-white/5 hidden sm:block" aria-hidden />
          {/* Animated fill */}
          <motion.div
            className="absolute left-7 top-10 w-px bg-gradient-to-b from-violet-500 via-blue-500 via-emerald-500 to-amber-500 hidden sm:block"
            initial={{ scaleY: 0 }}
            animate={inView ? { scaleY: 1 } : {}}
            transition={{ duration: 1.8, ease: "easeInOut", delay: 0.2 }}
            style={{ height: "calc(100% - 5rem)", transformOrigin: "top" }}
            aria-hidden
          />

          <div className="space-y-10">
            {tr.steps.map((step, i) => {
              const Icon = STEPS_ICONS[i];
              const c = STEP_COLORS[i] ?? STEP_COLORS[0];
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ duration: 0.55, delay: 0.35 + i * 0.18, ease: "easeOut" }}
                  className="flex gap-7 items-start group"
                >
                  {/* Step icon + number */}
                  <div className="relative flex-shrink-0">
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${c.gradient} flex items-center justify-center shadow-xl ${c.glow} z-10 relative group-hover:scale-105 transition-transform duration-300`}>
                      <Icon className="w-6 h-6 text-white" aria-hidden />
                    </div>
                    {/* Big step number */}
                    <span className={`absolute -top-2 -right-2 w-6 h-6 rounded-full bg-background border ${c.ring} ${c.num} text-[11px] font-black flex items-center justify-center z-20 shadow`}>
                      {i + 1}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 pt-1.5 pb-3">
                    <div className={`inline-block text-[10px] font-bold uppercase tracking-widest ${c.num} opacity-70 mb-1.5`}>
                      Step {i + 1}
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2 group-hover:text-white transition-colors">{step.title}</h3>
                    <p className="text-muted-foreground leading-relaxed text-sm">{step.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* CTA */}
        <FadeInSection className="text-center mt-16" delay={0.3}>
          <Button
            size="lg"
            onClick={onTryNow}
            className="rounded-full h-13 px-10 font-bold text-base bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-xl shadow-primary/30 gap-2 group"
          >
            {tr.getStartedFree}
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
          </Button>
          <p className="text-xs text-white/30 mt-3">No credit card required</p>
        </FadeInSection>
      </div>
    </section>
  );
}

function ProductsShowcaseSection({ lang }: { lang: Language }) {
  const tr = T[lang];

  const PRODUCTS_META = [
    {
      icon: MessageSquare,
      gradient: "from-primary/25 to-accent/25",
      solidGradient: "from-primary to-accent",
      border: "border-primary/20 hover:border-primary/50",
      badgeColor: "bg-primary/10 border-primary/25 text-primary",
      btnClass: "bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-primary/30",
      checkColor: "text-primary",
      glowColor: "shadow-primary/15",
      particleClass: "bg-primary/50",
    },
    {
      icon: Sigma,
      gradient: "from-emerald-500/25 to-teal-500/25",
      solidGradient: "from-emerald-500 to-teal-500",
      border: "border-emerald-500/20 hover:border-emerald-500/50",
      badgeColor: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
      btnClass: "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-500/90 hover:to-teal-500/90 shadow-emerald-500/30",
      checkColor: "text-emerald-400",
      glowColor: "shadow-emerald-500/15",
      particleClass: "bg-emerald-400/50",
    },
    {
      icon: Brain,
      gradient: "from-violet-500/25 to-purple-500/25",
      solidGradient: "from-violet-500 to-purple-500",
      border: "border-violet-500/20 hover:border-violet-500/50",
      badgeColor: "bg-violet-500/10 border-violet-500/25 text-violet-400",
      btnClass: "bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-500/90 hover:to-purple-500/90 shadow-violet-500/30",
      checkColor: "text-violet-400",
      glowColor: "shadow-violet-500/15",
      particleClass: "bg-violet-400/50",
    },
  ];

  return (
    <section id="products" className="py-28 px-4 scroll-mt-20 relative overflow-hidden border-y border-white/5" aria-labelledby="products-heading">
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-primary/5 rounded-full blur-[130px]" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-violet-500/4 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-500/4 rounded-full blur-[120px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <div className="max-w-7xl mx-auto relative">
        <FadeInSection className="text-center mb-20">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/55 text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4 text-primary" aria-hidden /> The Noversa Suite
          </div>
          <h2 id="products-heading" className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-white mb-5 leading-tight">
            {tr.productsHeading.includes(". ") ? (
              <>{tr.productsHeading.split(". ")[0]}. <span className="text-gradient">{tr.productsHeading.split(". ")[1]}</span></>
            ) : tr.productsHeading}
          </h2>
          <p className="text-muted-foreground text-lg md:text-xl max-w-2xl mx-auto leading-relaxed">
            {tr.productsSub}
          </p>
        </FadeInSection>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          {tr.productsSection.map((product, i) => {
            const meta = PRODUCTS_META[i];
            const Icon = meta.icon;
            return (
              <FadeInSection key={i} delay={i * 0.13} className="h-full">
                <motion.div
                  whileHover={{ y: -8, scale: 1.01 }}
                  transition={{ type: "spring", stiffness: 280, damping: 22 }}
                  className={`group relative glass rounded-[2rem] p-8 h-full flex flex-col overflow-hidden border transition-all duration-500 ${meta.border} hover:shadow-2xl ${meta.glowColor}`}
                >
                  {/* hover glow overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${meta.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[2rem] pointer-events-none`} aria-hidden />

                  {/* animated particles */}
                  {[...Array(5)].map((_, pi) => (
                    <motion.div
                      key={pi}
                      className={`absolute w-1.5 h-1.5 rounded-full ${meta.particleClass}`}
                      style={{ left: `${15 + pi * 18}%`, top: `${8 + (pi % 3) * 25}%`, opacity: 0 }}
                      animate={{ y: [0, -18, 0], opacity: [0, 0.55, 0] }}
                      transition={{ duration: 2.2 + pi * 0.5, repeat: Infinity, delay: pi * 0.4 + i * 0.2, ease: "easeInOut" }}
                    />
                  ))}

                  <div className="relative z-10 flex flex-col h-full">
                    {/* badge */}
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold mb-6 self-start backdrop-blur-sm ${meta.badgeColor}`}>
                      <Icon className="w-3.5 h-3.5" aria-hidden />
                      {product.badge}
                    </div>

                    {/* icon block */}
                    <div className={`relative w-18 h-18 mb-6`}>
                      <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${meta.solidGradient} flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform duration-300`}>
                        <Icon className="w-8 h-8 text-white" aria-hidden />
                      </div>
                      <div className={`absolute inset-0 bg-gradient-to-br ${meta.solidGradient} rounded-2xl blur-xl opacity-0 group-hover:opacity-40 transition-opacity duration-300`} aria-hidden />
                    </div>

                    {/* name + tagline */}
                    <h3 className="text-2xl font-display font-bold text-white mb-1.5">{product.name}</h3>
                    <p className={`text-sm font-semibold mb-4 ${meta.checkColor}`}>{product.tagline}</p>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-7 flex-1">{product.desc}</p>

                    {/* features */}
                    <ul className="space-y-2.5 mb-8">
                      {product.features.map((feat, fi) => (
                        <motion.li
                          key={fi}
                          initial={{ opacity: 0, x: -12 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.05 * fi + i * 0.07, duration: 0.45 }}
                          className="flex items-center gap-2.5 text-sm text-white/75"
                        >
                          <CheckCircle2 className={`w-4 h-4 flex-shrink-0 ${meta.checkColor}`} aria-hidden />
                          {feat}
                        </motion.li>
                      ))}
                    </ul>

                    {/* CTA */}
                    <a href={product.href} className="block">
                      <Button
                        size="lg"
                        className={`w-full rounded-2xl h-12 font-semibold text-white shadow-xl transition-all group/btn ${meta.btnClass}`}
                      >
                        {product.cta}
                        <ExternalLink className="ml-2 w-4 h-4 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" aria-hidden />
                      </Button>
                    </a>
                  </div>
                </motion.div>
              </FadeInSection>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TestimonialsMarquee({ lang }: { lang: Language }) {
  const tr = T[lang];
  const row1 = tr.testimonials.slice(0, 3);
  const row2 = tr.testimonials.slice(3, 6);

  return (
    <section className="py-24 overflow-hidden bg-white/[0.02] border-y border-white/5" aria-labelledby="testimonials-heading">
      <div className="max-w-7xl mx-auto px-4 mb-12">
        <FadeInSection className="text-center">
          <h2 id="testimonials-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
            {tr.testimonialsHeading}
          </h2>
          <p className="text-muted-foreground text-lg">{tr.testimonialsSub}</p>
        </FadeInSection>
      </div>
      <div className="space-y-4">
        {[{ items: [...row1, ...row1], dir: "marquee-left" }, { items: [...row2, ...row2], dir: "marquee-right" }].map(({ items, dir }, ri) => (
          <div key={ri} className="overflow-hidden">
            <div className={`flex gap-4 ${dir}`}>
              {items.map((t, i) => (
                <div key={i} className="flex-shrink-0 w-80 glass p-6 rounded-3xl flex flex-col gap-4">
                  <div className="flex gap-0.5" aria-label={`${t.rating} stars`}>
                    {Array.from({ length: t.rating }).map((_, s) => (
                      <Star key={s} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden />
                    ))}
                  </div>
                  <p className="text-white/75 text-sm leading-relaxed flex-1">"{t.text}"</p>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/60 to-accent/60 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                      {t.avatar}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{t.role}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function HeroParallaxSection({ user, heroInput, setHeroInput, heroInputRef, handleHeroKeyDown, handleHeroSubmit, lang }: {
  user: { id: number } | null | undefined;
  heroInput: string;
  setHeroInput: (v: string) => void;
  heroInputRef: React.RefObject<HTMLInputElement | null>;
  handleHeroKeyDown: (e: React.KeyboardEvent) => void;
  handleHeroSubmit: () => void;
  lang: Language;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const blob1Y = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);
  const blob2Y = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], ["0%", "15%"]);
  const tr = T[lang];

  return (
    <section ref={sectionRef} className="relative pt-32 pb-20 lg:pt-44 lg:pb-32 px-4 overflow-hidden" aria-labelledby="hero-heading">
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden>
        <motion.div style={{ y: blob1Y }} className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[600px] bg-primary/12 rounded-full blur-[140px] animate-pulse-slow" />
        <motion.div style={{ y: blob2Y }} className="absolute top-1/3 left-1/4 w-[500px] h-[500px] bg-accent/8 rounded-full blur-[120px] animate-pulse-slower" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-purple-500/6 rounded-full blur-[120px]" />
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-primary/30 rounded-full animate-float"
            style={{ left: `${10 + (i * 7.5) % 80}%`, top: `${15 + (i * 11) % 65}%`, animationDelay: `${i * 0.6}s`, animationDuration: `${4 + (i % 3)}s` }}
          />
        ))}
      </div>

      <motion.div style={{ y: contentY }} className="relative z-10 max-w-4xl mx-auto text-center">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-8">
            <Sparkles className="w-4 h-4" aria-hidden /> <span>{tr.heroBadge}</span>
          </div>
          <h1 id="hero-heading" className="text-5xl md:text-7xl lg:text-8xl font-display font-bold tracking-tight text-white mb-4 leading-[1.05]">
            {tr.heroTitle}
            <br />
            <RotatingText words={tr.rotatingWords} />
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed mt-6">
            {tr.heroSubtitle}
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }} className="max-w-2xl mx-auto mb-8">
          <div className="glass rounded-2xl p-2 flex items-center gap-2 focus-within:ring-2 ring-primary/50 transition-all border-white/10 shadow-2xl shadow-primary/10">
            <input
              ref={heroInputRef}
              type="text"
              value={heroInput}
              onChange={(e) => setHeroInput(e.target.value)}
              onKeyDown={handleHeroKeyDown}
              placeholder={tr.heroPlaceholder}
              className="flex-1 bg-transparent text-white placeholder:text-white/30 text-base px-4 py-3 focus:outline-none min-w-0"
              aria-label={tr.heroPlaceholder}
            />
            <Button onClick={handleHeroSubmit} className="rounded-xl h-12 px-6 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white font-semibold flex-shrink-0 shadow-lg shadow-primary/25 transition-all active:scale-95">
              <Send className="w-4 h-4 mr-2 sm:block hidden" aria-hidden />
              {tr.tryIt}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground/60 mt-3">
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-xs text-white/50">Enter</kbd>{" "}{tr.heroHint}
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25 }} className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
          <Link href={user ? "/chat" : "/register"}>
            <Button size="lg" className="rounded-full h-14 px-8 text-lg font-semibold bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-xl shadow-primary/25 group">
              {user ? tr.openChat : tr.tryFree}
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" aria-hidden />
            </Button>
          </Link>
          <a href="/latex/">
            <Button size="lg" variant="outline" className="rounded-full h-14 px-8 text-lg font-semibold border-white/20 text-white/90 hover:bg-white/10 hover:text-white group">
              LaTeX Editor
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" aria-hidden />
            </Button>
          </a>
          <a href="/clarity/">
            <Button size="lg" variant="outline" className="rounded-full h-14 px-8 text-lg font-semibold border-white/20 text-white/90 hover:bg-white/10 hover:text-white group">
              Noversa CalmFlow
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" aria-hidden />
            </Button>
          </a>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.22 }}
          className="max-w-4xl mx-auto mb-10 rounded-3xl overflow-hidden relative shadow-2xl shadow-primary/20 border border-white/10"
          aria-hidden
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary/30 to-accent/30 rounded-3xl blur-3xl opacity-20 -z-10" />
          <img
            src={`${import.meta.env.BASE_URL}images/hero-illustration.png`}
            alt="Noversa AI document processing illustration"
            className="w-full h-auto block rounded-3xl"
            loading="eager"
          />
          <div className="absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/10 pointer-events-none" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 48 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.3, ease: "easeOut" }} className="max-w-3xl mx-auto glass rounded-3xl p-4 border-white/10 shadow-2xl relative" aria-hidden>
          <div className="absolute -inset-1 bg-gradient-to-r from-primary/30 to-accent/30 rounded-[32px] blur-2xl opacity-20 -z-10" />
          <div className="bg-[#12121A] rounded-2xl border border-white/5 overflow-hidden">
            <div className="h-10 border-b border-white/5 flex items-center px-4 gap-2 bg-white/5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
              <div className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
              <span className="text-xs text-white/30 ml-2 font-mono">AI Chat</span>
            </div>
            <div className="p-5 space-y-4 text-left">
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-white text-xs font-bold">U</span>
                </div>
                <div className="bg-white/5 border border-white/5 p-3.5 rounded-2xl rounded-tl-sm text-white/90 text-sm">
                  {tr.heroChat.user}
                  <div className="mt-2.5 flex gap-2">
                    {["inv-01.pdf", "inv-02.pdf"].map((f) => (
                      <div key={f} className="flex items-center gap-1.5 bg-black/50 px-2 py-1 rounded-lg text-xs font-mono text-white/60">
                        <FileText className="w-3 h-3 text-primary" /> {f}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5 shadow-[0_0_12px_rgba(99,102,241,0.5)]">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="bg-primary/10 border border-primary/20 p-3.5 rounded-2xl rounded-tl-sm text-white/90 text-sm">
                  {tr.heroChat.ai} <strong className="text-primary">64%</strong>.
                  <div className="mt-3 p-3 bg-black/40 rounded-xl border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-lg"><CheckCircle2 className="w-3.5 h-3.5" /></div>
                      <div>
                        <p className="text-xs font-bold text-white">merged_invoices.pdf</p>
                        <p className="text-xs text-white/40">1.2 MB</p>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" className="rounded-lg h-7 text-xs px-3">{tr.heroChat.aiDownloadLabel}</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ─── main page ─────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroInput, setHeroInput] = useState("");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(() =>
    typeof window !== "undefined" && !!localStorage.getItem("cookie-consent")
  );
  const [navScrolled, setNavScrolled] = useState(false);
  const [showFloatingCta, setShowFloatingCta] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showAllTools, setShowAllTools] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [billingYearly, setBillingYearly] = useState(false);
  const [publicLang, setPublicLangState] = useState<Language>(getPublicLang);
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const heroInputRef = useRef<HTMLInputElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  const dir: "rtl" | "ltr" = publicLang === "ar" ? "rtl" : "ltr";
  const lang = publicLang;
  const tr = T[lang];

  const setLang = (l: Language) => {
    setPublicLangState(l);
    setPublicLangStorage(l);
  };

  useEffect(() => {
    if (!langDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [langDropdownOpen]);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setNavScrolled(y > 50);
      setShowFloatingCta(y > 600);
      setShowBackToTop(y > 500);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleCookieAccept = () => { localStorage.setItem("cookie-consent", "accepted"); setCookieDismissed(true); };
  const handleCookieManage = () => { localStorage.setItem("cookie-consent", "managed"); setCookieDismissed(true); };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const handleHeroSubmit = () => {
    const msg = heroInput.trim();
    if (!msg) { heroInputRef.current?.focus(); return; }
    if (user) { setLocation(`/chat?message=${encodeURIComponent(msg)}`); }
    else { setShowAuthModal(true); }
  };

  const handleHeroKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); handleHeroSubmit(); }
  };

  const goToRegister = () => {
    const msg = heroInput.trim();
    setShowAuthModal(false);
    setLocation(msg ? `/register?redirect=%2Fchat&message=${encodeURIComponent(msg)}` : "/register");
  };

  const goToLogin = () => {
    const msg = heroInput.trim();
    setShowAuthModal(false);
    setLocation(msg ? `/login?redirect=%2Fchat&message=${encodeURIComponent(msg)}` : "/login");
  };

  const navLinks = [
    { label: tr.nav.features, id: "features" },
    { label: tr.nav.howItWorks, id: "how-it-works" },
    { label: tr.nav.tools, id: "tools" },
    { label: tr.nav.pricing, id: "pricing" },
  ];

  const localizedTools = TOOLS_DATA.map((t, i) => ({
    ...t,
    name: tr.tools[i]?.name ?? t.name,
    desc: tr.tools[i]?.desc ?? t.desc,
  }));
  const visibleTools = showAllTools ? localizedTools : localizedTools.slice(0, 9);
  const currentLang = PUBLIC_LANGS.find((l) => l.code === lang) ?? PUBLIC_LANGS[0];

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary/30" dir={dir} style={{ scrollBehavior: "smooth" }}>

      {/* ── NAVBAR ── */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${navScrolled
          ? "bg-background/80 backdrop-blur-2xl border-b border-white/10 shadow-lg shadow-black/20"
          : "bg-transparent border-b border-transparent"}`}
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            onClick={scrollToTop}
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
            aria-label="Back to top"
          >
            <img src={`${import.meta.env.BASE_URL}images/noversa-logo.png`} alt="Noversa AI" className="h-8 w-auto" />
          </button>

          <div className="hidden md:flex items-center gap-1" role="list">
            {navLinks.map((link) => (
              <button
                key={link.id}
                role="listitem"
                onClick={() => scrollToSection(link.id)}
                className="relative px-4 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary group"
              >
                {link.label}
                <span className="absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-primary to-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <div className="relative" ref={langDropdownRef}>
              <button
                onClick={() => setLangDropdownOpen((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-all border border-white/10 hover:border-white/20"
                aria-label="Select language"
                aria-expanded={langDropdownOpen}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{currentLang.flag} {currentLang.label}</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${langDropdownOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {langDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-full mt-2 right-0 w-44 glass rounded-2xl border border-white/10 overflow-hidden shadow-2xl z-50"
                  >
                    {PUBLIC_LANGS.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => { setLang(l.code); setLangDropdownOpen(false); }}
                        className={`w-full flex items-center gap-2.5 px-4 py-3 text-sm transition-colors text-left ${lang === l.code ? "text-white bg-primary/15" : "text-white/70 hover:text-white hover:bg-white/5"}`}
                      >
                        <span>{l.flag}</span>
                        <span>{l.label}</span>
                        {lang === l.code && <Check className="w-3.5 h-3.5 text-primary ml-auto" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <a href="/latex/">
              <Button variant="ghost" className="text-white/80 hover:text-white hover:bg-white/5 rounded-full px-4 gap-1.5">
                <FileCode2 className="w-4 h-4" aria-hidden />
                LaTeX Editor
              </Button>
            </a>

            <a href="/clarity/">
              <Button variant="ghost" className="text-white/80 hover:text-white hover:bg-white/5 rounded-full px-4 gap-1.5">
                <Sparkles className="w-4 h-4" aria-hidden />
                Noversa CalmFlow
              </Button>
            </a>

            {user ? (
              <Link href="/chat">
                <Button className="rounded-full font-semibold px-6 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-lg shadow-primary/20">
                  {tr.openChat} <ArrowRight className="ml-2 w-4 h-4" aria-hidden />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" className="text-white/80 hover:text-white hover:bg-white/5 rounded-full px-4">
                    {tr.login}
                  </Button>
                </Link>
                <Link href="/register">
                  <Button className="rounded-full font-semibold px-6 bg-white text-black hover:bg-white/90 shadow-[0_0_20px_rgba(255,255,255,0.15)]">
                    {tr.getStarted}
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" aria-hidden /> : <Menu className="w-6 h-6" aria-hidden />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="md:hidden overflow-hidden border-t border-white/5 bg-background/95 backdrop-blur-xl"
            >
              <div className="px-4 py-4 flex flex-col gap-1">
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    onClick={() => scrollToSection(link.id)}
                    className="w-full text-left px-4 py-3 rounded-xl text-base font-medium text-white/80 hover:text-white hover:bg-white/5 transition-all focus:outline-none"
                  >
                    {link.label}
                  </button>
                ))}
                <div className="pt-2 border-t border-white/5 mt-2">
                  <p className="px-4 py-1 text-xs text-white/30 font-semibold uppercase tracking-widest">{tr.language}</p>
                  <div className="flex flex-wrap gap-2 px-4 py-2">
                    {PUBLIC_LANGS.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => setLang(l.code)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${lang === l.code ? "bg-primary/20 border-primary/40 text-primary" : "border-white/10 text-white/60 hover:text-white hover:border-white/20"}`}
                      >
                        {l.flag} {l.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-white/5 mt-2 flex flex-col gap-2">
                  {user ? (
                    <Link href="/chat" onClick={() => setMobileMenuOpen(false)}>
                      <Button className="w-full rounded-xl bg-gradient-to-r from-primary to-accent font-semibold">{tr.openChat}</Button>
                    </Link>
                  ) : (
                    <>
                      <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="ghost" className="w-full rounded-xl text-white/80 hover:bg-white/5">{tr.login}</Button>
                      </Link>
                      <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                        <Button className="w-full rounded-xl bg-white text-black hover:bg-white/90 font-semibold">{tr.getStartedFree}</Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* ── HERO ── */}
      <HeroParallaxSection user={user} heroInput={heroInput} setHeroInput={setHeroInput} heroInputRef={heroInputRef} handleHeroKeyDown={handleHeroKeyDown} handleHeroSubmit={handleHeroSubmit} lang={lang} />

      {/* ── TRUSTED BY MARQUEE ── */}
      <section className="py-12 border-y border-white/5 bg-white/[0.015] overflow-hidden" aria-label="Trusted by">
        <FadeInSection className="text-center mb-6 px-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/25">{tr.trustedBy}</p>
        </FadeInSection>
        <div className="space-y-3">
          <MarqueeRow logos={MARQUEE_LOGOS} direction="left" />
          <MarqueeRow logos={[...MARQUEE_LOGOS].reverse()} direction="right" />
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <section className="py-16 border-b border-white/5" aria-label="Key statistics">
        <div className="max-w-5xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[tr.stats.documents, tr.stats.tools, tr.stats.uptime, tr.stats.avgProcessing].map((label, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, duration: 0.5 }}
              >
                <div className="text-3xl md:text-4xl font-display font-bold text-white mb-1">{STATS_VALUES[i]}</div>
                <div className="text-sm text-muted-foreground">{label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── AI DEMO SECTION ── */}
      <AiDemoSection lang={lang} />

      {/* ── FEATURES (alternating layout) ── */}
      <section id="features" className="py-24 px-4 scroll-mt-20 bg-white/[0.02] border-y border-white/5" aria-labelledby="features-heading">
        <div className="max-w-6xl mx-auto">
          <FadeInSection className="text-center mb-20">
            <h2 id="features-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.featuresHeading.split(". ")[0]}. <span className="text-gradient">{tr.featuresHeading.split(". ")[1]}</span>
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {tr.featuresSub}
            </p>
          </FadeInSection>

          <div className="space-y-24">
            {tr.features.map((f, i) => {
              const meta = FEATURES_META[i];
              const isEven = i % 2 === 0;
              return (
                <div key={i} className={`flex flex-col ${isEven ? "lg:flex-row" : "lg:flex-row-reverse"} gap-12 lg:gap-20 items-center`}>
                  <FadeInSection className="flex-1" direction={isEven ? "left" : "right"}>
                    <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${meta.gradient} flex items-center justify-center mb-6`}>
                      <meta.icon className={`w-8 h-8 ${meta.iconColor}`} aria-hidden />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-display font-bold text-white mb-4">{f.title}</h3>
                    <p className="text-muted-foreground text-lg leading-relaxed mb-6">{f.desc}</p>
                    <ul className="space-y-3">
                      {f.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-3 text-sm text-white/70">
                          <CheckCircle2 className={`w-4 h-4 ${meta.iconColor} flex-shrink-0`} aria-hidden />
                          {b}
                        </li>
                      ))}
                    </ul>
                  </FadeInSection>

                  <FadeInSection className="flex-1" direction={isEven ? "right" : "left"} delay={0.1}>
                    <div className={`relative glass rounded-3xl p-8 border-white/10 h-52 flex items-center justify-center overflow-hidden bg-gradient-to-br ${meta.gradient}`}>
                      <div className="absolute inset-0 opacity-20">
                        <div className="absolute top-4 right-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
                        <div className="absolute bottom-4 left-4 w-16 h-16 rounded-full bg-white/10 blur-xl" />
                      </div>
                      <div className="w-24 h-24 rounded-3xl bg-white/10 flex items-center justify-center">
                        <meta.icon className={`w-12 h-12 ${meta.iconColor}`} aria-hidden />
                      </div>
                    </div>
                  </FadeInSection>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── EXTRA FEATURES GRID ── */}
      <section className="py-24 px-4 bg-white/[0.015]" aria-labelledby="extra-features-heading">
        <div className="max-w-6xl mx-auto">
          <FadeInSection className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-medium mb-5">
              <Sparkles className="w-4 h-4" /> {tr.extraBadge}
            </div>
            <h2 id="extra-features-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.extraHeading.includes(",") ? (
                <>{tr.extraHeading.split(",")[0]}, <span className="text-gradient">{tr.extraHeading.split(",")[1]}</span></>
              ) : tr.extraHeading}
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {tr.extraSub}
            </p>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tr.extraFeatures.map((feat, i) => {
              const meta = EXTRA_FEATURES_META[i];
              return (
                <FadeInSection key={i} delay={i * 0.06}>
                  <div className="group glass p-7 rounded-3xl h-full border border-white/8 hover:border-white/15 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-primary/10 transition-all duration-300 relative overflow-hidden">
                    <div className={`absolute inset-0 bg-gradient-to-br ${meta.color} opacity-0 group-hover:opacity-[0.04] transition-opacity duration-300 rounded-3xl`} />
                    <div className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${meta.color} flex items-center justify-center mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <meta.icon className="w-6 h-6 text-white" aria-hidden />
                    </div>
                    <h3 className="relative text-lg font-bold text-white mb-3">{feat.title}</h3>
                    <p className="relative text-sm text-muted-foreground leading-relaxed">{feat.desc}</p>
                  </div>
                </FadeInSection>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── BEFORE / AFTER COMPRESSION DEMO ── */}
      <section className="py-20 px-4 border-y border-white/5" aria-label="Compression comparison">
        <div className="max-w-4xl mx-auto">
          <FadeInSection className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-display font-bold text-white mb-3">
              {tr.compressHeading.split(" ").slice(0, -1).join(" ")} <span className="text-gradient">{tr.compressHeading.split(" ").slice(-1)[0]}</span>
            </h2>
            <p className="text-muted-foreground text-lg">{tr.compressSub}</p>
          </FadeInSection>
          <FadeInSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="glass rounded-3xl p-6 border border-white/8 border-red-500/10">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-xs font-semibold text-white/40 uppercase tracking-widest">{tr.before}</span>
                </div>
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-12 h-14 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-6 h-6 text-red-400" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">report_2026.pdf</p>
                    <p className="text-red-400 font-bold text-2xl mt-0.5">18.4 MB</p>
                  </div>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full w-full bg-gradient-to-r from-red-500 to-orange-500 rounded-full" />
                </div>
                <p className="text-xs text-white/30 mt-2">{tr.originalSize}</p>
              </div>
              <div className="glass rounded-3xl p-6 border border-emerald-500/20 relative overflow-hidden">
                <div className="absolute -top-8 -right-8 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl" />
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-xs font-semibold text-white/40 uppercase tracking-widest">{tr.after}</span>
                  <span className="ml-auto px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">−74%</span>
                </div>
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-12 h-14 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-sm">report_2026.pdf</p>
                    <p className="text-emerald-400 font-bold text-2xl mt-0.5">4.8 MB</p>
                  </div>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full w-[26%] bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" />
                </div>
                <p className="text-xs text-white/30 mt-2">{tr.aiCompressed}</p>
              </div>
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ── COMPARISON TABLE ── */}
      <section className="py-24 px-4" aria-labelledby="comparison-heading">
        <div className="max-w-4xl mx-auto">
          <FadeInSection className="text-center mb-16">
            <h2 id="comparison-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.comparisonHeading.split("Noversa AI")[0]}<span className="text-gradient">Noversa AI</span>
            </h2>
            <p className="text-muted-foreground text-lg">{tr.comparisonSub}</p>
          </FadeInSection>

          <FadeInSection>
            <div className="glass rounded-3xl overflow-hidden border-white/10">
              <div className="grid grid-cols-3 border-b border-white/10">
                <div className="p-5 text-sm text-white/40 font-semibold uppercase tracking-widest"></div>
                <div className="p-5 text-center border-l border-white/5">
                  <div className="flex items-center justify-center gap-2 text-white/50 font-semibold">
                    <XCircle className="w-4 h-4 text-red-400" /> {tr.traditionalTools}
                  </div>
                </div>
                <div className="p-5 text-center border-l border-white/5 bg-primary/5">
                  <div className="flex items-center justify-center gap-2 text-primary font-semibold">
                    <Sparkles className="w-4 h-4" /> Noversa AI
                  </div>
                </div>
              </div>

              {tr.comparisonRows.map((row, i) => (
                <motion.div
                  key={i}
                  className={`grid grid-cols-3 border-b border-white/5 last:border-0 ${i % 2 === 0 ? "" : "bg-white/[0.02]"}`}
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07 }}
                >
                  <div className="p-5 text-sm font-medium text-white/70">{row.label}</div>
                  <div className="p-5 text-center border-l border-white/5 text-sm text-red-400/80">
                    <div className="flex items-center justify-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" aria-hidden />
                      {row.old}
                    </div>
                  </div>
                  <div className="p-5 text-center border-l border-white/5 bg-primary/5 text-sm text-emerald-400 font-medium">
                    <div className="flex items-center justify-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" aria-hidden />
                      {row.neu}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ── HOW IT WORKS (vertical timeline) ── */}
      <div className="bg-white/[0.02] border-y border-white/5">
        <VerticalTimeline
          lang={lang}
          onTryNow={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            setTimeout(() => heroInputRef.current?.focus(), 600);
          }}
        />
      </div>

      {/* ── USE CASES ── */}
      <section className="py-24 px-4" aria-labelledby="usecases-heading">
        <div className="max-w-6xl mx-auto">
          <FadeInSection className="text-center mb-16">
            <h2 id="usecases-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.usecasesHeading.split(" ").slice(0, -1).join(" ")} <span className="text-gradient">{tr.usecasesHeading.split(" ").slice(-1)[0]}</span>
            </h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              {tr.usecasesSub}
            </p>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {tr.useCases.map((uc, i) => {
              const meta = USE_CASES_META[i];
              return (
                <FadeInSection key={i} delay={i * 0.08}>
                  <div className="glass p-7 rounded-3xl h-full hover:-translate-y-1.5 hover:shadow-xl hover:shadow-primary/10 hover:border-white/15 transition-all duration-300 group">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${meta.color} flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300 opacity-90`}>
                      <meta.icon className="w-6 h-6 text-white" aria-hidden />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-3">{uc.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{uc.desc}</p>
                  </div>
                </FadeInSection>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CATEGORIES ── */}
      <section id="categories" className="py-24 px-4 scroll-mt-20 relative overflow-hidden" aria-labelledby="categories-heading">
        <div className="max-w-6xl mx-auto relative">
          <FadeInSection className="text-center mb-14">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 backdrop-blur-sm mb-5">
              <Layers className="w-3.5 h-3.5" aria-hidden /> {tr.categoriesBadge}
            </span>
            <h2 id="categories-heading" className="text-3xl md:text-5xl font-bold text-white tracking-tight mb-4">
              {tr.categoriesHeading}
            </h2>
            <p className="text-white/60 max-w-2xl mx-auto text-base md:text-lg">{tr.categoriesSub}</p>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tr.categories.map((cat, i) => {
              const meta = CATEGORIES_META[i] ?? CATEGORIES_META[0];
              const Icon = meta.icon;
              return (
                <FadeInSection key={cat.name} delay={i * 0.05}>
                  <div className="group relative h-full p-6 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-white/20 hover:bg-white/[0.05] transition-all overflow-hidden">
                    <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${meta.gradient} opacity-10 group-hover:opacity-20 blur-2xl transition-opacity`} aria-hidden />
                    <div className={`relative inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${meta.gradient} mb-4 shadow-lg`}>
                      <Icon className="w-6 h-6 text-white" aria-hidden />
                    </div>
                    <h3 className="relative text-lg font-bold text-white mb-2">{cat.name}</h3>
                    <p className="relative text-sm text-white/60 leading-relaxed">{cat.desc}</p>
                  </div>
                </FadeInSection>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FORMATS STRIP ── */}
      <section id="formats" className="py-16 px-4 scroll-mt-20 bg-white/[0.02] border-y border-white/5" aria-labelledby="formats-heading">
        <div className="max-w-5xl mx-auto">
          <FadeInSection className="text-center mb-8">
            <h2 id="formats-heading" className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
              {tr.formatsHeading}
            </h2>
            <p className="text-white/60 text-sm md:text-base">{tr.formatsSub}</p>
          </FadeInSection>

          <FadeInSection>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {FORMATS_META.map((fmt) => {
                const Icon = fmt.icon;
                return (
                  <div
                    key={fmt.label}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.04] border border-white/10 hover:border-white/20 hover:bg-white/[0.06] transition-all"
                  >
                    <Icon className={`w-4 h-4 ${fmt.color}`} aria-hidden />
                    <span className="text-sm font-medium text-white/80">{fmt.label}</span>
                  </div>
                );
              })}
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ── TOOLS ── */}
      <section id="tools" className="py-24 px-4 scroll-mt-20 bg-white/[0.02] border-y border-white/5 relative overflow-hidden" aria-labelledby="tools-heading">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" aria-hidden />
        <div className="max-w-6xl mx-auto relative">
          <FadeInSection className="text-center mb-12">
            <h2 id="tools-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.toolsHeading}
            </h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              {tr.toolsSub}
            </p>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {visibleTools.map((tool, i) => (
                <motion.div
                  key={tool.name}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.04, duration: 0.35 }}
                >
                  <div className="glass p-6 rounded-2xl group hover:-translate-y-1 transition-all duration-300 cursor-default relative overflow-hidden border-white/8 hover:border-primary/30 hover:shadow-[0_0_20px_rgba(99,102,241,0.15)]">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 to-accent/0 group-hover:from-primary/5 group-hover:to-accent/5 transition-all duration-300 rounded-2xl" />
                    <div className={`w-10 h-10 rounded-xl ${tool.bg} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                      <tool.icon className={`w-5 h-5 ${tool.color}`} aria-hidden />
                    </div>
                    <h3 className="text-base font-bold text-white mb-1.5">{tool.name}</h3>
                    <p className="text-sm text-muted-foreground">{tool.desc}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <FadeInSection className="text-center mt-10">
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setShowAllTools((v) => !v)}
              className="rounded-full h-12 px-8 text-white/70 hover:text-white hover:bg-white/5 border border-white/10 hover:border-white/20 transition-all"
            >
              {showAllTools ? tr.toolsShowFewer : tr.toolsShowAll.replace("{n}", String(localizedTools.length))}
              <ArrowRight className={`ml-2 w-4 h-4 transition-transform duration-300 ${showAllTools ? "rotate-90" : ""}`} aria-hidden />
            </Button>
          </FadeInSection>
        </div>
      </section>

      {/* ── PRODUCTS SHOWCASE ── */}
      <ProductsShowcaseSection lang={lang} />

      {/* ── TESTIMONIALS (infinite marquee) ── */}
      <TestimonialsMarquee lang={lang} />

      {/* ── PRICING ── */}
      <section id="pricing" className="py-28 px-4 scroll-mt-20 relative overflow-hidden" aria-labelledby="pricing-heading">
        {/* bg glows */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[500px] bg-primary/5 rounded-full blur-[140px]" />
          <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-amber-500/3 rounded-full blur-[100px]" />
        </div>

        <div className="max-w-7xl mx-auto relative">
          <FadeInSection className="text-center mb-14">
            <h2 id="pricing-heading" className="text-3xl md:text-5xl font-display font-bold text-white mb-4">
              {tr.pricingHeading}
            </h2>
            <p className="text-muted-foreground text-lg mb-8">{tr.pricingSub}</p>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/5 border border-white/10">
              <button
                onClick={() => setBillingYearly(false)}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${!billingYearly ? "bg-white text-black shadow-md" : "text-white/60 hover:text-white"}`}
              >
                {tr.monthly}
              </button>
              <button
                onClick={() => setBillingYearly(true)}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 ${billingYearly ? "bg-white text-black shadow-md" : "text-white/60 hover:text-white"}`}
              >
                {tr.yearly}
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-bold leading-none">
                  SAVE 22%
                </span>
              </button>
            </div>
          </FadeInSection>

          {/* 4-plan grid: 3 regular + 1 ultimate */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {tr.plans.map((plan, i) => {
              const PLAN_PRICES = [[9, 7, 84], [9, 7, 84], [12, 9, 108], [29, 22, 264]] as const;
              const PLAN_ICONS = [MessageSquare, Sigma, Brain, Crown];
              const PLAN_COLORS = [
                { check: "text-primary",      border: "border-primary/15",     badgeBg: "bg-primary/10 border-primary/20 text-primary",       btn: "bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-primary/25",      glow: "bg-primary/10" },
                { check: "text-emerald-400",  border: "border-emerald-500/15", badgeBg: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400", btn: "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-500/90 hover:to-teal-500/90 shadow-emerald-500/25", glow: "bg-emerald-500/10" },
                { check: "text-violet-400",   border: "border-violet-500/15",  badgeBg: "bg-violet-500/10 border-violet-500/20 text-violet-400",  btn: "bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-500/90 hover:to-purple-500/90 shadow-violet-500/25",  glow: "bg-violet-500/10" },
                { check: "text-amber-400",    border: "border-amber-500/40",   badgeBg: "bg-amber-500/15 border-amber-500/30 text-amber-400",     btn: "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-500/90 hover:to-orange-500/90 shadow-amber-500/30",    glow: "bg-amber-500/15" },
              ];

              const isUltimate = i === 3;
              const [monthlyPrice, yearlyPrice, yearlyTotal] = PLAN_PRICES[i];
              const c = PLAN_COLORS[i];
              const PlanIcon = PLAN_ICONS[i];
              const badge = plan.badge;

              return (
                <FadeInSection key={i} delay={i * 0.09}>
                  <motion.div
                    whileHover={{ y: -5 }}
                    transition={{ type: "spring", stiffness: 300, damping: 22 }}
                    className={`relative glass rounded-3xl p-7 h-full flex flex-col overflow-hidden border transition-all duration-300 ${c.border} ${isUltimate ? "shadow-2xl shadow-amber-500/10" : "hover:border-white/20"}`}
                  >
                    {/* glow blob */}
                    {isUltimate && (
                      <>
                        <div className="absolute -top-16 -right-16 w-56 h-56 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" aria-hidden />
                        <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-orange-500/8 rounded-full blur-2xl pointer-events-none" aria-hidden />
                      </>
                    )}

                    {/* badge */}
                    {badge && (
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold mb-4 self-start ${c.badgeBg}`}>
                        <Crown className="w-3 h-3" aria-hidden /> {badge}
                      </div>
                    )}

                    <div className="relative z-10 flex flex-col h-full">
                      {/* icon + name */}
                      <div className={`w-11 h-11 rounded-xl ${c.glow} border border-white/10 flex items-center justify-center mb-4`}>
                        <PlanIcon className={`w-5 h-5 ${c.check}`} aria-hidden />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
                      <p className="text-muted-foreground text-sm mb-5">{plan.desc}</p>

                      {/* price */}
                      <div className="flex items-end gap-1.5 mb-1">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={`${i}-${billingYearly ? "y" : "m"}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                            className={`text-4xl font-display font-bold ${isUltimate ? "text-amber-400" : "text-white"}`}
                          >
                            ${billingYearly ? yearlyPrice : monthlyPrice}
                          </motion.span>
                        </AnimatePresence>
                        <span className="text-muted-foreground mb-1.5 text-sm">{tr.perMonth}</span>
                      </div>
                      {billingYearly ? (
                        <p className="text-xs text-emerald-400 mb-5">${yearlyTotal} {tr.billedAnnually}</p>
                      ) : (
                        <div className="mb-5" />
                      )}

                      {/* CTA button */}
                      <Link href={user ? "/chat" : "/register"}>
                        <Button
                          size="lg"
                          className={`relative w-full rounded-2xl h-11 font-semibold mb-7 group text-white shadow-lg transition-all ${c.btn}`}
                        >
                          {user ? tr.openChat : tr.getPlan.replace("{plan}", plan.name)}
                          <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
                        </Button>
                      </Link>

                      {/* features */}
                      <ul className="space-y-2.5 flex-1">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-sm text-white/75">
                            <div className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${c.glow} border border-white/10`}>
                              <Check className={`w-2.5 h-2.5 ${c.check}`} aria-hidden />
                            </div>
                            {feat}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                </FadeInSection>
              );
            })}
          </div>

          <FadeInSection className="text-center mt-10">
            <p className="text-sm text-muted-foreground">
              {tr.trialNote.split(".")[0]}. <span className="text-white font-medium">{tr.trialNote.split(".")[1]?.trim()}</span>
            </p>
          </FadeInSection>
        </div>
      </section>

      {/* ── FOOTER CTA ── */}
      <section className="py-28 px-4 relative overflow-hidden" aria-label="Call to action">
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.18)_0%,transparent_70%)]" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/5 to-transparent" />
        </div>
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <FadeInSection>
            <h2 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold text-white mb-6 leading-tight">
              {tr.ctaHeading1}<br />
              <span className="text-gradient">{tr.ctaHeading2}</span>
            </h2>
            <p className="text-xl text-muted-foreground mb-10 max-w-xl mx-auto">
              {tr.ctaSub}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href={user ? "/chat" : "/register"}>
                <Button size="lg" className="rounded-full h-14 px-10 text-lg font-semibold bg-white text-black hover:bg-white/90 shadow-[0_0_40px_rgba(255,255,255,0.2)] w-full sm:w-auto group">
                  {user ? tr.goToChat : tr.startFree}
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" aria-hidden />
                </Button>
              </Link>
              <button
                onClick={() => scrollToSection("how-it-works")}
                className="rounded-full h-14 px-10 text-lg font-semibold text-white/80 hover:text-white border border-white/15 hover:border-white/30 hover:bg-white/5 transition-all w-full sm:w-auto"
              >
                {tr.seeHowItWorks}
              </button>
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/5 bg-white/[0.01] pt-16 pb-8 px-4 relative" role="contentinfo">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" aria-hidden />
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
            <div className="md:col-span-1">
              <button onClick={scrollToTop} className="flex items-center gap-2 mb-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg">
                <img src={`${import.meta.env.BASE_URL}images/noversa-logo.png`} alt="Noversa AI" className="h-8 w-auto" />
              </button>
              <p className="text-sm text-muted-foreground leading-relaxed mb-6">
                {tr.footerDesc}
              </p>
              <div className="flex gap-3">
                {[{ icon: Twitter, href: "https://twitter.com", label: "Twitter / X" }, { icon: Linkedin, href: "https://linkedin.com", label: "LinkedIn" }, { icon: Github, href: "https://github.com", label: "GitHub" }].map(({ icon: Icon, href, label }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                    className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-all">
                    <Icon className="w-4 h-4" aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            <nav aria-label="Product links">
              <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">{tr.footerProduct}</h3>
              <ul className="space-y-3">
                {[
                  { label: tr.footerLinks.features, id: "features" },
                  { label: tr.footerLinks.tools, id: "tools" },
                  { label: tr.footerLinks.howItWorks, id: "how-it-works" },
                  { label: tr.footerLinks.pricing, id: "pricing" },
                ].map((link) => (
                  <li key={link.id}>
                    <button onClick={() => scrollToSection(link.id)} className="text-sm text-muted-foreground hover:text-white transition-colors focus:outline-none">
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Company links">
              <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">{tr.footerCompany}</h3>
              <ul className="space-y-3">
                {[
                  { label: tr.footerLinks.about, href: "/about" },
                  { label: tr.footerLinks.blog, href: "/blog" },
                  { label: tr.footerLinks.careers, href: "/careers" },
                  { label: tr.footerLinks.contact, href: "/contact" },
                ].map(({ label, href }) => (
                  <li key={href}>
                    <Link href={href} className="text-sm text-muted-foreground hover:text-white transition-colors">{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Legal links">
              <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">{tr.footerLegal}</h3>
              <ul className="space-y-3">
                {[
                  { label: tr.footerLinks.privacy, href: "/privacy" },
                  { label: tr.footerLinks.terms, href: "/terms" },
                  { label: tr.footerLinks.cookies, href: "/cookies" },
                  { label: tr.footerLinks.gdpr, href: "/gdpr" },
                ].map(({ label, href }) => (
                  <li key={href}>
                    <Link href={href} className="text-sm text-muted-foreground hover:text-white transition-colors">{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="border-t border-white/5 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Noversa AI. {tr.copyright}</p>
            <p className="text-xs text-muted-foreground/60">{tr.builtWith}</p>
          </div>
        </div>
      </footer>

      {/* ── FLOATING CTA PILL (desktop only) ── */}
      <AnimatePresence>
        {showFloatingCta && !user && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed bottom-6 right-6 z-40 hidden md:block"
          >
            <Link href="/register">
              <Button className="rounded-full px-6 h-12 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 font-semibold shadow-xl shadow-primary/40 hover:shadow-primary/60 hover:-translate-y-0.5 transition-all text-sm group">
                {tr.tryItFree} <ArrowRight className="ml-1.5 w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
              </Button>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── BACK TO TOP ── */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={scrollToTop}
            className={`fixed z-40 p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/10 text-white shadow-lg hover:-translate-y-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${!user && showFloatingCta ? "bottom-24 right-6 hidden md:block" : "bottom-6 right-6"} md:bottom-20 md:right-6`}
            aria-label="Back to top"
          >
            <ChevronUp className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── COOKIE CONSENT BANNER ── */}
      <AnimatePresence>
        {!cookieDismissed && (
          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            transition={{ duration: 0.4, delay: 2.5 }}
            className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-background/95 backdrop-blur-xl border-t border-white/10 shadow-2xl"
            role="dialog"
            aria-label="Cookie consent"
          >
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                {tr.cookieText}{" "}
                <Link href="/cookies" className="underline underline-offset-2 hover:text-white transition-colors">{tr.cookiePolicy}</Link>.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="ghost" size="sm" onClick={handleCookieManage} className="text-muted-foreground hover:text-white text-xs">{tr.manage}</Button>
                <Button size="sm" onClick={handleCookieAccept} className="rounded-full bg-white text-black hover:bg-white/90 font-semibold px-5 text-xs">{tr.acceptAll}</Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── AUTH MODAL ── */}
      <AnimatePresence>
        {showAuthModal && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowAuthModal(false)} aria-hidden />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-modal-title"
            >
              <div className="glass rounded-3xl p-8 max-w-sm w-full border border-white/10 shadow-2xl">
                <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center mx-auto mb-6">
                  <Sparkles className="w-7 h-7 text-primary" aria-hidden />
                </div>
                <h2 id="auth-modal-title" className="text-2xl font-display font-bold text-white text-center mb-2">{tr.authModalTitle}</h2>
                <p className="text-muted-foreground text-sm text-center mb-8">
                  {tr.authModalSub}
                  {heroInput && (
                    <span className="block mt-2 px-3 py-2 rounded-xl bg-white/5 border border-white/5 text-white/60 text-xs font-mono">
                      "{heroInput.length > 60 ? heroInput.slice(0, 60) + "…" : heroInput}"
                    </span>
                  )}
                </p>
                <div className="flex flex-col gap-3">
                  <Button onClick={goToRegister} className="w-full rounded-xl h-12 font-semibold bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90">
                    {tr.createAccount}
                  </Button>
                  <Button onClick={goToLogin} variant="ghost" className="w-full rounded-xl h-12 text-white/70 hover:text-white hover:bg-white/5">
                    {tr.haveAccount}
                  </Button>
                  <Button onClick={() => setShowAuthModal(false)} variant="ghost" className="w-full rounded-xl h-10 text-white/40 hover:text-white/60 hover:bg-transparent text-sm">
                    {tr.cancel}
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
