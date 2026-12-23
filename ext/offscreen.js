// Turns a downloaded page into a document we can read. Nothing on that page runs.
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.to !== 'offscreen' || sender.id !== chrome.runtime.id) return;
  try { reply(PHT.readProduct(new DOMParser().parseFromString(m.html, 'text/html'), m.url)); } catch { reply({ reason: 'price' }); }
});
