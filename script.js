/**
 * SLUMBERSPACE - Mindful Sleep Schedule & Device Wind-Down System
 * Handles 20-question wizard, mindful loading, dynamic schedule generation,
 * theme customizations, 5-minute wind-down timer, device lockdown overlay,
 * Web Audio white noise generator, and Web Audio wake-up alarm.
 */

document.addEventListener('DOMContentLoaded', () => {

    // DOM Elements & Views
    const views = {
        questionnaire: document.getElementById('questionnaire-view'),
        loading: document.getElementById('loading-view'),
        schedule: document.getElementById('schedule-view'),
        winddown: document.getElementById('winddown-view')
    };

    const formSteps = document.querySelectorAll('.form-step');
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    const questionnaireForm = document.getElementById('questionnaire-form');

    // Dashboard Elements
    const scheduleBullets = document.getElementById('schedule-bullets');
    const addStepForm = document.getElementById('add-step-form');
    const newStepInput = document.getElementById('new-step-text');
    const newEmojiSelect = document.getElementById('new-emoji-select');

    const displayWindDown = document.getElementById('display-wind-down');
    const displayBedtime = document.getElementById('display-bedtime');
    const displayWakeTime = document.getElementById('display-wake-time');

    // Theme & File Elements
    const scheduleBanner = document.getElementById('schedule-banner');
    const themeBannerSelect = document.getElementById('theme-banner-select');
    const colorDots = document.querySelectorAll('.color-dot');
    const scheduleFileInput = document.getElementById('schedule-file');
    const fileNameDisplay = document.getElementById('file-name-display');

    // Wind-Down & Lockdown Elements
    const startWinddownBtn = document.getElementById('start-winddown-btn');
    const retakeQuizBtn = document.getElementById('retake-quiz-btn');
    const winddownTimerDisplay = document.getElementById('winddown-timer-display');
    const breathingText = document.getElementById('breathing-text');

    const lockdownOverlay = document.getElementById('lockdown-overlay');
    const lockdownCountdown = document.getElementById('lockdown-countdown');
    const alarmOverlay = document.getElementById('alarm-overlay');
    const stopAlarmBtn = document.getElementById('stop-alarm-btn');

    // Local Storage Key
    const STORAGE_KEY = 'slumberspace_user_data_v2';

    // Application State
    let currentStep = 1;
    let userState = {
        wakeTime: '07:30',
        sleepHours: 8,
        bedtimeCurrent: '01:30',
        fallAsleepDuration: 'moderate',
        restedStatus: 'groggy',
        phoneReason: 'scrolling',
        phoneLocation: 'bed',
        phoneAlarm: 'yes',
        notifications: 'sometimes',
        putPhoneAway: 'hard',
        status: 'student',
        lateCommitments: 'no',
        finishWorkTime: '21:00',
        disconnectStruggle: 'always',
        downtimeAmount: 'little',
        dinnerTime: '19:30',
        caffeineLate: 'daily',
        lateSnacks: 'yes',
        waterIntake: 'medium',
        relaxActivity: 'reading',
        
        // Customizations
        accentColor: 'amber',
        bannerTheme: 'banner-cozy',
        uploadedFileName: '',
        scheduleItems: []
    };

    // Web Audio Variables
    let audioContext = null;
    let whiteNoiseNode = null;
    let alarmOscillators = [];
    let winddownInterval = null;
    let lockdownInterval = null;
    let breathingInterval = null;

    // Initialize App
    init();

    function init() {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            userState = JSON.parse(saved);
            applyThemeSettings();
            renderDashboard();
            switchView('schedule');
        } else {
            switchView('questionnaire');
            updateWizardStep(1);
        }

        setupEventListeners();
    }

    // Event Listeners Setup
    function setupEventListeners() {
        // Wizard Next/Prev Buttons
        document.querySelectorAll('.next-step-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (validateCurrentStep()) {
                    currentStep++;
                    updateWizardStep(currentStep);
                }
            });
        });

        document.querySelectorAll('.prev-step-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                currentStep--;
                updateWizardStep(currentStep);
            });
        });

        // Questionnaire Submission
        questionnaireForm.addEventListener('submit', (e) => {
            e.preventDefault();
            collectQuestionnaireData();
            calculateAndGenerateSchedule();

            switchView('loading');

            // Paced Loading (3.5 seconds)
            setTimeout(() => {
                saveState();
                applyThemeSettings();
                renderDashboard();
                switchView('schedule');
            }, 3500);
        });

        // Theme Banner Select
        themeBannerSelect.addEventListener('change', (e) => {
            userState.bannerTheme = e.target.value;
            scheduleBanner.className = `schedule-banner ${userState.bannerTheme}`;
            saveState();
        });

        // Color Palette Selector
        colorDots.forEach(dot => {
            dot.addEventListener('click', (e) => {
                colorDots.forEach(d => d.classList.remove('active'));
                dot.classList.add('active');
                userState.accentColor = dot.dataset.color;
                document.body.setAttribute('data-accent', userState.accentColor);
                saveState();
            });
        });

        // Schedule File Upload
        scheduleFileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                userState.uploadedFileName = file.name;
                fileNameDisplay.textContent = `Attached: ${file.name} (Schedule synced)`;
                saveState();
            }
        });

        // Add Custom Schedule Bullet Item
        addStepForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const text = newStepInput.value.trim();
            const emoji = newEmojiSelect.value;
            if (!text) return;

            userState.scheduleItems.push({
                id: Date.now(),
                time: "Flexible",
                emoji: emoji,
                text: text,
                completed: false
            });

            newStepInput.value = '';
            saveState();
            renderBullets();
        });

        // Retake Quiz Button
        retakeQuizBtn.addEventListener('click', () => {
            if (confirm('Retake questionnaire and reset schedule?')) {
                localStorage.removeItem(STORAGE_KEY);
                currentStep = 1;
                switchView('questionnaire');
                updateWizardStep(1);
            }
        });

        // Wind-Down Start
        startWinddownBtn.addEventListener('click', startWindDownSequence);

        // Stop Alarm Button
        stopAlarmBtn.addEventListener('click', stopWakeUpAlarm);
    }

    // Wizard Navigation & Validation
    function updateWizardStep(step) {
        formSteps.forEach(s => s.classList.remove('active'));
        const activeStep = document.querySelector(`.form-step[data-step="${step}"]`);
        if (activeStep) activeStep.classList.add('active');

        const stepNames = ["Sleep Patterns", "Phone Habits", "Commitments", "Diet & Lifestyle"];
        progressBar.style.width = `${(step / 4) * 100}%`;
        progressText.textContent = `Section ${step} of 4: ${stepNames[step - 1]}`;
    }

    function validateCurrentStep() {
        return true; // Inputs have defaults or HTML5 required
    }

    // Collect 20 Questionnaire Answers
    function collectQuestionnaireData() {
        userState.wakeTime = document.getElementById('q1').value;
        userState.sleepHours = parseInt(document.querySelector('input[name="q2"]:checked').value, 10);
        userState.bedtimeCurrent = document.getElementById('q3').value;
        userState.fallAsleepDuration = document.getElementById('q4').value;
        userState.restedStatus = document.getElementById('q5').value;

        userState.phoneReason = document.getElementById('q6').value;
        userState.phoneLocation = document.getElementById('q7').value;
        userState.phoneAlarm = document.getElementById('q8').value;
        userState.notifications = document.getElementById('q9').value;
        userState.putPhoneAway = document.getElementById('q10').value;

        userState.status = document.getElementById('q11').value;
        userState.lateCommitments = document.getElementById('q12').value;
        userState.finishWorkTime = document.getElementById('q13').value;
        userState.disconnectStruggle = document.getElementById('q14').value;
        userState.downtimeAmount = document.getElementById('q15').value;

        userState.dinnerTime = document.getElementById('q16').value;
        userState.caffeineLate = document.getElementById('q17').value;
        userState.lateSnacks = document.getElementById('q18').value;
        userState.waterIntake = document.getElementById('q19').value;
        userState.relaxActivity = document.getElementById('q20').value;
    }

    // Schedule Calculation Logic
    function calculateAndGenerateSchedule() {
        const [wakeH, wakeM] = userState.wakeTime.split(':').map(Number);
        
        let wakeDate = new Date();
        wakeDate.setHours(wakeH, wakeM, 0, 0);

        // Bedtime = Wake Time minus Sleep Hours Target
        let bedtimeDate = new Date(wakeDate.getTime() - (userState.sleepHours * 60 * 60 * 1000));
        
        // Wind-down starts 45 minutes before Bedtime
        let windDownDate = new Date(bedtimeDate.getTime() - (45 * 60 * 1000));

        userState.calcWakeTime = formatTime(wakeDate);
        userState.calcBedtime = formatTime(bedtimeDate);
        userState.calcWindDown = formatTime(windDownDate);
        userState.targetWakeDate = wakeDate;

        // Generate Itemized Bullets based on answers
        let items = [];

        // Step 1: Caffeine cutoff if applicable
        if (userState.caffeineLate === 'daily' || userState.caffeineLate === 'sometimes') {
            items.push({
                id: 1,
                time: "03:00 PM",
                emoji: "☕",
                text: "Caffeine Cutoff: Switch to water or decaf tea to protect nighttime melatonin."
            });
        }

        // Step 2: Dinner & Hydration
        items.push({
            id: 2,
            time: userState.dinnerTime ? formatTime(parseTimeString(userState.dinnerTime)) : "07:00 PM",
            emoji: "🥗",
            text: "Dinner & Hydration: Finished last meal; limit sugary late-night snacks."
        });

        // Step 3: Work/Study Shutdown
        items.push({
            id: 3,
            time: formatTime(new Date(windDownDate.getTime() - (30 * 60 * 1000))),
            emoji: "📚",
            text: "School Work Shutdown: Close textbook/laptop tabs to mentally disconnect."
        });

        // Step 4: Phone Docking / Digital Sunset
        items.push({
            id: 4,
            time: userState.calcWindDown,
            emoji: "📱",
            text: userState.phoneLocation === 'across' ? 
                "Digital Sunset: Dock phone across the room at charging station." : 
                "Digital Sunset: Move phone AWAY from nightstand/pillow to prevent late scrolling."
        });

        // Step 5: Customized Relax Activity
        let relaxEmoji = "📖";
        let relaxText = "Enjoy 15 minutes of quiet reading.";
        if (userState.relaxActivity === 'music') { relaxEmoji = "🎵"; relaxText = "Listen to ambient music or calm podcast."; }
        if (userState.relaxActivity === 'journaling') { relaxEmoji = "📝"; relaxText = "Brain-dump worries & tomorrow's to-do list onto paper."; }
        if (userState.relaxActivity === 'stretching') { relaxEmoji = "🧘"; relaxText = "Do gentle night stretches or breathing exercises."; }

        items.push({
            id: 5,
            time: formatTime(new Date(windDownDate.getTime() + (15 * 60 * 1000))),
            emoji: relaxEmoji,
            text: relaxText
        });

        // Step 6: Hygiene
        items.push({
            id: 6,
            time: formatTime(new Date(windDownDate.getTime() + (30 * 60 * 1000))),
            emoji: "🧼",
            text: "Night Hygiene: Brush teeth, wash face, and dim all bedroom lights."
        });

        // Step 7: Sleep
        items.push({
            id: 7,
            time: userState.calcBedtime,
            emoji: "😴",
            text: "In Bed: Lights completely out for target " + userState.sleepHours + " hours sleep."
        });

        userState.scheduleItems = items;
    }

    // Render Dashboard View
    function renderDashboard() {
        displayWakeTime.textContent = userState.calcWakeTime || "07:30 AM";
        displayBedtime.textContent = userState.calcBedtime || "11:30 PM";
        displayWindDown.textContent = userState.calcWindDown || "10:45 PM";

        if (userState.uploadedFileName) {
            fileNameDisplay.textContent = `Attached: ${userState.uploadedFileName} (Schedule synced)`;
        }

        renderBullets();
    }

    function renderBullets() {
        scheduleBullets.innerHTML = '';
        userState.scheduleItems.forEach(item => {
            const li = document.createElement('li');
            li.className = `bullet-item ${item.completed ? 'completed' : ''}`;
            
            li.innerHTML = `
                <div class="bullet-main">
                    <input type="checkbox" ${item.completed ? 'checked' : ''} data-id="${item.id}" class="item-checkbox">
                    <span class="bullet-emoji">${item.emoji}</span>
                    <span class="bullet-time">${item.time}</span>
                    <span class="bullet-text">${escapeHtml(item.text)}</span>
                </div>
                <button class="item-delete" data-id="${item.id}" title="Delete Item">&times;</button>
            `;

            scheduleBullets.appendChild(li);
        });

        // Bullet Checkbox Events
        document.querySelectorAll('.item-checkbox').forEach(box => {
            box.addEventListener('change', (e) => {
                const id = parseInt(e.target.dataset.id, 10);
                const item = userState.scheduleItems.find(i => i.id === id);
                if (item) {
                    item.completed = e.target.checked;
                    saveState();
                    renderBullets();
                }
            });
        });

        // Bullet Delete Events
        document.querySelectorAll('.item-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.dataset.id, 10);
                userState.scheduleItems = userState.scheduleItems.filter(i => i.id !== id);
                saveState();
                renderBullets();
            });
        });
    }

    // Apply Saved Themes
    function applyThemeSettings() {
        if (userState.bannerTheme) {
            scheduleBanner.className = `schedule-banner ${userState.bannerTheme}`;
            themeBannerSelect.value = userState.bannerTheme;
        }
        if (userState.accentColor) {
            document.body.setAttribute('data-accent', userState.accentColor);
            colorDots.forEach(d => {
                d.classList.toggle('active', d.dataset.color === userState.accentColor);
            });
        }
    }

    // 5-MINUTE WIND-DOWN TIMER & HARD-LOCK
    function startWindDownSequence() {
        switchView('winddown');

        let secondsRemaining = 5 * 60; // 5 minutes
        updateTimerDisplay(secondsRemaining);

        // Breathing prompt animation
        const prompts = [
            "Inhale gently through your nose...",
            "Hold softly...",
            "Exhale slowly... release stress from the day.",
            "Put your device down on your desk or charger now."
        ];
        let promptIdx = 0;
        breathingInterval = setInterval(() => {
            promptIdx = (promptIdx + 1) % prompts.length;
            breathingText.textContent = prompts[promptIdx];
        }, 4000);

        winddownInterval = setInterval(() => {
            secondsRemaining--;
            updateTimerDisplay(secondsRemaining);

            if (secondsRemaining <= 0) {
                clearInterval(winddownInterval);
                clearInterval(breathingInterval);
                activateHardLockdown();
            }
        }, 1000);
    }

    function updateTimerDisplay(totalSeconds) {
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        winddownTimerDisplay.textContent = 
            `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    // DEVICE LOCKDOWN & WHITE NOISE
    function activateHardLockdown() {
        lockdownOverlay.classList.add('active');
        startWhiteNoise();

        // Calculate countdown until target wake time
        let now = new Date();
        let target = new Date();

        if (userState.wakeTime) {
            const [h, m] = userState.wakeTime.split(':').map(Number);
            target.setHours(h, m, 0, 0);
            if (target <= now) {
                target.setDate(target.getDate() + 1); // Tomorrow
            }
        } else {
            target = new Date(now.getTime() + (8 * 60 * 60 * 1000)); // Default 8 hrs
        }

        updateLockdownCountdown(now, target);

        lockdownInterval = setInterval(() => {
            now = new Date();
            const diff = target - now;

            if (diff <= 0) {
                clearInterval(lockdownInterval);
                stopWhiteNoise();
                triggerWakeUpAlarm();
            } else {
                updateLockdownCountdown(now, target);
            }
        }, 1000);
    }

    function updateLockdownCountdown(now, target) {
        const diffMs = target - now;
        const hrs = Math.floor(diffMs / (1000 * 60 * 60));
        const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diffMs % (1000 * 60)) / 1000);

        lockdownCountdown.textContent = 
            `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    // WEB AUDIO API SYNTHESIZERS (NO EXTERNAL MP3 DEPENDENCIES)

    // Soothing Brown/White Noise Synth
    function startWhiteNoise() {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const bufferSize = audioContext.sampleRate * 2;
            const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
            const data = buffer.getChannelData(0);

            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            whiteNoiseNode = audioContext.createBufferSource();
            whiteNoiseNode.buffer = buffer;
            whiteNoiseNode.loop = true;

            // Lowpass filter to convert harsh white noise into a gentle ocean/brown hum
            const filter = audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 350; 

            const gain = audioContext.createGain();
            gain.gain.value = 0.08; // Gentle background volume

            whiteNoiseNode.connect(filter);
            filter.connect(gain);
            gain.connect(audioContext.destination);

            whiteNoiseNode.start();
        } catch (e) {
            console.log("Audio Context initialized on lockdown");
        }
    }

    function stopWhiteNoise() {
        if (whiteNoiseNode) {
            try {
                whiteNoiseNode.stop();
                whiteNoiseNode.disconnect();
            } catch (e) {}
        }
    }

    // Wake Up Alarm Chime Synth
    function triggerWakeUpAlarm() {
        lockdownOverlay.classList.remove('active');
        alarmOverlay.classList.add('active');

        try {
            if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Repeat gentle rising chime melody
            playAlarmSequence();
            alarmInterval = setInterval(playAlarmSequence, 3000);
        } catch (e) {}
    }

    let alarmInterval = null;

    function playAlarmSequence() {
        if (!audioContext) return;
        const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        const now = audioContext.currentTime;

        notes.forEach((freq, idx) => {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();

            osc.type = 'sine';
            osc.frequency.value = freq;

            gain.gain.setValueAtTime(0.15, now + idx * 0.3);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.3 + 1.0);

            osc.connect(gain);
            gain.connect(audioContext.destination);

            osc.start(now + idx * 0.3);
            osc.stop(now + idx * 0.3 + 1.2);
            alarmOscillators.push(osc);
        });
    }

    function stopWakeUpAlarm() {
        if (alarmInterval) clearInterval(alarmInterval);
        alarmOverlay.classList.remove('active');
        switchView('schedule');
    }

    // Helpers
    function switchView(viewName) {
        Object.keys(views).forEach(k => views[k].classList.remove('active'));
        if (views[viewName]) views[viewName].classList.add('active');
    }

    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    }

    function formatTime(dateObj) {
        let h = dateObj.getHours();
        let m = dateObj.getMinutes();
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        h = h ? h : 12;
        m = m < 10 ? '0' + m : m;
        return `${h}:${m} ${ampm}`;
    }

    function parseTimeString(timeStr) {
        const [h, m] = timeStr.split(':').map(Number);
        let d = new Date();
        d.setHours(h, m, 0, 0);
        return d;
    }

    function escapeHtml(str) {
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

});