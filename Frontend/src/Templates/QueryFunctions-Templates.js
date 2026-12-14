// ──  Template functions ─────────────────────────────────────────────────────────
import { API_BASE_URL } from "../ApiConfig.js";

export async function createTemplate(templateData) {
  try {
    const res = await fetch(
      `${API_BASE_URL}/AHFULtemplate/create`,
      {
        method: "POST",
        credentials: 'include',
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(templateData),
      },
    );
    const data = await res.json();

    if (!res.ok) {
      return { error: data.error || `Server returned ${res.status}` };
    }

    return { success: true, data };
  } catch (err) {
    console.error("createTemplate error:", err);
    const msg = err && err.message ? err.message : "Failed to create template";
    return { error: msg };
  }
}