
const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000";

// Generate scripts
export async function generateScripts(data: {
  topic: string;
  category: string;
  tone: string;
  duration: string;
}) {
  const response = await fetch(`${API_URL}/api/agents/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Script generation failed");
  }

  return result;
}

// Get saved scripts
export async function getSavedScripts() {
  const response = await fetch(`${API_URL}/api/automation/scripts`);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not fetch scripts");
  }

  return result;
}

// Start automation
export async function startAutomation(email: string) {
  const response = await fetch(`${API_URL}/api/automation/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Automation failed to start");
  }

  return result;
}

// Check automation status
export async function getAutomationStatus(jobId: string) {
  const response = await fetch(
    `${API_URL}/api/automation/status/${jobId}`
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Could not fetch job status");
  }

  return result;
}
