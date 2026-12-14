// Small wrapper around social-related backend endpoints
import { API_BASE_URL } from "../ApiConfig.js";

const BASE = `${API_BASE_URL}/AHFULsocial`;

async function safeJson(res) {
  try {
    return await res.json();
  } catch (e) {
    return null;
  }
}

export async function getPendingForCurrentUser() {
  try {
    const res = await fetch(`${BASE}/pending`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("getPendingForCurrentUser error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function getFriendsForCurrentUser() {
  try {
    const res = await fetch(`${BASE}/user`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("getFriendsForCurrentUser error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function createFriendRequest(email) {
  try {
    const res = await fetch(`${BASE}/request`, {
      method: "POST",
      credentials: "include",
      mode: "cors",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("createFriendRequest error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function acceptFriendRequest(friendshipId) {
  try {
    const res = await fetch(`${BASE}/accept/${friendshipId}`, {
      method: "PUT",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("acceptFriendRequest error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function deleteFriendship(friendshipId) {
  try {
    const res = await fetch(`${BASE}/delete/${friendshipId}`, {
      method: "DELETE",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("deleteFriendship error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function getSharedWorkouts() {
  try {
    const res = await fetch(`${BASE}/shared-workouts`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data: Array.isArray(data) ? data : [] };
  } catch (err) {
    console.error("getSharedWorkouts error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function getPublicWallPosts() {
  try {
    const res = await fetch(`${BASE}/wall-posts/public`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data: Array.isArray(data) ? data : [] };
  } catch (err) {
    console.error("getPublicWallPosts error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function getConversations() {
  try {
    const res = await fetch(`${BASE}/conversations`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data: Array.isArray(data) ? data : [] };
  } catch (err) {
    console.error("getConversations error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function getConversationMessages(conversationId, since = null) {
  try {
    const query = since !== null && since !== undefined ? `?since=${encodeURIComponent(since)}` : "";
    const res = await fetch(`${BASE}/conversations/${encodeURIComponent(conversationId)}${query}`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("getConversationMessages error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function createWallPost({ notes, isPublic, sharedToUserEmail }) {
  try {
    const res = await fetch(`${BASE}/wall-posts`, {
      method: "POST",
      credentials: "include",
      mode: "cors",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        notes,
        is_public: Boolean(isPublic),
        shared_to_user_email: isPublic ? null : sharedToUserEmail,
      }),
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("createWallPost error:", err);
    return { error: err.message || "Network error" };
  }
}

export async function deleteWallPost(postId) {
  try {
    const res = await fetch(`${BASE}/wall-posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
      credentials: "include",
      mode: "cors",
      headers: { Accept: "application/json" },
    });
    const data = await safeJson(res);
    if (!res.ok) return { error: (data && data.error) || `Server ${res.status}` };
    return { success: true, data };
  } catch (err) {
    console.error("deleteWallPost error:", err);
    return { error: err.message || "Network error" };
  }
}

export default {
  getPendingForCurrentUser,
  getFriendsForCurrentUser,
  createFriendRequest,
  acceptFriendRequest,
  deleteFriendship,
  getSharedWorkouts,
  getPublicWallPosts,
  getConversations,
  getConversationMessages,
  createWallPost,
  deleteWallPost,
};
