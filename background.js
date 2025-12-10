

function sendNoty(){
  chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon128.png', // use your extension icon here
        title: 'New Prediction',
        message: `Next round predicted to be ${message.prediction.toUpperCase()}`,
        priority: 2
      });
}
// Handle action button click to open side panel
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.prediction) {
    const timestamp = Math.floor(Date.now() / 1000); // 10-digit UNIX epoch
    const uniquePrediction = `${message.prediction}${timestamp}`;
    // Save prediction to chrome.storage.local (overwrite previous)
    chrome.storage.local.set({ latestPrediction: uniquePrediction}, () => {
      //console.log('the storage is updated', message.prediction)
      //sendNoty()
      
      sendResponse({ status: 'ok' });
    });
    // Return true to indicate async response
    return true;
  }
});

