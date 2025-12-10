// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
    const betInput = document.getElementById('betAmmount');
    const playsSelect = document.getElementById('inputState');
    const betButton = document.querySelector('.btn-warning');
    const spinner = document.getElementById('spinner');

    // Button click handler
    betButton.addEventListener('click', async () => {
        // Show spinner & disable button
        spinner.style.display = 'inline-block';
        betButton.disabled = true;

        try {
            // Step 1: Fetch least occurring numbers
            const leastNumbers = [1]

            // Step 2: Send bet values including least numbers
            sendValues(leastNumbers);
        } catch (error) {
            console.error("Error fetching least occurring numbers:", error);
            alert("Failed to fetch numbers. Please try again.");
        } finally {
            // Hide spinner & enable button
            spinner.style.display = 'none';
            betButton.disabled = false;
        }
    });

    function sendValues(leastNumbers) {
        const betAmount = betInput.value;
        const numberOfPlays = playsSelect.value;

        // Send message to active tab
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, {
                action: 'placeBet',
                betAmount: betAmount,
                numberOfPlays: numberOfPlays,
                leastNumbers: leastNumbers
            });
        });
    }
});


