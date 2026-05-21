document.addEventListener('DOMContentLoaded', () => {
    // --- State ---
    const state = {
        score: 85,
        moodLog: [6, 7, 5, 4, 3, 3, 2], // 7 days of mood (1-10)
        sleepLog: [7.5, 7, 6.5, 5, 4.5, 4, 3.5], // 7 days of sleep
        wearable: { sleep: 4.2, hr: 72, steps: 4320 },
        isDistressed: false
    };

    // --- Navigation ---
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            const targetId = item.getAttribute('data-target');
            views.forEach(v => {
                v.classList.remove('active');
                if (v.id === targetId) v.classList.add('active');
            });

            if (targetId === 'view-home') {
                animateProgress(state.score);
            } else if (targetId === 'view-insights') {
                initChart();
            }
        });
    });

    // --- Home View (Pulse Animation) ---
    const progressCircle = document.querySelector('.circular-progress .progress');
    const scoreText = document.querySelector('.score-text');

    function animateProgress(score) {
        const offset = 283 - (283 * score) / 100;
        // reset to 0 to trigger transition nicely
        progressCircle.style.strokeDashoffset = 283;
        scoreText.innerText = '0';
        
        setTimeout(() => {
            progressCircle.style.strokeDashoffset = offset;
            
            // simple number counter animation
            let current = 0;
            const inc = score / 20;
            const timer = setInterval(() => {
                current += inc;
                if(current >= score) {
                    current = score;
                    clearInterval(timer);
                }
                scoreText.innerText = Math.floor(current);
            }, 50);
        }, 100);
    }
    
    // Initial animation
    setTimeout(() => animateProgress(state.score), 200);

    // --- Daily Check-in Drawer ---
    const btnCheckin = document.getElementById('btn-checkin');
    const drawerOverlay = document.getElementById('checkin-overlay');
    const drawer = document.getElementById('checkin-drawer');
    const moodSlider = document.getElementById('mood-slider');
    const moodText = document.getElementById('mood-text');
    const btnSaveCheckin = document.getElementById('btn-save-checkin');

    const moodLabels = {
        1: "Exhausted", 2: "Drained", 3: "Low", 4: "Tired", 5: "Okay",
        6: "Fine", 7: "Good", 8: "Great", 9: "Energized", 10: "Radiant"
    };

    const colorMap = {
        1: "#e74c3c", 2: "#e67e22", 3: "#f39c12", 4: "#f1c40f", 5: "#B2AC88",
        6: "#B2AC88", 7: "#A7C7E7", 8: "#A7C7E7", 9: "#3498db", 10: "#2ecc71"
    };

    function openDrawer() {
        drawerOverlay.classList.add('active');
        drawer.classList.add('active');
        document.getElementById('sync-sleep').innerText = state.wearable.sleep;
        document.getElementById('sync-hr').innerText = state.wearable.hr;
    }

    function closeDrawer() {
        drawerOverlay.classList.remove('active');
        drawer.classList.remove('active');
    }

    btnCheckin.addEventListener('click', openDrawer);
    drawerOverlay.addEventListener('click', closeDrawer);

    moodSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        moodText.innerText = moodLabels[val];
        moodText.style.color = colorMap[val];
        if (navigator.vibrate) navigator.vibrate(15);
    });

    btnSaveCheckin.addEventListener('click', () => {
        const val = parseInt(moodSlider.value);
        state.moodLog.push(val);
        state.sleepLog.push(state.wearable.sleep); 
        
        if (state.moodLog.length > 7) state.moodLog.shift();
        if (state.sleepLog.length > 7) state.sleepLog.shift();

        // Update score based on checkin (simple mock logic)
        state.score = Math.min(100, Math.max(0, state.score + (val - 5) * 2));
        animateProgress(state.score);

        closeDrawer();
        setTimeout(checkEarlyWarning, 500); // Check warning after a short delay
    });

    // --- Insights (Chart.js) ---
    let trendsChart = null;
    function initChart() {
        const ctx = document.getElementById('trendsChart').getContext('2d');
        
        if (trendsChart) trendsChart.destroy();

        trendsChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [
                    {
                        type: 'line',
                        label: 'Mood',
                        data: state.moodLog,
                        borderColor: '#A7C7E7', // Sky Blue
                        backgroundColor: '#A7C7E7',
                        borderWidth: 4,
                        tension: 0.4,
                        yAxisID: 'y-mood',
                        pointRadius: 4,
                        pointBackgroundColor: '#fff'
                    },
                    {
                        type: 'bar',
                        label: 'Sleep (hrs)',
                        data: state.sleepLog,
                        backgroundColor: 'rgba(178, 172, 136, 0.7)', // Sage Green with opacity
                        borderRadius: 8,
                        yAxisID: 'y-sleep'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    'y-mood': { type: 'linear', position: 'left', min: 0, max: 10, display: false },
                    'y-sleep': { type: 'linear', position: 'right', min: 0, max: 12, display: false },
                    x: { grid: { display: false }, ticks: { color: '#5a6c7d', font: {family: 'Quicksand', weight: '600'} } }
                },
                plugins: { 
                    legend: { position: 'bottom', labels: {font: {family: 'Quicksand', weight: '600'}} } 
                },
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
            }
        });

        // Divergence logic: Sleep goes up/stable, Mood goes down
        const recentMood = state.moodLog.slice(-3);
        const recentSleep = state.sleepLog.slice(-3);
        
        const moodTrend = recentMood[2] - recentMood[0];
        const sleepTrend = recentSleep[2] - recentSleep[0];

        const chartContainer = document.querySelector('.chart-container');
        const alert = document.getElementById('insight-alert');

        if (sleepTrend >= 0 && moodTrend < 0) {
            chartContainer.classList.add('insight-highlight');
            alert.classList.remove('hidden');
        } else {
            chartContainer.classList.remove('insight-highlight');
            alert.classList.add('hidden');
        }
    }

    // --- AI Companion ---
    const chatInput = document.getElementById('chat-input');
    const btnSend = document.getElementById('btn-send-message');
    const btnVoice = document.getElementById('btn-voice-note');
    const chatHistory = document.getElementById('chat-history');
    const sentimentPill = document.getElementById('sentiment-pill');

    function appendMessage(text, sender) {
        const msg = document.createElement('div');
        msg.className = `message ${sender}-message glass-panel`;
        msg.innerText = text;
        chatHistory.appendChild(msg);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function showThinking() {
        const msg = document.createElement('div');
        msg.className = 'message ai-thinking glass-panel';
        msg.id = 'ai-thinking';
        msg.innerHTML = '<div class="aura-dot"></div><div class="aura-dot"></div><div class="aura-dot"></div>';
        chatHistory.appendChild(msg);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function removeThinking() {
        const msg = document.getElementById('ai-thinking');
        if (msg) msg.remove();
    }

    function processAIResponse(userText) {
        showThinking();
        setTimeout(() => {
            removeThinking();
            let aiResponse = "";
            const recentSleep = state.sleepLog[state.sleepLog.length - 1];
            const recentMood = state.moodLog[state.moodLog.length - 1];

            const textLower = userText.toLowerCase();

            // AI Logic as requested
            if (textLower.includes("okay") || textLower.includes("fine") || textLower.includes("good")) {
                if (recentSleep < 5 && recentMood <= 5) {
                    aiResponse = "You say you're okay, but I noticed your sleep has been rough lately. That can really weigh on your mood. Want to try a 2-minute grounding exercise?";
                } else {
                    aiResponse = "I'm glad you're feeling okay. Your trends are looking stable today!";
                }
            } else if (textLower.includes("stress") || textLower.includes("overwhelmed") || textLower.includes("tired")) {
                aiResponse = "I hear you. It's completely valid to feel that way. Let's take a deep breath together. I'm here for you.";
                sentimentPill.innerText = "Stressed";
                sentimentPill.style.color = "#e67e22";
                sentimentPill.classList.remove('hidden');
            } else {
                aiResponse = "Thank you for sharing that with me. I'm taking note of it. How can I support you right now?";
            }

            appendMessage(aiResponse, 'ai');
        }, 1500);
    }

    btnSend.addEventListener('click', () => {
        const text = chatInput.value.trim();
        if (text) {
            appendMessage(text, 'user');
            chatInput.value = '';
            processAIResponse(text);
        }
    });

    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') btnSend.click();
    });

    // Voice Note simulation
    btnVoice.addEventListener('click', () => {
        if (navigator.vibrate) navigator.vibrate(50);
        btnVoice.style.color = '#e74c3c'; // red for recording
        
        // Simulate 3 seconds of recording
        setTimeout(() => {
            btnVoice.style.color = '';
            const simText = "I'm just feeling so overwhelmed and tired, I haven't been sleeping well and everything is too much right now.";
            appendMessage(`(Voice Note Transcription)\n"${simText}"`, 'user');
            
            // AI processing for voice note
            showThinking();
            setTimeout(() => {
                removeThinking();
                // Set sentiment tag
                sentimentPill.innerText = "Distressed";
                sentimentPill.style.color = "#e74c3c";
                sentimentPill.classList.remove('hidden');
                state.isDistressed = true;

                appendMessage("I hear how exhausted and overwhelmed you are. Acknowledging that is a big step. Your recent sleep data confirms this rough patch.", 'ai');
                
                // Triggers Early Warning System
                setTimeout(checkEarlyWarning, 2000);
            }, 2500);
        }, 3000);
    });

    // --- Early Warning System ---
    const careOverlay = document.getElementById('care-overlay');
    const careContent = document.querySelector('.care-content');
    const breatheCircle = document.getElementById('breathe-circle');
    const audioRain = document.getElementById('audio-rain');

    function checkEarlyWarning() {
        const last3Moods = state.moodLog.slice(-3);
        const lowMoods = last3Moods.filter(m => m < 4).length === 3;
        const recentSleep = state.sleepLog[state.sleepLog.length - 1];
        
        // Condition: (Mood < 4 for 3 days) OR (Sentiment Tag == 'Distressed' AND Sleep < 5)
        if (lowMoods || (state.isDistressed && recentSleep < 5)) {
            triggerCareOverlay();
        }
    }

    function triggerCareOverlay() {
        careOverlay.classList.remove('hidden');
    }

    // Care Actions
    document.getElementById('btn-breathe').addEventListener('click', () => {
        careContent.classList.add('hidden');
        breatheCircle.classList.remove('hidden');
        setTimeout(() => {
            breatheCircle.classList.add('hidden');
            careContent.classList.remove('hidden');
        }, 16000); // 2 full cycles of 8s
    });

    document.getElementById('btn-soundscape').addEventListener('click', () => {
        if (audioRain.paused) {
            audioRain.play().catch(e => console.log("Audio play failed:", e));
            document.getElementById('btn-soundscape').innerHTML = '<i class="ph ph-stop-circle"></i> Stop Soundscape';
        } else {
            audioRain.pause();
            document.getElementById('btn-soundscape').innerHTML = '<i class="ph ph-headphones"></i> Listen to Calming Soundscape';
        }
    });

    document.getElementById('btn-helpline').addEventListener('click', () => {
        document.getElementById('helplines-modal').classList.remove('hidden');
    });

    document.getElementById('btn-close-helplines').addEventListener('click', () => {
        document.getElementById('helplines-modal').classList.add('hidden');
        careOverlay.classList.add('hidden'); // allow exit
        
        // Reset distressed state so it doesn't immediately re-trigger
        state.isDistressed = false; 
        sentimentPill.classList.add('hidden');
    });

});
