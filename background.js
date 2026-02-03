// ==========================================
// 1. SETUP ALARMS (Daily Check)
// ==========================================

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("vocabCheck", { periodInMinutes: 1440 }); // 24 hours
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "vocabCheck") {
    checkStaleWords();
  }
});

// ==========================================
// 2. LOGIC
// ==========================================

function checkStaleWords() {
  chrome.storage.local.get(['words'], (result) => {
    const words = result.words || [];
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    
    // Find words with low mastery (1-2) that haven't been touched in 3 days
    const toReview = words.filter(w => {
      const isLowMastery = (w.mastery || 1) <= 2;
      const isStale = (Date.now() - (w.lastReview || 0)) > threeDays;
      return isLowMastery && isStale;
    });

    if (toReview.length > 0) {
      const count = toReview.length;
      const sample = toReview.slice(0, 2).map(w => w.german).join(", ");
      
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon.png',
        title: 'Zeit für Deutsch!',
        message: `${count} words need review today (e.g., ${sample}). Keep your streak!`
      });
    }
  });
}