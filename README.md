# InterviewX AI

AI-powered personal technical and behavioral interview coach featuring voice interaction, adaptive Gemini questioning, structured answer evaluation, session history, and performance analytics.

## Features

- **Adaptive Live Interviews**: Dynamic opening, follow-up, and difficulty-adjusted questions powered by Google Gemini (`@google/genai`).
- **Voice & Text Interaction**: Built-in Web Speech recognition and speech synthesis alongside text input and an animated voice orb.
- **Structured Answer Evaluation**: Scores across Technical Accuracy, Conceptual Understanding, Communication, and Completeness (`0–10`), plus strengths, misconceptions, missing concepts, actionable tips, and an ideal interview-ready answer.
- **Session History & Analytics**: Track completed interviews, score trends over time, strong areas, and focus areas.
- **Flexible Persistence**: Uses MongoDB via Mongoose when `MONGODB_URI` is configured, and automatically falls back to a local JSON store (`backend/data/interviews.json`, or `/tmp/interviewx-ai-data/interviews.json` on Vercel) when omitted.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Axios
- **Backend**: Express, Node.js (`tsx`), Mongoose, `@google/genai`

## Local Setup

### Prerequisites

- Node.js `>= 20.0.0`
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
- *(Optional)* MongoDB Atlas or local MongoDB connection string

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your `GEMINI_API_KEY`:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | — | Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Gemini model ID |
| `MONGODB_URI` | No | `""` | MongoDB connection string (falls back to local JSON if empty) |
| `PORT` | No | `3000` | HTTP server port |
| `NODE_ENV` | No | `development` | Set to `production` in production deployments |
| `APP_URL` | No | `http://localhost:3000` | Public application URL |

### 3. Run in Development

```bash
npm run dev
```

The app and API will be served together at `http://localhost:3000`.

### 4. Production Build & Run

```bash
npm run lint
npm run build
npm start
```

## API Endpoints

- `GET /api/health` — Server health, active Gemini model, and database mode
- `POST /api/interview/start` — Start a new interview session
- `POST /api/interview/question` — Generate an additional question
- `POST /api/interview/evaluate` — Evaluate a candidate answer
- `POST /api/interview/next` — Advance to the next or follow-up question (or skip)
- `POST /api/interview/end` — Finalize session metrics and mark completed
- `GET /api/interview/history` — List interview summaries (supports `category` and `difficulty` query filters)
- `GET /api/interview/:id` — Retrieve full session details
- `GET /api/analytics` — Aggregate performance metrics and trends

## Deployment

### Option 1: Render (Recommended for Full-Stack Node + Persistent Server)

This repository includes a [`render.yaml`](render.yaml) Blueprint:

1. Push this repository to GitHub.
2. Go to [Render](https://dashboard.render.com/) -> **New** -> **Blueprint** and connect your GitHub repository.
3. Set the `GEMINI_API_KEY` (and optionally `MONGODB_URI` for persistent storage across redeploys) in Render's environment variables.

### Option 2: Vercel

This repository includes [`vercel.json`](vercel.json) and [`api/index.ts`](api/index.ts):

1. Push this repository to GitHub.
2. Import the project into [Vercel](https://vercel.com/new).
3. Add `GEMINI_API_KEY` (and `MONGODB_URI`, strongly recommended for serverless persistence) in **Project Settings -> Environment Variables**.
4. Deploy.

### Option 3: Docker (Railway, Fly.io, Google Cloud Run, VPS)

```bash
docker build -t interviewx-ai .
docker run -p 3000:3000 -e GEMINI_API_KEY=your_key_here interviewx-ai
```
