const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Short, friendly time for notifications: "just now", "10m ago", "2h ago", "Yesterday", "3d ago", "Dec 1".
export function timeAgo(timestamp, now = Date.now()) {
  const time = new Date(timestamp).getTime();
  if (Number.isNaN(time)) {return "";}

  const elapsed = Math.max(0, now - time);
  if (elapsed < MINUTE) {return "just now";}
  if (elapsed < HOUR) {return `${Math.floor(elapsed / MINUTE)}m ago`;}
  if (elapsed < DAY) {return `${Math.floor(elapsed / HOUR)}h ago`;}
  if (elapsed < 2 * DAY) {return "Yesterday";}
  if (elapsed < 7 * DAY) {return `${Math.floor(elapsed / DAY)}d ago`;}
  return new Date(time).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
