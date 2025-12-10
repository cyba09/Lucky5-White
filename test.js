// contents.js

let startingBalance = null;
let consecutiveLosses = 0;
let bettingThisTick = false;
let targetProfit = 0;
let INITIAL_BET = 0;
let NUMBER_OF_PLAYS = 0;
let running = false;
let observer = null;
let isFirstBet = true;

// ------------------ Helpers ------------------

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

// ------------------ Get last result outcome ------------------

function getLastResultOutcome() {
    const container = document.querySelector('[data-qa="area-last-result-item-0"]');
    if (!container) return { numbers: [], outcome: "unknown" };

    const balls = container.querySelectorAll('[data-qa^="area-result-ball-"]');

    const numbers = Array.from(balls)
        .map(span => Number(span.textContent.trim()))
        .slice(0, 5);

    const count1to9 = numbers.filter(n => n >= 1 && n <= 9).length;

    const outcome = (count1to9 === 1) ? "lose" : "win";
    console.log('last game result is ' + outcome)

    return { numbers, outcome };
}

// ------------------ Betting ------------------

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

function clickSequence(num, betAmount) {
  const tabButton = document.querySelector('.NDOqmiulMIcft_Yb');
  if (!tabButton) return;
  tabButton.click();

  setTimeout(() => {
    const amountInput = document.getElementById('amount-input');
    if (amountInput) {
      typeAmount(betAmount);

      setTimeout(() => {
        const placeBetBtn = document.querySelector('[data-qa="button-place-bet"]');
        if (placeBetBtn) placeBetBtn.click();
      }, 300);
    }
  }, 500);
}

function placeBet(amount) {
    clickSequence(amount)
}

// ------------------ Stop Script ------------------

function stopScript(reason) {
    console.log('[SCRIPT STOP] Reason:', reason);
    if (observer) observer.disconnect();
    running = false;
}

// ------------------ Main Logic ------------------

function attachObserverWithNode(initialBet, numberOfPlays, targetNode) {
    if (running) {
        console.warn('[INFO] Script already running.');
        return;
    }

    INITIAL_BET = initialBet;
    NUMBER_OF_PLAYS = numberOfPlays;
    targetProfit = INITIAL_BET * NUMBER_OF_PLAYS;
    startingBalance = getBalanceValue();
    if (isNaN(startingBalance)) startingBalance = 0;

    console.log('[INIT] Script started.');
    console.log('[INIT] initialBet =', INITIAL_BET, 'targetProfit =', targetProfit);

    running = true;

    observer = new MutationObserver(mutations => {
        if (!running) return;

        const timerText = targetNode.innerText.trim();
        if (timerText !== "02:27") {
            bettingThisTick = false;
            return;
        }

        if (bettingThisTick) return;
        bettingThisTick = true;

        // ------------------ Tick Handler ------------------
        try {
            const currentBalance = getBalanceValue();
            const profit = currentBalance - startingBalance;
            console.log('[TICK] Profit:', profit, 'Consecutive losses:', consecutiveLosses);

            if (profit >= targetProfit) {
                stopScript('Target profit reached');
                return;
            }

            if (consecutiveLosses >= 3) {
                stopScript('3 consecutive losses reached');
                return;
            }

            // ---------------- Decide bet amount ----------------
            let betAmount;

            if (isFirstBet) {
                betAmount = INITIAL_BET;
                isFirstBet = false;
            } else {
                let lastOutcomeObj = getLastResultOutcome() || { outcome: 'unknown' };
                const lastOutcome = lastOutcomeObj.outcome || 'unknown';

                if (lastOutcome === 'lose') {
                    betAmount = INITIAL_BET * Math.pow(3, consecutiveLosses + 1);
                    consecutiveLosses += 1;
                } else if (lastOutcome === 'win') {
                    betAmount = INITIAL_BET;
                    consecutiveLosses = 0;
                } else {
                    betAmount = INITIAL_BET;
                }
            }

            // Place bet without async/await
            placeBet(betAmount);

        } catch (err) {
            console.error('[TICK] Error during tick handler:', err);
        } finally {
            setTimeout(() => { bettingThisTick = false; }, 1500);
        }
    });

    observer.observe(targetNode, { characterData: true, subtree: true, childList: true });
    console.log('[INIT] MutationObserver attached to timer node.');
}

// ------------------ Wait for timer node ------------------

function waitForTimerNode(callback, interval = 100) {
    const check = setInterval(() => {
        const targetNode = document.querySelector('[data-qa="text-time-string"]');
        if (targetNode) {
            clearInterval(check);
            callback(targetNode);
        }
    }, interval);
}

// ------------------ Listen for popup.js messages ------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'placeBet') {
        INITIAL_BET = msg.betAmount;
        NUMBER_OF_PLAYS = msg.numberOfPlays;
        waitForTimerNode((targetNode) => {
            attachObserverWithNode(INITIAL_BET, NUMBER_OF_PLAYS, targetNode);
        });
    }
});
