import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import "./SocialWall.css";
import {
  sendWallPost,
  removeWallPost,
  selectPublicPosts,
  selectSocialWallLoadingPublic,
  selectSocialWallSending,
  selectSocialWallError,
} from "./SocialWallSlice.js";

function formatTimestamp(ts) {
  if (!ts) return "";
  return new Date(ts * 1000).toLocaleString();
}

export function PublicWallTab() {
  const dispatch = useDispatch();
  const publicPosts = useSelector(selectPublicPosts);
  const loadingPublic = useSelector(selectSocialWallLoadingPublic);
  const sending = useSelector(selectSocialWallSending);
  const sliceError = useSelector(selectSocialWallError);

  const [postNotes, setPostNotes] = useState("");
  const [localError, setLocalError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleCreatePublicPost = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmed = postNotes.trim();
    if (!trimmed) {
      setLocalError("Please enter a public post message.");
      return;
    }

    setLocalError("");
    try {
      await dispatch(
        sendWallPost({
          notes: trimmed,
          isPublic: true,
          sharedToUserEmail: null,
        })
      ).unwrap();
      setPostNotes("");
    } catch (err) {
      setLocalError(typeof err === "string" ? err : "Failed to publish post.");
    }
  };

  const handleConfirmDelete = async (postId) => {
    setLocalError("");
    try {
      await dispatch(
        removeWallPost({ postId, isPublic: true, conversationId: null })
      ).unwrap();
      setConfirmDeleteId(null);
    } catch (err) {
      setLocalError(typeof err === "string" ? err : "Failed to delete post.");
    }
  };

  return (
    <div>
      <form className="socwal-composer" onSubmit={handleCreatePublicPost}>
        <textarea
          className="ahful-textarea"
          rows={3}
          placeholder="Share a public update with everyone..."
          value={postNotes}
          onChange={(e) => setPostNotes(e.target.value)}
        />
        <div className="socwal-composer-actions">
          <button type="submit" className="ahful-btn ahful-btn-primary" disabled={sending}>
            {sending ? "Posting..." : "Post Publicly"}
          </button>
        </div>
      </form>

      {(localError || sliceError) && (
        <div className="ahful-alert-error socwal-alert-gap">
          {localError || sliceError}
        </div>
      )}

      {publicPosts.length === 0 ? (
        <div className="ahful-empty-state">
          {loadingPublic
            ? "Loading public posts..."
            : "No public posts yet. Be the first to post on the Public Wall!"}
        </div>
      ) : (
        <div className="socwal-feed-list">
          {publicPosts.map((post) => {
            const authorLabel =
              post.owner?.name || post.owner?.email || "Member";
            const isMine = Boolean(post.is_mine);
            const isConfirming = confirmDeleteId === post._id;

            return (
              <article key={post._id} className="socwal-post-card">
                <div className="socwal-post-meta">
                  <div className="socwal-post-author-row">
                    <strong>{authorLabel}</strong>
                    <span className="socwal-badge-public">Public</span>
                  </div>
                  <span className="socwal-post-time">
                    {formatTimestamp(post.created_at)}
                  </span>
                </div>

                <p className="socwal-post-body">{post.notes}</p>

                {isMine && (
                  <div className="socwal-post-footer">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="ahful-btn ahful-btn-danger socwal-btn-xs"
                          onClick={() => handleConfirmDelete(post._id)}
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          className="ahful-btn ahful-btn-secondary socwal-btn-xs"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ahful-btn ahful-btn-danger socwal-btn-xs"
                        onClick={() => setConfirmDeleteId(post._id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PublicWallTab;
