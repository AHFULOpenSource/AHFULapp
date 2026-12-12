export function Loading({ message = "Loading...... Also Brewing Coffee to keep the Server alive!" }) {
  return (
    <div className="ahful-loading-container">
      <div className="ahful-loading-spinner"></div>
      <p>{message}</p>
    </div>
  );
}
