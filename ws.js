let startingBalance = null;
let consecutiveLosses = 0;
let bettingThisTick = false;
let targetProfit = 0;
let INITIAL_BET = 0;
let NUMBER_OF_PLAYS = 0;
let running = false;
let isFirstBet = true;

function parseBalanceString(str) {
    if (!str || typeof str !== 'string') return NaN;
    let s = str.replace(/\s/g, '').replace(/^R/, '');
    const n = parseFloat(s);
    return isNaN(n) ? NaN : n;
}

function getBalanceValue() {
    const el = document.querySelector('[data-qa="text-balance-amount"]');
    if (!el) return NaN;
    return parseBalanceString(el.innerText.trim());
}


function getLastResultOutcome() {
    // Get the main parent container
    const container = document.querySelector('[data-qa="area-last-result-item-0"]');
    if (!container) return "win";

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

    return outcome 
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
                console.log('clicking button ' + btn.textContent.trim())
            }
            remaining -= value;
        }
    }
    return delay;
}

function setBetAmount(amount) {
    const input = document.querySelector('#amount-input');
    if (!input) {
        console.error("Amount input not found");
        return;
    }

    // Convert number → string
    const text = String(amount);

    // Step 1: Click the element
    input.click();

    // Step 2: Clear existing value the React-safe way
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    // Step 3: Type value character by character
    let index = 0;

    function typeNext() {
        if (index < text.length) {
            input.value += text[index];
            input.dispatchEvent(new Event("input", { bubbles: true }));
            index++;
            setTimeout(typeNext, 50);   // typing delay
        } else {
            // Step 4: Press ENTER
            const enterEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                code: "Enter",
                keyCode: 13,
                which: 13,
                bubbles: true
            });
            input.dispatchEvent(enterEvent);

            console.log("Finished typing and pressed Enter:", amount);
        }
    }

    typeNext();
}


function clickSequence(betAmount) {
    const tabButton = document.querySelector('.NDOqmiulMIcft_Yb');
    if (!tabButton) return;
    tabButton.click();
    setTimeout(() => {
                const amountInput = document.getElementById('amount-input');
                if (amountInput) {
                    typeAmount(betAmount);
                    //setBetAmount(betAmount)

                    setTimeout(() => {
                        const placeBetBtn = document.querySelector('[data-qa="button-place-bet"]');
                        if (placeBetBtn){
                            placeBetBtn.click();
                        }
                    }, 300);
                }
            }, 500)

}

function attachObserver() {
    const targetNode = document.querySelector('[data-qa="text-time-string"]');
    if (!targetNode) return;

    let playsDone = 0;
    const config = { characterData: true, childList: true, subtree: true };

    const callback = (mutationsList) => {
        for (const mutation of mutationsList) {
            const timerText = targetNode.innerText.trim();
            if (timerText === "02:27") {
            let betAmount;

            if (isFirstBet) {
                betAmount = INITIAL_BET;
                isFirstBet = false;
            } else {
    
                let lastOutcome = getLastResultOutcome();

                if (lastOutcome === 'lose') {
                    consecutiveLosses += 1;
                    betAmount = INITIAL_BET * Math.pow(3, consecutiveLosses);
                    
                }  else {
                    betAmount = INITIAL_BET;
                    consecutiveLosses = 0;
                }
                
            }
        
            clickSequence(betAmount)
                //if (playsDone >= numberOfPlays) observer.disconnect();
            }
        }
    };

    const observer = new MutationObserver(callback);
    observer.observe(targetNode, config);
}

// Listen for messages from popup.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'placeBet') {
        INITIAL_BET = msg.betAmount
        targetProfit = msg.betAmount * msg.numberOfPlays;
        startingBalance = getBalanceValue();
        console.log(INITIAL_BET)
        attachObserver();
    }
});




