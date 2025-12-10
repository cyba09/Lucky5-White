function getLastResultOutcome() {
    // Get the main parent container
    const container = document.querySelector('[data-qa="area-last-result-item-0"]');
    if (!container) return { numbers: [], outcome: "unknown" };

    // Select all balls inside it
    const balls = container.querySelectorAll('[data-qa^="area-result-ball-"]');

    // Extract numbers (first 5)
    const numbers = Array.from(balls)
        .map(span => Number(span.textContent.trim()))
        .slice(0, 5);

    // Count numbers between 1 and 9 inclusive
    const count1to9 = numbers.filter(n => n >= 1 && n <= 9).length;

    // Outcome logic
    const outcome = (count1to9 === 1) ? "lose" : "win";

    return { numbers, outcome };
}



/**
 * Helper: clicks the "C" button, then builds the targetAmount
 * using available increment buttons, with 200ms delay per click.
 * @param {number} targetAmount
 */
function typeAmount(targetAmount) {
    const increments = [100, 50, 10, 5, 3, 1];
    let remaining = targetAmount;

    const clearBtn = document.querySelector('[data-qa="button-bet-slip-amount-clear"]');
    if (clearBtn) clearBtn.click();

    let delay = 0;
    for (let value of increments) {
        while (remaining >= value) {
            const btn = document.querySelector(`[data-qa="button-bet-slip-amount-${value}"]`);
            if (btn) {
                delay += 50;
                setTimeout(() => btn.click(), delay);
            }
            remaining -= value;
        }
    }
    return delay;
}

function clickSequence(betAmount) {
    const tabButton = document.querySelector('.NDOqmiulMIcft_Yb');
    console.log(tabButton)
    if (!tabButton) return;
    tabButton.click();
    setTimeout(() => {
        const amountInput = document.getElementById('amount-input');
        if (amountInput) {
            typeAmount(betAmount);

            setTimeout(() => {
                const placeBetBtn = document.querySelector('[data-qa="button-place-bet"]');
                if (placeBetBtn)
                     { placeBetBtn.click(); 
                    }
            }, 500);
        }
    })

}

function attachObserver(betAmount, numberOfPlays) {
    const targetNode = document.querySelector('[data-qa="text-time-string"]');
    if (!targetNode) return;

    let playsDone = 0;
    const config = { characterData: true, childList: true, subtree: true };

    const callback = (mutationsList) => {
        for (const mutation of mutationsList) {
            const timerText = targetNode.innerText.trim();
            if (timerText === "02:27" && playsDone < numberOfPlays) {
                const getBalance = document.querySelector('[data-qa="text-balance-amount"]').innerText.trim();
                clickSequence(betAmount);
                playsDone++;
                if (playsDone >= numberOfPlays) observer.disconnect();
            }
        }
    };

    const observer = new MutationObserver(callback);
    observer.observe(targetNode, config);
}

// Listen for messages from popup.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'placeBet') {

        attachObserver(msg.betAmount, msg.numberOfPlays);
    }
});




