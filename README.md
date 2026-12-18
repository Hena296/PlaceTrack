# PlaceTrack — Campus Recruitment & AI-Assisted Applicant Management

PlaceTrack is a React + Express + MongoDB campus recruitment application. This update preserves the existing student/recruiter registration, login, job posting, applying, and recruiter status workflow, and adds profiles, reusable resumes, applicant filtering/pagination, explainable AI-assisted matching, and optional email notifications.

## Stack
- React 18 + Vite
- Node.js + Express
- MongoDB Atlas + Mongoose
- JWT + bcrypt
- Multer for private resume uploads; PDF/DOCX text extraction
- Nodemailer for SMTP email notifications

## Features
- Student and recruiter registration/login; placement officer registration remains disabled by default.
- Student profile: department, graduation year, CGPA, skills, education, experience/projects, LinkedIn, GitHub, portfolio, and resume.
- Recruiter profile: company, designation, website, and bio.
- A student uploads a resume once in their profile. New applications automatically attach the current profile resume snapshot. Previous applications retain the resume version used at application time.
- Recruiters can search applicants, filter by status/minimum CGPA, and page through 25 candidates at a time (API maximum 100).
- Resume download is access-controlled: students can download their own resume; recruiters can download only resumes of candidates who applied to their own jobs.
- AI-assisted matching produces a 0–100 score, a recommendation, and reasons based on required skills, extracted resume text, CGPA, department, graduation year, and resume presence.
- Screening never silently rejects candidates or changes application status. Recruiters review recommendations and choose shortlist/reject/select. This keeps hiring decisions accountable and allows correction of imperfect resume parsing/matching.
- Status changes can send candidate emails. Recruiters can use “Send test email to my account” to verify SMTP. If SMTP is not configured, the backend reports that no email was sent; it never claims delivery.
- Role-aware PlaceTrack AI agent for students, recruiters and placement officers. It supports multi-turn chat and retrieves only role-authorized platform context (student profile/jobs/applications; recruiter-owned jobs and selected-job applicants; officer aggregate metrics).

## Local setup

### 1. Backend
```powershell
cd backend
npm install
Copy-Item .env.example .env
```
Set your own Atlas URI and a long random JWT secret in `backend/.env`. Do not commit `.env` or uploaded resumes.

```env
PORT=5000
MONGODB_URI=mongodb+srv://.../placetrack?retryWrites=true&w=majority
JWT_SECRET=use_a_long_random_secret
CLIENT_URL=http://localhost:5173
ALLOW_OFFICER_REGISTRATION=false
```

Optional email settings (Gmail users should use an App Password, not their normal account password):
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-sender@gmail.com
SMTP_PASS=your-app-password
MAIL_FROM=PlaceTrack <your-sender@gmail.com>
```

Run:
```powershell
npm run dev
```
Health check: `http://localhost:5000/api/health`.

### 2. Frontend (second terminal)
```powershell
cd frontend
npm install
npm run dev
```
Open the Vite URL (normally `http://localhost:5173`).

## Suggested test sequence
1. Configure one AI provider key in `backend/.env`, set `AI_PROVIDER`, restart the backend, and test the AI Assistant as each role. Without a provider key, the endpoint returns a clear configuration error rather than fabricated answers.
1. Register a student and complete the profile; upload a PDF/DOCX resume.
2. Register a recruiter, complete company profile, and create a job with required skills and eligibility criteria.
3. Log in as student and apply. Applications without a profile resume are blocked with an instruction to upload one.
4. Log in as recruiter, view applicants, try search/status/CGPA filters, and navigate pages.
5. Run **AI screen applicants**. Inspect match scores and reasons. Confirm statuses remain unchanged until recruiter action.
6. Change one candidate's status and provide an optional note (for example, interview details). Verify email delivery after SMTP is configured; without SMTP, the UI reports that delivery is not configured.
7. As a recruiter, use **Send test email to my account** in the profile section to verify SMTP before relying on candidate notifications.

## PlaceTrack AI agent configuration

The AI assistant is a real model-backed chat integration, not a static question bank. It supports three backend providers through a common adapter:

- Gemini: `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, optional `GEMINI_MODEL` (default `gemini-3.5-flash-lite`).
- OpenAI: `AI_PROVIDER=openai`, `OPENAI_API_KEY`, optional `OPENAI_MODEL` (default `gpt-4o-mini`).
- Anthropic: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL` (default `claude-sonnet-4-20250514`).

