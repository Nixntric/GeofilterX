/* GeofilterX — toolbar badge: posts hidden on the current page, per tab. */
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== "badge" || !sender.tab) return;
  const tabId = sender.tab.id;
  const text = msg.count < 0 ? "" : msg.count > 999 ? "999+" : String(msg.count);
  chrome.action.setBadgeText({ tabId, text });
  chrome.action.setBadgeBackgroundColor({ tabId, color: "#1d9bf0" });
});
