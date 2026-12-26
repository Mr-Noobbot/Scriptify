
import { Hono } from "hono";
import OpenAI from "openai";
import nodemailer from "nodemailer";
import Parser from "rss-parser";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const automation = new Hono();

const ai = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

const parser = new Parser();

const MODEL = "openai/gpt-oss-120b";

const dataDirectory = path.resolve(process.cwd(), "data");
const scriptsFile = path.join(dataDirectory, "scripts.json");

type Script = {
  id: string;
  category: string;
  topic: string;
  title: string;
  script: string;
  description: string;
  hashtags: string[];
  sources: {
    title: string;
    url: string;
  }[];
  createdAt: string;
};

type Job = {
  id: string;
  status: "running" | "completed" | "failed";
  progress: number;
  message: string;
  scripts?: Script[];
  error?: string;
};

const jobs = new Map<string, Job>();

// -------------------------------------
// SAVE SCRIPTS
// -------------------------------------

async function saveScripts(scripts: Script[]) {
  await fs.mkdir(dataDirectory, { recursive: true });

  let existing: Script[] = [];

  try {
    const content = await fs.readFile(scriptsFile, "utf-8");
    existing = JSON.parse(content);

    if (!Array.isArray(existing)) {
      existing = [];
    }
  } catch (error: any) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  existing.push(...scripts);

  await fs.writeFile(
    scriptsFile,
    JSON.stringify(existing, null, 2),
    "utf-8"
  );
}

// -------------------------------------
// RESEARCH FOOTBALL NEWS
// -------------------------------------

async function researchFootball() {
  const feed = await parser.parseURL(
    "https://news.google.com/rss/search?q=football+soccer+when:2d&hl=en-US&gl=US&ceid=US:en"
  );

  const articles = (feed.items || [])
    .filter((item) => item.title && item.link)
    .slice(0, 25)
    .map((item) => ({
      title: item.title || "",
      link: item.link || "",
      published: item.pubDate || "",
      description: item.contentSnippet || "",
    }));

  if (articles.length < 3) {
    throw new Error("Not enough football stories found.");
  }

  return articles;
}

// -------------------------------------
// GENERATE THREE SCRIPTS
// -------------------------------------

async function generateScripts(
  articles: Awaited<ReturnType<typeof researchFootball>>
): Promise<Script[]> {
  const response = await ai.chat.completions.create({
    model: MODEL,
    temperature: 0.7,
    max_tokens: 7000,
    messages: [
      {
        role: "system",
        content: `
You are Scriptify, an expert football content researcher
and YouTube Shorts documentary scriptwriter.

Analyze the supplied football news and select exactly
three interesting, distinct stories.

IMPORTANT:
- Use only facts supported by the supplied research.
- Never invent football news, statistics, scores or quotes.
- Do not confuse rumors with confirmed events.
- Clearly identify rumors as rumors.
- Do not select duplicate stories.
- Prefer stories with strong storytelling potential.
- Use the supplied article links as research sources.
- Do not invent source URLs.

For each story create a 60-second YouTube Shorts script.

Writing requirements:
- Start with a powerful curiosity hook.
- Use dramatic storytelling.
- Write natural voiceover sentences.
- Keep the audience interested.
- Include relevant facts and context.
- End with a memorable conclusion.
- Avoid generic introductions.
- Target approximately 120-150 spoken words.

Return ONLY valid JSON:

{
  "scripts": [
    {
      "topic": "Story topic",
      "title": "YouTube Shorts title",
      "script": "Full voiceover",
      "description": "Video description",
      "hashtags": ["football", "soccer"],
      "sources": [
        {
          "title": "Source title",
          "url": "Source URL"
        }
      ]
    }
  ]
}

Return exactly three scripts.
        `,
      },
      {
        role: "user",
        content: JSON.stringify(articles),
      },
    ],
  });

  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new Error("AI returned an empty response.");
  }

  const cleaned = content
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  let parsed: any;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("AI returned invalid JSON. Please try again.");
  }

  if (
    !parsed ||
    !Array.isArray(parsed.scripts) ||
    parsed.scripts.length !== 3
  ) {
    throw new Error("AI must return exactly three scripts.");
  }

  const validScripts = parsed.scripts.map((item: any) => {
    if (
      typeof item.topic !== "string" ||
      typeof item.title !== "string" ||
      typeof item.script !== "string" ||
      typeof item.description !== "string"
    ) {
      throw new Error("AI returned an incomplete script.");
    }

    return {
      id: randomUUID(),
      category: "Football",
      topic: item.topic,
      title: item.title,
      script: item.script,
      description: item.description,
      hashtags: Array.isArray(item.hashtags)
        ? item.hashtags.filter(
            (tag: unknown): tag is string =>
              typeof tag === "string"
          )
        : [],
      sources: Array.isArray(item.sources)
        ? item.sources
            .filter(
              (source: any) =>
                typeof source?.title === "string" &&
                typeof source?.url === "string" &&
                /^https?:\/\//i.test(source.url)
            )
            .map((source: any) => ({
              title: source.title,
              url: source.url,
            }))
        : [],
      createdAt: new Date().toISOString(),
    };
  });

  return validScripts;
}