Set exactly the provider and key you intend to use in `backend/.env`. Keys must stay on the backend and must never be placed in `frontend/.env`, committed to Git, or pasted into chat. Restart the backend after changing provider settings. Provider usage may incur charges and is subject to the provider's rate limits and data policies. Student resume text is included in provider context only when the student asks about a resume/CV, ATS, job fit, skill gaps, profile or applications. The UI warns users that requests are processed by the configured provider.

The agent currently uses request/response chat (not token-by-token streaming). It can explain, coach, draft and analyze. Its read-only context tools are role-scoped. Recruiters must select one of their own job postings before asking it to analyze applicants. Candidate search context supports common natural-language filters such as application status, department, CGPA threshold and common technical skills. The agent cannot change application status, send emails, or edit records; those actions remain behind the existing authenticated UI workflows. It must not make final hiring decisions.

### AI agent routes
- Student: `/student/assistant`
- Recruiter: `/recruiter/assistant`
- Placement officer: `/officer/assistant`
- API: `POST /api/ai/chat` (JWT required; role-aware context; bounded conversation history and message size).

## AI screening: important limitation
The included screening is a deterministic, explainable matching baseline, not a trained model or an LLM. It is intentionally a decision-support feature, not an autonomous hiring/rejection system. Resume text extraction may fail for scanned/image-only PDFs; OCR is not included. Validate every recommendation and never use the score as the sole hiring criterion. For production scale, move screening to a Redis/BullMQ worker, process applicants in batches, and use managed object storage (S3/Cloudinary) instead of local disk.

## Data and deployment notes
- Existing MongoDB users/jobs/applications remain in place; new profile/resume fields are optional for older documents. New applications require a resume.
- Existing applications remain visible. Their `resumeSnapshot` may be empty because older records predate resume uploads.
- Local resume files are stored under `backend/private_uploads` by default (or `RESUME_STORAGE_DIR`) and are not publicly served. The download endpoint resolves the application snapshot and checks that the recruiter owns the job before returning the file. This local storage is not durable across many cloud hosts/redeployments; configure private object storage before production deployment.
- Add rate limiting, audit logs, email verification/password reset, malware scanning, object-storage lifecycle policies, automated tests, and a background queue before production use.

## Multi-page frontend (December 2026)

The frontend now uses React Router with role-specific page URLs and navigation:

- Student: `/student`, `/student/profile`, `/student/jobs`, `/student/applications`, `/student/resume`, `/student/ats`, `/student/assistant`
- Recruiter: `/recruiter`, `/recruiter/profile`, `/recruiter/jobs`, `/recruiter/assistant`
- Placement officer: `/officer`, `/officer/assistant`

Optional frontend local config: copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` if the backend is not at `http://localhost:5000/api`. Install frontend dependencies from `frontend/` with `npm install`, then run `npm run dev`. `react-router-dom` is a frontend dependency. When deploying the frontend as a static site, configure an SPA rewrite so unknown paths serve `/index.html` (for example, `/*` → `/index.html`, status 200).

The Resume Builder currently creates a profile-based printable draft (Print → Save as PDF); it is not an AI-written resume. The ATS Checker currently calculates transparent keyword coverage against a selected job's required skills; it is not an employer ATS simulation or hiring prediction. The Career Assistant now uses the configured Gemini, OpenAI or Anthropic model through the authenticated backend. AI provider credentials and usage costs are the deployer's responsibility.

### Resume and ATS improvements
- Student profile now stores a professional summary, specialization, achievements, certifications and coding-profile links in addition to education, skills and project experience.
- The resume builder previews those saved sections and lets students edit key sections before saving and printing.
- Print CSS isolates the resume preview on A4 paper. In the browser print dialog, disable **Headers and footers** to remove the browser date, URL and page numbering.
- ATS keyword coverage now reads the student's extracted uploaded-resume text (when PDF/DOCX extraction succeeds), profile skills and optional pasted text. Composite job skills such as `C++/Java/Python` and `frontend and backend` are split into individual terms, with common naming aliases.
- Older application records without a stored resume snapshot can fall back to the student's current resume. New applications continue to use immutable resume snapshots; this fallback is only for legacy records.


## Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for GitHub, MongoDB Atlas, Render backend/static frontend deployment, SPA rewrite, provider keys and persistent resume storage setup.
