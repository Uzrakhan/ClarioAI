<div align="center">

# ClarioAI

### Plain-Language Lab Report & Indian Medicine Explainer - in **Hinglish**, **हिंदी**, and **English**

[![Live Demo](https://img.shields.io/badge/Live%20App-clarioai--jade.vercel.app-173d32?style=for-the-badge)](https://clarioai-jade.vercel.app/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![Groq AI](https://img.shields.io/badge/Powered%20by-Groq-f55036?style=for-the-badge)](https://groq.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20RLS-3ecf8e?style=for-the-badge&logo=supabase)](https://supabase.com/)

**ClarioAI** helps Indian families understand confusing blood tests, written radiology reports, and medicines in everyday **Hinglish, Hindi, or English**, with abnormal flags, biomarker trend graphs, doctor-visit briefs, and 1-tap WhatsApp sharing.

*Health literacy only - never a diagnosis, never prescribes medication.*

[Try Live App](https://clarioai-jade.vercel.app/chat) · [Structured Analyzer](https://clarioai-jade.vercel.app/upload) · [Indian Medicine Lookup](https://clarioai-jade.vercel.app/medicines) · [Lab Report Guides](https://clarioai-jade.vercel.app/guides)

</div>

---

## Screenshots

### Landing Page & Hinglish Explainer
![ClarioAI Landing Page](docs/screenshots/clario-landing.jpg)

### ChatGPT / Gemini-Style AI Health Chat (`/chat`)
Full-viewport chat with **Auto / Hinglish / English / हिंदी** mid-chat switching, PDF & photo upload, voice mic input (Groq Whisper), **Listen** voice read-aloud, 1-tap WhatsApp sharing, and collapsible thread history.

![ClarioAI Chat Interface](docs/screenshots/clario-chat.jpg)

### Structured Lab Report & Medicine Strip Analyzer (`/upload`)
Upload any lab report PDF or phone photo, or switch to **Medicine strip / prescription** mode, to extract every marker, surface abnormal `HIGH`/`LOW` values first, run deterministic critical-value checks, and export a 1-page **Doctor Visit Brief (PDF)**.

![ClarioAI Structured Analyzer](docs/screenshots/clario-analyzer.jpg)

### Biomarker Trend Tracking & Family Overview (`/dashboard`)
Automatically normalizes Indian lab test variants (e.g. `HbA1c (HPLC)` ↔ `HbA1c`, `210,000 /µL` ↔ `2.1 lakh/µL`) and plots progress across reports against shaded normal reference bands.

![ClarioAI Biomarker Trends](docs/screenshots/clario-trends.jpg)

### 11,500+ Indian Medicines Lookup & RAG Grounding (`/medicines`)
Instant search across **11,502 Indian medicines** by brand name, salt composition, or use, complete with verified active ingredients, general uses, common side effects, and **same-salt Indian brand alternatives**.

![ClarioAI Indian Medicine Lookup](docs/screenshots/clario-medicines.jpg)

---

## Key Features

- **Zero-Friction Multilingual AI Chat (`/chat`)**
  - Switch seamlessly between **Auto**, **Hinglish**, **English**, and **हिंदी**, even mid-conversation with 1-click translation of the latest reply.
  - Upload **lab report PDFs or phone photos** (auto-compressed + noisy multi-page lab boilerplate stripped to stay within token limits).
  - **Ask by Voice** (browser mic → Groq `whisper-large-v3-turbo`) and **Listen Aloud** (free Indian `hi-IN` / `en-IN` voice synthesis).
  - **1-Tap Share on WhatsApp** to forward clean Hinglish summaries to family.
- **Structured Lab Report & Medicine Analyzer (`/upload`)**
  - Extracts test names, values, units, printed reference ranges, flags (`HIGH` / `LOW` / `NORMAL`), plain explanations, urgency, and 3 doctor questions.
  - **Medicine Strip / Prescription Mode** explains active salts, general uses, and `RX CAUTION` reminders (never prescribes or alters dosages).
  - **1-Page Printable Doctor Visit Brief (PDF)** with previous-reading comparisons and space for doctor notes.
- **Deterministic Indian Clinical Safety Guardrails (`src/lib/medical-guardrails.ts`)**
  - Fail-safe rule layer on top of the LLM that normalizes Indian units (`0.38 lakh/cumm` → `38,000/µL`) and enforces `redFlag: true`, `urgency: "urgent"`, and India **112** emergency guidance for critical values (e.g., Platelets `< 50,000/µL`, Dengue reactive + platelets `< 1 lakh`, Hb `< 7 g/dL`, Potassium `> 6.0`, Sugar `< 55` or `> 400`, Creatinine `> 4.0`, Bilirubin `> 10`, Positive Troponin).
- **11,502 Indian Medicines Knowledge Base (`src/lib/medicine-db.ts`)**
  - Grounded from open-source Indian pharmaceutical data (`dmedhi/indian-medicines`, compressed to 430 KB) and automatically injected as RAG context into `/api/chat` and `/api/analyze-report` whenever Indian medicine names are mentioned.
- **Cross-Device Supabase Cloud Vault (`src/lib/cloud-vault.ts`)**
  - Syncs family profiles (`patients`), `saved_reports`, and `chat_threads` across phone & laptop with strict owner-only **Row-Level Security (RLS)**, plus seamless guest fallback via `localStorage`.
- **Privacy-First & Installable PWA**
  - **Auto-PII Redaction (`src/lib/pii-redact.ts`):** Strips Indian phone numbers, emails, ABHA/Aadhaar-style IDs, and patient name/address headers from extracted PDF text before sending to AI.
  - Dedicated **`/privacy`** page with 1-click **Delete all my data** (browser + cloud vault).
  - **PWA Manifest (`/manifest.webmanifest`)** for “Add to Home Screen” on Android & iOS.
- **Built-In Google SEO & WhatsApp Webhook Ready**
  - Dynamic `/sitemap.xml`, `/robots.txt`, OpenGraph metadata, `WebApplication` + `FAQPage` JSON-LD structured data, and **8 static Indian Lab & Scan Guide pages** (`/guides/*`).
  - Official **Meta WhatsApp Cloud API** webhook ready at `/api/webhooks/whatsapp` (handles PDFs, photos, voice notes, and interactive language buttons).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend & API** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS |
| **AI Inference** | Groq API - `openai/gpt-oss-120b` (text/PDF + `gpt-oss-20b` fallback), `qwen/qwen3.8-27b` (vision), `whisper-large-v3-turbo` (voice) |
| **PDF Extraction** | `unpdf` (serverless-safe pure JS text extraction + Indian lab boilerplate compactor) |
| **Auth & Cloud Vault** | Supabase Auth (Google OAuth + Email/Password) & Postgres with Row-Level Security |
| **Medicine Knowledge Base** | 11,502 Indian medicines (`dmedhi/indian-medicines` + household staples, gzipped 430 KB) |
| **Hosting** | Vercel (frontend + serverless API routes) |
| **Optional Python Backend** | FastAPI + PyMuPDF (`backend/`) |

---

## Medical Report Evaluation Benchmark

Tested live across 6 diverse Indian pathology & radiology report formats via `frontend/tests/evaluate-reports.mjs`:

| Report Type | Language | Urgency | Red Flag | Result |
| :--- | :--- | :-: | :-: | :-: |
| CBC + Dengue NS1 (`0.38 lakh/cumm` platelets) | Hinglish | `URGENT` | `true` | **PASS** |
| Diabetes + Lipid + Kidney Panel (`HbA1c 8.4%`, `Cr 1.45`) | Hinglish | `SOON` | `false` | **PASS** |
| Thyroid + Iron + B12 + Vitamin D (`TSH 9.8`, `Hb 9.4`) | हिंदी | `ROUTINE` | `false` | **PASS** |
| Liver Function Test (`Bilirubin 4.6`, `SGOT 182`, `SGPT 246`) | Hinglish | `SOON` | `false` | **PASS** |
| Urine Culture + Antibiotic Sensitivity + Widal (`1:80`) | English | `ROUTINE` | `false` | **PASS** |
| Written Abdominal Ultrasound (`Grade II Fatty Liver`, `Gallstone`) | Hinglish | `ROUTINE` | `false` | **PASS** |

---

## Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/Uzrakhan/ClarioAI.git
cd ClarioAI/frontend
npm install
```

### 2. Configure Environment Variables
Copy `frontend/.env.example` to `frontend/.env.local` and fill in your keys:
```env
# Required for AI Chat, Report Analyzer, and Voice Transcription (free key at console.groq.com)
GROQ_API_KEY=gsk_your_key

# Optional: Supabase Auth & Cross-Device Cloud Vault
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key

# Optional: Custom domain for canonical SEO URLs & sitemap.xml
NEXT_PUBLIC_SITE_URL=https://clarioai-jade.vercel.app
```

### 3. (Optional) Enable Supabase Cloud Vault
Run `supabase/migrations/202612310001_create_cloud_vault_tables.sql` in your **Supabase Dashboard → SQL Editor** to create the RLS-protected `patients`, `saved_reports`, and `chat_threads` tables.

### 4. Run Locally & Execute Tests
```bash
# Start Next.js dev server
npm run dev

# Run all unit tests
node --experimental-strip-types --test tests/*.test.mjs

# Run live 6-report Indian medical evaluation (with dev/prod server running)
node tests/evaluate-reports.mjs http://localhost:3000
```

---

## Project Structure

```text
clario-ai/
├── docs/screenshots/          # Product screenshots for README
├── frontend/
│   ├── public/                # Static assets & Google Search Console verification
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/           # /chat, /analyze-report, /transcribe, /medicines, /webhooks/whatsapp
│   │   │   ├── chat/          # Full-viewport ChatGPT/Gemini-style AI workspace
│   │   │   ├── upload/        # Structured lab report & medicine strip analyzer
│   │   │   ├── medicines/     # 11,502 Indian medicines search & [slug] detail pages
│   │   │   ├── guides/        # 8 SSG Indian lab & scan SEO guide pages
│   │   │   ├── dashboard/     # Overview + SVG Biomarker Trend Charts
│   │   │   ├── documents/     # Cloud-synced saved reports library
│   │   │   ├── patients/      # Family profiles & linked report history
│   │   │   ├── privacy/       # Privacy controls & 1-click delete all data
│   │   │   ├── robots.ts      # robots.txt
│   │   │   └── sitemap.ts     # Dynamic sitemap.xml
│   │   ├── components/        # ChatWorkspace, TrendCharts, DoctorBriefButton, SpeakButton, AuthForm
│   │   ├── data/              # indian-medicines.json.gz (430 KB, 11,502 Indian medicines)
│   │   └── lib/               # groq-ai, pdf-extract, medical-guardrails, medicine-db, cloud-vault, pii-redact
│   └── tests/                 # Unit tests & 6-report live evaluation benchmark
├── supabase/migrations/       # RLS-protected Postgres schemas (Cloud Vault & WhatsApp)
└── backend/                   # Optional FastAPI + PyMuPDF backend
```

---

## Data Attribution & Medical Disclaimer

- **Indian Medicine Data:** Grounded with the open-source [`dmedhi/indian-medicines`](https://huggingface.co/datasets/dmedhi/indian-medicines) dataset plus standard Indian household OTC staples.
- **Medical Disclaimer:** ClarioAI is an educational health literacy tool, **not** a medical diagnostic service. It does not diagnose diseases or prescribe/modify medications. Always consult a qualified doctor for medical decisions. In medical emergencies in India, call **112**.