// -------------------------------------
// HTML SECURITY
// -------------------------------------

function escapeHtml(value: string) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

// -------------------------------------
// EMAIL SCRIPTS
// -------------------------------------

async function emailScripts(
  scripts: Script[],
  recipient: string
) {
  const { SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_USER || !SMTP_PASS) {
    throw new Error("Gmail SMTP configuration is missing.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  const html = scripts
    .map(
      (item, index) => `
      <div style="
        padding:24px;
        margin-bottom:24px;
        border:1px solid #ddd;
        border-radius:12px;
      ">
        <h2>Script ${index + 1}: ${escapeHtml(item.title)}</h2>

        <p>
          <strong>Topic:</strong>
          ${escapeHtml(item.topic)}
        </p>

        <h3>Voiceover Script</h3>

        <p style="white-space:pre-line;">
          ${escapeHtml(item.script)}
        </p>

        <h3>Description</h3>

        <p>${escapeHtml(item.description)}</p>

        <h3>Hashtags</h3>

        <p>
          ${item.hashtags.map(escapeHtml).join(" ")}
        </p>

        <h3>Research Sources</h3>

        ${
          item.sources.length
            ? item.sources
                .map(
                  (source) => `
                    <p>
                      <a href="${escapeHtml(source.url)}">
                        ${escapeHtml(source.title)}
                      </a>
                    </p>
                  `
                )
                .join("")
            : "<p>No sources provided.</p>"
        }
      </div>
    `
    )
    .join("");

  const info = await transporter.sendMail({
    from: `"Scriptify" <${SMTP_USER}>`,
    to: recipient,
    subject: "Your 3 Football Scripts - Scriptify",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:700px;margin:auto;">
        <h1>Your Football Scripts Are Ready!</h1>

        <p>
          Scriptify has researched and generated
          three football scripts for you.
        </p>

        ${html}

        <p>Generated by Scriptify.</p>
      </div>
    `,
  });

  return info.messageId;
}

// -------------------------------------
// AUTOMATION PIPELINE
// -------------------------------------

async function runAutomation(
  jobId: string,
  recipient: string
) {
  const job = jobs.get(jobId);

  if (!job) return;

  try {
    job.message = "Researching football news...";
    job.progress = 15;

    const articles = await researchFootball();

    job.message = "Analyzing and selecting three topics...";
    job.progress = 35;

    job.message = "Generating three scripts...";
    job.progress = 50;

    const scripts = await generateScripts(articles);

    job.message = "Saving scripts...";
    job.progress = 70;

    await saveScripts(scripts);

    job.message = "Sending scripts to your email...";
    job.progress = 90;

    await emailScripts(scripts, recipient);

    job.status = "completed";
    job.progress = 100;
    job.message =
      "Three scripts saved and emailed successfully!";
    job.scripts = scripts;

  } catch (error: any) {
    console.error("Automation failed:", error);

    job.status = "failed";
    job.progress = 0;
    job.message = "Automation failed.";
    job.error = error.message || "Unknown error";
  }
}

// -------------------------------------
// START AUTOMATION
// -------------------------------------

automation.post("/start", async (c) => {
  try {
    const body = await c.req.json();

    const email = String(body.email || "").trim();

    if (
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return c.json(
        {
          success: false,
          message: "Please provide a valid email address.",
        },
        400
      );
    }

    const jobId = randomUUID();

    jobs.set(jobId, {
      id: jobId,
      status: "running",
      progress: 0,
      message: "Starting football automation...",
    });

    void runAutomation(jobId, email);

    return c.json({
      success: true,
      message: "Football automation started!",
      jobId,
    });

  } catch (error) {
    console.error("Start automation error:", error);

    return c.json(
      {
        success: false,
        message: "Could not start automation.",
      },
      500
    );
  }
});

// -------------------------------------
// CHECK JOB STATUS
// -------------------------------------

automation.get("/status/:id", (c) => {
  const job = jobs.get(c.req.param("id"));

  if (!job) {
    return c.json(
      {
        success: false,
        message: "Job not found.",
      },
      404
    );
  }

  return c.json({
    success: true,
    data: job,
  });
});

// -------------------------------------
// GET SAVED SCRIPTS
// -------------------------------------

automation.get("/scripts", async (c) => {
  try {
    const content = await fs.readFile(
      scriptsFile,
      "utf-8"
    );

    const scripts = JSON.parse(content);

    return c.json({
      success: true,
      scripts: Array.isArray(scripts) ? scripts : [],
    });

  } catch (error: any) {
    if (error.code === "ENOENT") {
      return c.json({
        success: true,
        scripts: [],
      });
    }

    console.error("Read scripts error:", error);

    return c.json(
      {
        success: false,
        message: "Could not read saved scripts.",
      },
      500
    );
  }
});

export default automation;
