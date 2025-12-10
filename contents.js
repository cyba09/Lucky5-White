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

    return { numbers, outcome };
}

// ------------------ Betting ------------------

// build sequential click sequence
function buildClickSequence(targetAmount) {
    const increments = [100, 50, 10, 5, 3, 1];
    let remaining = targetAmount;
    const seq = [];
    for (let v of increments) {
        while (remaining >= v) {
            seq.push(v);
            remaining -= v;
        }
    }
    return seq;
}

// query displayed amount on UI
function queryAmountDisplayed() {
    const input = document.querySelector('#amount-input');
    if (input) {
        const val = input.value || input.getAttribute('value') || '';
        const cleaned = val.replace(/[^\d.-]/g, '');
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) ? null : parsed;
    }
    const el = document.querySelector('[data-qa="text-bet-slip-amount"]') || document.querySelector('[data-qa="text-bet-slip-amount-value"]');
    if (el) {
        const cleaned = (el.innerText || '').replace(/[^\d.-]/g, '');
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) ? null : parsed;
    }
    return null;
}

// sequentially type amount
function typeAmount(targetAmount, options = {}) {
    const perClickDelay = typeof options.perClickDelay === 'number' ? options.perClickDelay : 75;
    const verify = !!options.verify;

    return new Promise((resolve) => {
        const seq = buildClickSequence(targetAmount);
        if (seq.length === 0) {
            resolve();
            return;
        }

        let i = 0;

        function clickNext() {
            if (i >= seq.length) {
                setTimeout(() => {
                    if (!verify) {
                        resolve();
                        return;
                    }
                    const displayed = queryAmountDisplayed();
                    if (displayed !== null && Math.abs(displayed - targetAmount) < 0.001) {
                        resolve();
                    } else {
                        setTimeout(resolve, 300);
                    }
                }, 150);
                return;
            }

            const v = seq[i];
            const btn = document.querySelector(`[data-qa="button-bet-slip-amount-${v}"]`);
            if (btn) {
                try { btn.click(); } catch(e) {}
            } else {
                const input = document.querySelector('#amount-input');
                if (input) {
                    input.focus();
                    input.value = String(targetAmount);
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    i = seq.length; // skip rest
                    setTimeout(clickNext, perClickDelay);
                    return;
                }
            }

            i++;
            setTimeout(clickNext, perClickDelay);
        }

        const clearBtn = document.querySelector('[data-qa="button-bet-slip-amount-clear"]');
        if (clearBtn) {
            try { clearBtn.click(); } catch (e) {}
            setTimeout(clickNext, 60);
        } else {
            setTimeout(clickNext, 20);
        }
    });
}

// wait for place bet button
function waitForPlaceBet(timeoutMs = 3000, pollInterval = 60) {
    return new Promise((resolve, reject) => {
        const start = Date.now();
        const interval = setInterval(() => {
            const btn = document.querySelector('[data-qa="button-place-bet"]');
            const now = Date.now();

            if (btn) {
                const disabled = btn.disabled || btn.getAttribute('aria-disabled') === 'true' || btn.classList.contains('disabled');
                const visible = btn.offsetParent !== null;

                if (!disabled && visible) {
                    clearInterval(interval);
                    resolve(btn);
                    return;
                }
            }

            if (now - start > timeoutMs) {
                clearInterval(interval);
                const fallbackBtn = document.querySelector('[data-qa="button-place-bet"]');
                if (fallbackBtn) resolve(fallbackBtn);
                else reject(new Error('Place bet button not found within timeout'));
            }
        }, pollInterval);
    });
}

// click sequence with robust typeAmount + place bet
function clickSequence(betAmount) {
    return new Promise((resolve, reject) => {
        const tabButton = document.querySelector('.NDOqmiulMIcft_Yb');
        if (tabButton) {
            const ariaPressed = tabButton.getAttribute && tabButton.getAttribute('aria-pressed');
            const isActive = ariaPressed === 'true' || tabButton.classList.contains('active') || tabButton.classList.contains('is-active');
            if (!isActive) {
                try { tabButton.click(); } catch (e) {}
            }
        }

        setTimeout(() => {
            typeAmount(betAmount, { perClickDelay: 60, verify: true })
                .then(() => waitForPlaceBet(3500, 60))
                .then((placeBetBtn) => {
                    try { placeBetBtn.click(); } catch(e) {
                        try {
                            placeBetBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles:true }));
                            placeBetBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles:true }));
                            placeBetBtn.dispatchEvent(new MouseEvent('click', { bubbles:true }));
                        } catch(e2) {}
                    }
                    resolve();
                })
                .catch(err => {
                    console.warn('[clickSequence] fallback:', err.message);
                    const btn = document.querySelector('[data-qa="button-place-bet"]');
                    if (btn) try { btn.click(); } catch(e) {}
                    resolve();
                });
        }, 80);
    });
}

// wrapper
function placeBet(amount) {
    return clickSequence(amount)
        .then(() => { console.log('[BET] Placed bet:', amount); })
        .catch(err => { console.error('[BET] Error placing bet:', err); });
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

            let betAmount;
            if (isFirstBet) {
                betAmount = INITIAL_BET;
                isFirstBet = false;
            } else {
                let lastOutcomeObj = getLastResultOutcome() || { outcome: 'unknown' };
                const lastOutcome = lastOutcomeObj.outcome || 'unknown';

                if (lastOutcome === 'lose') {
                    consecutiveLosses += 1;
                    betAmount = INITIAL_BET * Math.pow(3, consecutiveLosses);
                } else {
                    consecutiveLosses = 0;
                    betAmount = INITIAL_BET;
                }
            }

            console.log('[TICK] Bet amount calculated:', betAmount);

            placeBet(betAmount).then(() => {
                console.log('[TICK] Bet placed:', betAmount, 'Consecutive losses:', consecutiveLosses);
                setTimeout(() => { bettingThisTick = false; }, 1500);
            });

        } catch (err) {
            console.error('[TICK] Error during tick handler:', err);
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
