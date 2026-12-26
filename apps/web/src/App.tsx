
import { useEffect, useState, useCallback } from "react";
import "./index.css";

type Theme = "dark" | "light";

type Page =
  | "Dashboard"
  | "Generate Scripts"
  | "My Scripts"
  | "Preferences"
  | "Automation"
  | "Settings";

type Script = {
  id: number | string;
  niche: string;
  topic: string;
  title: string;
  content: string;
  description: string;
  hashtags: string;
  date: string;
};

type Preferences = {
  tone: string;
  language: string;
  platform: string;
  duration: string;
  instructions: string;
  avoid: string;
  futureDirection: string;
};

type Automation = {
  enabled: boolean;
  email: string;
  time: string;
  generateOnOpen: boolean;
};

const API_URL = "http://localhost:3000";
const DAILY_LIMIT = 3;

const niches = [
  "Football",
  "Fitness",
  "Business",
  "Technology",
  "AI",
  "Motivation",
  "Education",
  "Gaming",
  "Entertainment",
  "Finance",
  "Custom",
];

const readStorage = <T,>(key: string, fallback: T): T => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
};

function App() {
  const today = new Date().toLocaleDateString("en-CA");

  const [active, setActive] = useState<Page>("Dashboard");

  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("theme") === "light" ? "light" : "dark"
  );

  const [scripts, setScripts] = useState<Script[]>(() =>
    readStorage("scriptify-scripts", [])
  );

  const [scriptsLoading, setScriptsLoading] = useState(false);
  const [scriptsError, setScriptsError] = useState("");

  const [selectedNiches, setSelectedNiches] = useState<string[]>(() =>
    readStorage("scriptify-niches", ["Football"])
  );

  const [preferences, setPreferences] = useState<Preferences>(() =>
    readStorage("scriptify-preferences", {
      tone: "Dramatic storytelling",
      language: "English",
      platform: "YouTube Shorts",
      duration: "60 seconds",
      instructions: "",
      avoid: "",
      futureDirection: "",
    })
  );

  const [automation, setAutomation] = useState<Automation>(() =>
    readStorage("scriptify-automation", {
      enabled: false,
      email: "",
      time: "09:00",
      generateOnOpen: true,
    })
  );

  // Daily generation usage is separate from saved scripts.
  const [generationUsage, setGenerationUsage] = useState(() => {
    const saved = readStorage("scriptify-generation-usage", {
      date: today,
      count: 0,
    });

    return {
      date: today,
      count: saved.date === today ? saved.count : 0,
    };
  });

  const generationsUsedToday = generationUsage.count;
  const remaining = Math.max(0, DAILY_LIMIT - generationsUsedToday);

  const [topic, setTopic] = useState("");
  const [customContext, setCustomContext] = useState("");

  // No niche is automatically selected in the generator.
  const [generatorNiche, setGeneratorNiche] = useState("");

  const [generating, setGenerating] = useState(false);
  const [automationLoading, setAutomationLoading] = useState(false);

  const [automationJob, setAutomationJob] = useState<any>(null);
  const [automationError, setAutomationError] = useState("");

  const [selectedScript, setSelectedScript] =
    useState<Script | null>(null);

  const [notice, setNotice] = useState("");

  const [referenceUrl, setReferenceUrl] = useState("");
  const [referenceInstructions, setReferenceInstructions] =
    useState("");

  // STORAGE

  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("scriptify-scripts", JSON.stringify(scripts));
  }, [scripts]);

  useEffect(() => {
    localStorage.setItem("scriptify-niches", JSON.stringify(selectedNiches));
  }, [selectedNiches]);

  useEffect(() => {
    localStorage.setItem(
      "scriptify-preferences",
      JSON.stringify(preferences)
    );
  }, [preferences]);

  useEffect(() => {
    localStorage.setItem(
      "scriptify-automation",
      JSON.stringify(automation)
    );
  }, [automation]);

  // Save the daily generation counter.
  useEffect(() => {
    localStorage.setItem(
      "scriptify-generation-usage",
      JSON.stringify(generationUsage)
    );
  }, [generationUsage]);

  // Reset the counter if the date changes while the app is open.
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentDate = new Date().toLocaleDateString("en-CA");

      setGenerationUsage(prev => {
        if (prev.date !== currentDate) {
          return {
            date: currentDate,
            count: 0,
          };
        }

        return prev;
      });
    }, 30000);

    return () => window.clearInterval(interval);
  }, []);

  // NORMALIZE BACKEND DATA

  const normalizeScript = (item: any, index: number): Script => ({
    id: item.id ?? item._id ?? `${Date.now()}-${index}`,
    niche: item.category || item.niche || "General",
    topic: item.topic || "",
    title: item.title || "Untitled Script",
    content: item.script || item.content || "",
    description: item.description || "",
    hashtags: Array.isArray(item.hashtags)
      ? item.hashtags.join(" ")
      : item.hashtags || "",
    date: item.createdAt
      ? new Date(item.createdAt).toLocaleDateString("en-CA")
      : item.date || today,
  });

  // FETCH SAVED SCRIPTS

  const fetchSavedScripts = useCallback(async () => {
    setScriptsLoading(true);
    setScriptsError("");

    try {
      const response = await fetch(
        `${API_URL}/api/automation/scripts`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to fetch saved scripts."
        );
      }

      const items = Array.isArray(result.scripts)
        ? result.scripts
        : Array.isArray(result.data)
          ? result.data
          : result.data?.scripts || [];

      setScripts(items.map(normalizeScript));
    } catch (error) {
      console.error("Fetch scripts error:", error);

      setScriptsError(
        error instanceof Error
          ? error.message
          : "Could not load scripts."
      );
    } finally {
      setScriptsLoading(false);
    }
  }, []);

  // NAVIGATION

  const menu: Page[] = [
    "Dashboard",
    "Generate Scripts",
    "My Scripts",
    "Preferences",
    "Automation",
    "Settings",
  ];

  const icons: Record<Page, string> = {
    Dashboard: "⌂",
    "Generate Scripts": "✦",
    "My Scripts": "▤",
    Preferences: "⚙",
    Automation: "◷",
    Settings: "☰",
  };

  useEffect(() => {
    if (active === "My Scripts") {
      fetchSavedScripts();
    }
  }, [active, fetchSavedScripts]);

  const toggleNiche = (niche: string) => {
    setSelectedNiches(prev =>
      prev.includes(niche)
        ? prev.filter(item => item !== niche)
        : [...prev, niche]
    );
  };

  const updatePreference = (
    key: keyof Preferences,
    value: string
  ) => {
    setPreferences(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  // GENERATE FIVE SCRIPTS

  const generateScript = async () => {
    if (generating) return;

    if (!generatorNiche) {
      setNotice("Please select a niche first.");
      return;
    }

    if (!topic.trim()) {
      setNotice("Please enter a topic first.");
      return;
    }

    const currentDate = new Date().toLocaleDateString("en-CA");

    const currentUsage =
      generationUsage.date === currentDate
        ? generationUsage.count
        : 0;

    if (currentUsage >= DAILY_LIMIT) {
      setNotice(
        "You've used all 3 free generation batches today. Come back tomorrow."
      );
      return;
    }

    setGenerating(true);
    setNotice("");

    try {
      const response = await fetch(
        `${API_URL}/api/agents/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topic: topic.trim(),
            category: generatorNiche,
            tone: preferences.tone,
            duration: preferences.duration,
            language: preferences.language,
            platform: preferences.platform,
            context: customContext,
            referenceUrl,
            referenceInstructions,
            preferences: {
              instructions: preferences.instructions,
              avoid: preferences.avoid,
              futureDirection: preferences.futureDirection,
            },
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Script generation failed."
        );
      }

      const generatedItems = result.data?.scripts;

      if (
        !Array.isArray(generatedItems) ||
        generatedItems.length !== 5
      ) {
        throw new Error(
          "The API did not return exactly five scripts."
        );
      }

      const newScripts: Script[] = generatedItems.map(
        (item: any, index: number) =>
          normalizeScript(
            {
              ...item,
              category: item.category || generatorNiche,
              topic: item.topic || topic.trim(),
              createdAt: item.createdAt || new Date().toISOString(),
            },
            index
          )
      );

      setScripts(prev => [
        ...newScripts,
        ...prev.filter(old =>
          !newScripts.some(
            fresh => String(fresh.id) === String(old.id)
          )
        ),
      ]);

      // Count one batch only after successful generation.
      setGenerationUsage({
        date: currentDate,
        count: currentUsage + 1,
      });

      setSelectedScript(null);
      setTopic("");
      setCustomContext("");
      setReferenceUrl("");
      setReferenceInstructions("");

      setNotice(
        `Five ${generatorNiche} scripts generated successfully! ${DAILY_LIMIT - currentUsage - 1} free batches remaining today.`
      );

      setActive("My Scripts");

    } catch (error) {
      console.error("Generation error:", error);

      setNotice(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setGenerating(false);
    }
  };

  // AUTOMATION

  const startAutomation = async () => {
    if (automationLoading) return;

    if (!selectedNiches.includes("Football")) {
      setNotice("Please select Football in your preferences.");
      return;
    }

    if (!automation.email.trim()) {
      setNotice("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(automation.email)) {
      setNotice("Please enter a valid email address.");
      return;
    }

    setAutomationLoading(true);
    setAutomationError("");
    setAutomationJob(null);
    setNotice("Starting football automation...");

    try {
      const response = await fetch(
        `${API_URL}/api/automation/start`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: automation.email,
            time: automation.time,
            category: "Football",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Could not start automation."
        );
      }

      const jobId = result.jobId;

      if (!jobId) {
        throw new Error("Automation did not return a job ID.");
      }

      while (true) {
        await new Promise(resolve => setTimeout(resolve, 2000));

        const statusResponse = await fetch(
          `${API_URL}/api/automation/status/${jobId}`
        );

        const statusResult = await statusResponse.json();

        if (!statusResponse.ok || !statusResult.success) {
          throw new Error("Could not retrieve automation status.");
        }

        const job = statusResult.data;
        setAutomationJob(job);

        if (job.status === "completed") {
          setNotice("Football scripts generated successfully!");
          await fetchSavedScripts();
          break;
        }

        if (job.status === "failed") {
          throw new Error(job.error || "Automation failed.");
        }
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Automation failed.";

      setAutomationError(message);
      setNotice(message);
    } finally {
      setAutomationLoading(false);
    }
  };

  // SCRIPT ACTIONS

  const deleteScript = (id: number | string) => {
    setScripts(prev =>
      prev.filter(script => script.id !== id)
    );

    if (selectedScript?.id === id) {
      setSelectedScript(null);
    }

    setNotice(
      "Removed from this browser. Backend deletion is not connected yet."
    );
  };

  const copyScript = async (script: Script) => {
    const text = `${script.title}

${script.content}

${script.description}

${script.hashtags}`;

    try {
      await navigator.clipboard.writeText(text);
      setNotice("Script copied to clipboard!");
    } catch {
      setNotice("Could not copy. Please copy manually.");
    }
  };

  // DASHBOARD

  const renderDashboard = () => (
    <>
      <div className="welcome">
        <div>
          <p className="eyebrow">YOUR AI CONTENT ASSISTANT</p>
          <h1>Good evening 👋</h1>
          <p>Ready to create something worth watching?</p>
        </div>

        <button
          className="primary-btn"
          onClick={() => setActive("Generate Scripts")}
        >
          + Generate Scripts
        </button>
      </div>

      <div className="stats">
        <div className="stat-card">
          <span>Total Scripts</span>
          <h2>{scripts.length}</h2>
          <small>Saved scripts</small>
        </div>

        <div className="stat-card">
          <span>Today's Scripts</span>
          <h2>{scripts.filter(s => s.date === today).length}</h2>
          <small>Generated today</small>
        </div>

        <div className="stat-card">
          <span>Free Batches Remaining</span>
          <h2>{remaining}/{DAILY_LIMIT}</h2>
          <small>Five scripts per batch</small>
        </div>
      </div>

      <div className="section-heading">
        <div>
          <h2>Your Content Niches</h2>
          <p>Topics your AI assistant should focus on.</p>
        </div>

        <button
          className="text-btn"
          onClick={() => setActive("Preferences")}
        >
          Edit →
        </button>
      </div>

      <div className="niche-list">
        {selectedNiches.length ? (
          selectedNiches.map(niche => (
            <span className="niche-tag" key={niche}>{niche}</span>
          ))
        ) : (
          <p>No niches selected.</p>
        )}
      </div>

      <div className="section-heading">
        <div>
          <h2>Daily Automation</h2>
          <p>Receive fresh scripts in your inbox.</p>
        </div>

        <span className={automation.enabled ? "active-status" : "inactive"}>
          {automation.enabled ? "Active" : "Not configured"}
        </span>
      </div>

      <div className="automation-card">
        <div className="automation-icon">✦</div>

        <div className="automation-info">
          <h3>Your daily content engine</h3>
          <p>
            Set your niche, email and delivery time to plan your daily content.
          </p>

          <button
            className="secondary-btn"
            onClick={() => setActive("Automation")}
          >
            Configure automation →
          </button>
        </div>
      </div>

      <div className="section-heading recent">
        <div>
          <h2>Recent Scripts</h2>
          <p>Your latest generated content.</p>
        </div>

        <button
          className="text-btn"
          onClick={() => setActive("My Scripts")}
        >
          View all →
        </button>
      </div>

      {scripts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">▤</div>
          <h3>No scripts yet</h3>
          <p>Your generated scripts will appear here.</p>
        </div>
      ) : (
        <div className="script-list">
          {scripts.slice(0, 3).map(script => (
            <div className="script-card" key={script.id}>
              <div>
                <span className="niche-tag">{script.niche}</span>
                <h3>{script.title}</h3>
                <small>{script.date}</small>
              </div>

              <button
                className="secondary-btn"
                onClick={() => {
                  setSelectedScript(script);
                  setActive("My Scripts");
                }}
              >
                View script →
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );

  // GENERATOR

  const renderGenerator = () => (
    <>
      <div className="page-intro">
        <p className="eyebrow">CREATE SOMETHING GREAT</p>
        <h1>Script Generator ✦</h1>
        <p>Tell Scriptify what you want to create.</p>
      </div>

      <div className="stats">
        <div className="stat-card">
          <span>Daily Free Limit</span>
          <h2>{DAILY_LIMIT} Batches</h2>
          <small>Five scripts per batch</small>
        </div>

        <div className="stat-card">
          <span>Used Today</span>
          <h2>{generationsUsedToday}/{DAILY_LIMIT}</h2>
          <small>Generation batches used</small>
        </div>

        <div className="stat-card">
          <span>Remaining</span>
          <h2>{remaining}</h2>
          <small>Free batches available today</small>
        </div>
      </div>

      <div className="form-card">
        <label>Choose your niche</label>

        <div className="niche-list">
          {niches.map(niche => (
            <button
              type="button"
              key={niche}
              className={`niche-option ${
                generatorNiche === niche ? "selected" : ""
              }`}
              onClick={() => setGeneratorNiche(niche)}
            >
              {niche}
            </button>
          ))}
        </div>

        {!generatorNiche && (
          <p className="reference-hint">
            Select a niche before generating scripts.
          </p>
        )}

        <label htmlFor="topic">Topic or idea</label>

        <input
          id="topic"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="Example: How Ronaldo silenced Camp Nou..."
        />

        <label htmlFor="context">What should this script cover?</label>

        <textarea
          id="context"
          value={customContext}
          onChange={e => setCustomContext(e.target.value)}
          placeholder="Give the AI specific context, important moments, facts, or your desired storyline..."
        />

        <div className="form-grid">
          <div>
            <label>Platform</label>
            <select
              value={preferences.platform}
              onChange={e => updatePreference("platform", e.target.value)}
            >
              <option>YouTube Shorts</option>
              <option>Instagram Reels</option>
              <option>TikTok</option>
              <option>YouTube Long Form</option>
            </select>
          </div>

          <div>
            <label>Duration</label>
            <select
              value={preferences.duration}
              onChange={e => updatePreference("duration", e.target.value)}
            >
              <option>30 seconds</option>
              <option>45 seconds</option>
              <option>60 seconds</option>
              <option>90 seconds</option>
              <option>3 minutes</option>
            </select>
          </div>

          <div>
            <label>Tone</label>
            <select
              value={preferences.tone}
              onChange={e => updatePreference("tone", e.target.value)}
            >
              <option>Dramatic storytelling</option>
              <option>Educational</option>
              <option>Funny and entertaining</option>
              <option>Documentary</option>
              <option>Controversial</option>
              <option>Inspirational</option>
            </select>
          </div>

          <div>
            <label>Language</label>
            <select
              value={preferences.language}
              onChange={e => updatePreference("language", e.target.value)}
            >
              <option>English</option>
              <option>Nepali</option>
              <option>Hindi</option>
              <option>Spanish</option>
            </select>
          </div>
        </div>

        <div className="form-card reference-card">
          <div className="reference-heading">
            <div>
              <span className="eyebrow">CONTENT INSPIRATION</span>
              <h3>YouTube Reference Video</h3>
              <p>
                Share a video whose storytelling, pacing, or style you want to use as inspiration.
              </p>
            </div>

            <div className="youtube-icon">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
              </svg>
            </div>
          </div>

          <label htmlFor="referenceUrl">YouTube video link</label>

          <input
            id="referenceUrl"
            type="url"
            placeholder="https://www.youtube.com/watch?v=..."
            value={referenceUrl}
            onChange={e => setReferenceUrl(e.target.value)}
          />

          <label htmlFor="referenceInstructions">
            What should we take from this video? (Optional)
          </label>

          <textarea
            id="referenceInstructions"
            rows={3}
            placeholder="Example: Follow the dramatic storytelling, powerful hook, and fast-paced narration. Create a completely original script."
            value={referenceInstructions}
            onChange={e => setReferenceInstructions(e.target.value)}
          />

          <p className="reference-hint">
            Use the reference for inspiration, not to copy the original script.
          </p>
        </div>

        <div className="generation-footer">
          <span>
            {remaining > 0
              ? `${remaining} of ${DAILY_LIMIT} free batches remaining today.`
              : "Your daily free generation limit has been reached."}
          </span>

          <button
            type="button"
            className="primary-btn"
            disabled={
              generating ||
              !generatorNiche ||
              !topic.trim() ||
              remaining <= 0
            }
            onClick={generateScript}
          >
            {generating
              ? "Creating 5 scripts..."
              : remaining <= 0
                ? "Daily Limit Reached"
                : `✦ Generate 5 Scripts (${remaining} left)`}
          </button>
        </div>
      </div>
    </>
  );

  // MY SCRIPTS

  const renderScripts = () => (
    <>
      <div className="page-intro">
        <h1>My Scripts</h1>
        <p>All your saved content in one place.</p>

        <button
          className="secondary-btn"
          onClick={fetchSavedScripts}
          disabled={scriptsLoading}
        >
          {scriptsLoading ? "Refreshing..." : "↻ Refresh Scripts"}
        </button>
      </div>

      {scriptsError && (
        <div className="notice">
          {scriptsError}
          <button onClick={fetchSavedScripts}>Retry</button>
        </div>
      )}

      {scriptsLoading ? (
        <div className="empty-state">
          <h3>Loading your scripts...</h3>
        </div>
      ) : selectedScript ? (
        <div className="form-card">
          <button
            className="text-btn"
            onClick={() => setSelectedScript(null)}
          >
            ← Back to scripts
          </button>

          <span className="niche-tag">{selectedScript.niche}</span>
          <h2>{selectedScript.title}</h2>
          <p>{selectedScript.date}</p>

          <h3>Script</h3>
          <pre className="script-content">{selectedScript.content}</pre>

          <h3>Description</h3>
          <p>{selectedScript.description}</p>

          <h3>Hashtags</h3>
          <p>{selectedScript.hashtags}</p>

          <div className="action-row">
            <button
              className="primary-btn"
              onClick={() => copyScript(selectedScript)}
            >
              Copy script
            </button>

            <button
              className="secondary-btn"
              onClick={() => deleteScript(selectedScript.id)}
            >
              Delete
            </button>
          </div>
        </div>
      ) : scripts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">▤</div>
          <h3>No scripts saved yet</h3>
          <p>Start generating your first script.</p>

          <button
            className="primary-btn"
            onClick={() => setActive("Generate Scripts")}
          >
            Generate now
          </button>
        </div>
      ) : (
        <div className="script-list">
          {scripts.map(script => (
            <div className="script-card" key={script.id}>
              <div>
                <span className="niche-tag">{script.niche}</span>
                <h3>{script.title}</h3>
                <small>{script.date}</small>
              </div>

              <div className="action-row">
                <button
                  className="secondary-btn"
                  onClick={() => setSelectedScript(script)}
                >
                  Open
                </button>

                <button
                  className="secondary-btn"
                  onClick={() => deleteScript(script.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  // PREFERENCES

  const renderPreferences = () => (
    <>
      <div className="page-intro">
        <h1>Content Preferences</h1>
        <p>Teach Scriptify what kind of content you want.</p>
      </div>

      <div className="form-card">
        <label>Your niches (select multiple)</label>

        <div className="niche-list">
          {niches.map(niche => (
            <button
              type="button"
              key={niche}
              className={`niche-option ${
                selectedNiches.includes(niche) ? "selected" : ""
              }`}
              onClick={() => toggleNiche(niche)}
            >
              {niche}
            </button>
          ))}
        </div>

        <label>What kind of scripts do you like?</label>

        <textarea
          value={preferences.instructions}
          onChange={e => updatePreference("instructions", e.target.value)}
          placeholder="Example: I want emotional stories, strong hooks and dramatic endings..."
        />

        <label>What should Scriptify avoid?</label>

        <textarea
          value={preferences.avoid}
          onChange={e => updatePreference("avoid", e.target.value)}
          placeholder="Example: Avoid repeated topics and boring introductions..."
        />

        <label>What should the next scripts focus on?</label>

        <textarea
          value={preferences.futureDirection}
          onChange={e => updatePreference("futureDirection", e.target.value)}
          placeholder="Give directions for upcoming scripts..."
        />

        <button
          className="primary-btn"
          onClick={() => setNotice("Your preferences have been saved.")}
        >
          Save Preferences
        </button>
      </div>
    </>
  );

  // AUTOMATION

 
  // AUTOMATION

  const renderAutomation = () => (
    <div className="automation-page">

      {/* Page heading */}
      <div className="page-intro automation-intro">
        <div>
          <p className="eyebrow">INTELLIGENT CONTENT WORKFLOW</p>
          <h1>Automation Center ✦</h1>
          <p>
            Let Scriptify research football topics, generate scripts,
            save your content and deliver it to your inbox.
          </p>
        </div>

        <div className={`automation-status-pill ${automation.enabled ? "is-enabled" : ""}`}>
          <span className="status-dot"></span>
          {automation.enabled ? "Schedule preference enabled" : "Schedule preference off"}
        </div>
      </div>

      {/* Overview */}
      <div className="automation-overview">
        <div className="automation-overview-content">
          <span className="automation-mini-label">YOUR AUTOMATION</span>
          <h2>Your daily content engine.</h2>
          <p>
            Fresh football content ideas and scripts, delivered through
            your configured email workflow.
          </p>

          <div className="automation-overview-tags">
            <span>⚽ Football</span>
            <span>✦ AI Generated</span>
            <span>✉ Email Delivery</span>
          </div>
        </div>

        <div className="automation-overview-icon">
          <span>✦</span>
          <div className="orbit orbit-one"></div>
          <div className="orbit orbit-two"></div>
        </div>
      </div>

      {/* Main grid */}
      <div className="automation-layout">

        {/* Left: Configuration */}
        <div className="automation-main-column">

          <div className="automation-panel">
            <div className="automation-panel-heading">
              <div className="automation-heading-icon">✉</div>
              <div>
                <h3>Email delivery</h3>
                <p>Where should Scriptify send your scripts?</p>
              </div>
            </div>

            <label htmlFor="automationEmail">Delivery email address</label>

            <input
              id="automationEmail"
              type="email"
              value={automation.email}
              onChange={e =>
                setAutomation(prev => ({
                  ...prev,
                  email: e.target.value,
                }))
              }
              placeholder="you@example.com"
            />

            <p className="automation-field-hint">
              Your generated scripts will be sent to this address.
            </p>
          </div>

          <div className="automation-panel">
            <div className="automation-panel-heading">
              <div className="automation-heading-icon">◷</div>
              <div>
                <h3>Delivery schedule</h3>
                <p>Choose your preferred daily delivery time.</p>
              </div>
            </div>

            <label htmlFor="automationTime">Preferred time</label>

            <input
              id="automationTime"
              type="time"
              value={automation.time}
              onChange={e =>
                setAutomation(prev => ({
                  ...prev,
                  time: e.target.value,
                }))
              }
            />

            <div className="automation-time-info">
              <span>◷</span>
              <p>
                Your selected time: <strong>{automation.time}</strong>
              </p>
            </div>

            <div className="automation-schedule-toggle">
              <div>
                <strong>Daily schedule preference</strong>
                <p>Save your preferred daily automation setting.</p>
              </div>

              <label className="automation-switch">
                <input
                  type="checkbox"
                  checked={automation.enabled}
                  onChange={e =>
                    setAutomation(prev => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                />
                <span className="automation-slider"></span>
              </label>
            </div>

            <p className="automation-disclaimer">
              Scheduling is a saved preference for now. Automatic daily
              execution requires a backend scheduler.
            </p>
          </div>

        </div>

        {/* Right: Workflow */}
        <div className="automation-side-column">

          <div className="automation-panel workflow-panel">
            <div className="automation-panel-heading">
              <div className="automation-heading-icon">✦</div>
              <div>
                <h3>Workflow overview</h3>
                <p>What happens when you run automation?</p>
              </div>
            </div>

            <div className="workflow-steps">
              <div className="workflow-step">
                <div className="workflow-step-number">01</div>
                <div>
                  <strong>Research topics</strong>
                  <p>Discover football content ideas.</p>
                </div>
              </div>

              <div className="workflow-connector"></div>

              <div className="workflow-step">
                <div className="workflow-step-number">02</div>
                <div>
                  <strong>Generate scripts</strong>
                  <p>Create three football scripts.</p>
                </div>
              </div>

              <div className="workflow-connector"></div>

              <div className="workflow-step">
                <div className="workflow-step-number">03</div>
                <div>
                  <strong>Save your content</strong>
                  <p>Store generated scripts in My Scripts.</p>
                </div>
              </div>

              <div className="workflow-connector"></div>

              <div className="workflow-step">
                <div className="workflow-step-number">04</div>
                <div>
                  <strong>Email delivery</strong>
                  <p>Send the generated content to your inbox.</p>
                </div>
              </div>
            </div>

            <div className="workflow-footer">
              <span>⚽ Football automation</span>
              <strong>3 Scripts / Run</strong>
            </div>
          </div>

          <div className="automation-run-card">
            <div className="run-card-top">
              <div>
                <span className="automation-mini-label">READY WHEN YOU ARE</span>
                <h3>Run your workflow</h3>
              </div>
              <span className="run-lightning">⚡</span>
            </div>

            <p>
              Start the research and script generation process whenever
              you need fresh content.
            </p>

            <button
              className="automation-run-button"
              onClick={startAutomation}
              disabled={automationLoading}
            >
              {automationLoading ? (
                <>
                  <span className="automation-button-spinner"></span>
                  Running workflow...
                </>
              ) : (
                <>⚡ Run Automation Now</>
              )}
            </button>

            <div className="run-card-note">
              <span>ⓘ</span>
              <span>This starts the workflow immediately, not at your selected time.</span>
            </div>
          </div>

        </div>
      </div>

      {/* Execution status */}
      {(automationLoading || automationJob || automationError) && (
        <div className="automation-panel automation-execution">
          <div className="automation-execution-header">
            <div>
              <span className="automation-mini-label">LIVE EXECUTION</span>
              <h3>Automation activity</h3>
            </div>

            <span className={`execution-badge ${
              automationJob?.status === "completed"
                ? "execution-success"
                : automationError
                  ? "execution-failed"
                  : "execution-running"
            }`}>
              {automationJob?.status === "completed"
                ? "Completed"
                : automationError
                  ? "Failed"
                  : "Processing"}
            </span>
          </div>

          {automationJob && (
            <>
              <div className="execution-progress-info">
                <span>{automationJob.message || "Processing your content..."}</span>
                <strong>{automationJob.progress || 0}%</strong>
              </div>

              <div className="execution-progress-track">
                <div
                  className="execution-progress-fill"
                  style={{
                    width: `${Math.min(100, Math.max(0, Number(automationJob.progress) || 0))}%`,
                  }}
                ></div>
              </div>
            </>
          )}

          {automationLoading && !automationJob && (
            <p className="execution-waiting">
              Connecting to your automation workflow...
            </p>
          )}

          {automationError && (
            <div className="execution-error">
              <span>!</span>
              {automationError}
            </div>
          )}

          {automationJob?.status === "completed" && !automationError && (
            <div className="execution-success-message">
              <span>✓</span>
              Your automation workflow completed successfully.
            </div>
          )}
        </div>
      )}

    </div>
  );


  // SETTINGS

  const renderSettings = () => (
    <>
      <div className="page-intro">
        <h1>Settings</h1>
        <p>Manage your Scriptify experience.</p>
      </div>

      <div className="form-card">
        <h3>Appearance</h3>
        <p>Choose how Scriptify looks.</p>

        <button
          className="secondary-btn"
          onClick={() =>
            setTheme(prev => prev === "dark" ? "light" : "dark")
          }
        >
          Switch to {theme === "dark" ? "Light" : "Dark"} mode
        </button>

        <hr />

        <h3>Account</h3>
        <p>Current plan: Free</p>

        <hr />

        <h3>Local data</h3>
        <p>Your settings and cached scripts are stored in this browser.</p>

        <button
          className="secondary-btn"
          onClick={() => {
            if (window.confirm("Delete all your local scripts?")) {
              setScripts([]);
              setSelectedScript(null);
              setNotice("Local scripts cleared.");
            }
          }}
        >
          Clear local scripts
        </button>

        <hr />

        <h3>Generation usage</h3>
        <p>
          {generationsUsedToday} of {DAILY_LIMIT} free batches used today.
        </p>
        <p>{remaining} free batches remaining.</p>
      </div>
    </>
  );

  // MAIN UI

  return (
    <div className={`app ${theme}`}>
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-icon">S</span>
          <span>Scriptify</span>
        </div>

        <p className="menu-label">WORKSPACE</p>

        <nav>
          {menu.map(item => (
            <button
              type="button"
              key={item}
              className={`nav-item ${active === item ? "active" : ""}`}
              onClick={() => {
                setActive(item);
                setSelectedScript(null);
              }}
            >
              {icons[item]} <span>{item}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="avatar">U</div>
          <div>
            <strong>Your Account</strong>
            <small>Free Plan</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace /</span>
            <strong>{active}</strong>
          </div>

          <div className="top-actions">
            <button
              className="theme-toggle"
              onClick={() =>
                setTheme(prev => prev === "dark" ? "light" : "dark")
              }
            >
              {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
            </button>

            <span className="status">
              <i />
              {automation.enabled ? "Automation enabled" : "Automation inactive"}
            </span>

            <button className="profile">U</button>
          </div>
        </header>

        <section className="content">
          {notice && (
            <div className="notice">
              <span>{notice}</span>
              <button onClick={() => setNotice("")}>×</button>
            </div>
          )}

          {active === "Dashboard" && renderDashboard()}
          {active === "Generate Scripts" && renderGenerator()}
          {active === "My Scripts" && renderScripts()}
          {active === "Preferences" && renderPreferences()}
          {active === "Automation" && renderAutomation()}
          {active === "Settings" && renderSettings()}
        </section>
      </main>
    </div>
  );
}

export default App;
