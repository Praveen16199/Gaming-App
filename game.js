const config = {
    acceleration: 0.2,
    deceleration: 0.15,
    maxSpeed: 10,
    stations: [
        { name: "Green Valley", distance: 0 },
        { name: "Central Hub", distance: 2000 },
        { name: "Seaside Junction", distance: 4500 },
        { name: "Mountain Peak", distance: 7000 }
    ],
    bgTrainInterval: [3000, 7000],
    stationStayDuration: 5000,
    signalCycle: { red: 5000, green: 15000 } // Signal timing
};

let state = {
    phase: 'intro',
    speed: 0,
    position: 0,
    isBraking: true, // Manual control: defaults to braking (not pushing throttle)
    signal: 'green',
    lastFrameTime: 0,
    currentStationIndex: 0,
    isAtStation: true,
    stayStartTime: null,
    countdown: 0,
    lastSignalToggle: Date.now()
};

// Audio Context for Horn
let audioCtx = null;

// DOM Elements
const screens = {
    intro: document.getElementById('intro-screen'),
    game: document.getElementById('game-screen'),
    result: document.getElementById('result-screen')
};

const elements = {
    startBtn: document.getElementById('start-btn'),
    actionBtn: document.getElementById('action-btn'),
    signalToggleBtn: document.getElementById('signal-toggle-btn'), // Still clickable for manual override
    speedVal: document.getElementById('speed-val'),
    stationVal: document.getElementById('station-val'),
    countdownContainer: document.getElementById('countdown-container'),
    countdownVal: document.getElementById('countdown-val'),
    signalLight: document.getElementById('signal-light'),
    signalText: document.getElementById('signal-text'),
    train: document.getElementById('train-container'),
    track: document.getElementById('track-layer'),
    notifBanner: document.getElementById('notification-banner'),
    notifText: document.getElementById('notif-text'),
    restartBtns: document.querySelectorAll('.restart-btn'),
    resultTitle: document.getElementById('result-title'),
    resultMsg: document.getElementById('result-msg'),
    bgTracks: [
        document.querySelector('[data-track="1"]'),
        document.querySelector('[data-track="2"]')
    ]
};

// Initialization
function init() {
    elements.startBtn.addEventListener('click', startGame);

    // MANUAL CONTROL: Restore Throttle
    elements.actionBtn.addEventListener('mousedown', () => {
        if (state.isAtStation && state.countdown <= 0) leaveStation();
        state.isBraking = false;
    });
    elements.actionBtn.addEventListener('mouseup', () => state.isBraking = true);

    // Mobile Touch Support
    elements.actionBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (state.isAtStation && state.countdown <= 0) leaveStation();
        state.isBraking = false;
    });
    elements.actionBtn.addEventListener('touchend', () => state.isBraking = true);

    // Audio Context Initializer (User Gesture required)
    window.addEventListener('keydown', (e) => {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (e.key.toLowerCase() === 'h') startHorn();
    });
    window.addEventListener('keyup', (e) => {
        if (e.key.toLowerCase() === 'h') stopHorn();
    });

    elements.signalToggleBtn.addEventListener('click', () => {
        state.signal = state.signal === 'green' ? 'red' : 'green';
        state.lastSignalToggle = Date.now();
        updateSignalUI();
    });

    elements.restartBtns.forEach(btn => btn.addEventListener('click', resetGame));

    requestAnimationFrame(gameLoop);
    scheduleBgTrain(0);
    scheduleBgTrain(1);
}

function startGame() {
    switchScreen('game');
    state.phase = 'playing';
    state.stayStartTime = Date.now();
    updateStationUI();
    updateSignalUI();
}

function switchScreen(screenName) {
    Object.keys(screens).forEach(key => {
        screens[key].classList.add('hidden');
    });
    screens[screenName].classList.remove('hidden');
}

function updateSignalUI() {
    elements.signalLight.className = `signal ${state.signal}`;
    elements.signalLight.style.boxShadow = `0 0 20px var(--${state.signal === 'red' ? 'danger' : 'success'})`;
    elements.signalText.textContent = state.signal === 'red' ? 'STOP' : 'PROCEED';
    elements.signalText.style.color = state.signal === 'red' ? 'var(--danger)' : 'var(--success)';
}

// Horn Implementation
let hornOsc1 = null;
let hornOsc2 = null;
let hornGain = null;

function startHorn() {
    if (state.phase !== 'playing') return;
    if (hornOsc1) return; // Already blowing

    elements.train.classList.add('horn-active');

    hornGain = audioCtx.createGain();
    hornGain.gain.setValueAtTime(0, audioCtx.currentTime);
    hornGain.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 0.1);

    hornOsc1 = audioCtx.createOscillator();
    hornOsc1.type = 'sawtooth';
    hornOsc1.frequency.setValueAtTime(220, audioCtx.currentTime); // Low train whistle

    hornOsc2 = audioCtx.createOscillator();
    hornOsc2.type = 'sawtooth';
    hornOsc2.frequency.setValueAtTime(225, audioCtx.currentTime); // Slight detune for richness

    hornOsc1.connect(hornGain);
    hornOsc2.connect(hornGain);
    hornGain.connect(audioCtx.destination);

    hornOsc1.start();
    hornOsc2.start();
}

function stopHorn() {
    if (!hornOsc1) return;

    elements.train.classList.remove('horn-active');

    const releaseTime = audioCtx.currentTime + 0.2;
    hornGain.gain.linearRampToValueAtTime(0, releaseTime);

    hornOsc1.stop(releaseTime);
    hornOsc2.stop(releaseTime);

    hornOsc1 = null;
    hornOsc2 = null;
}

function scheduleBgTrain(trackIndex) {
    const delay = Math.random() * (config.bgTrainInterval[1] - config.bgTrainInterval[0]) + config.bgTrainInterval[0];
    setTimeout(() => {
        spawnBgTrain(trackIndex);
        scheduleBgTrain(trackIndex);
    }, delay);
}

function spawnBgTrain(trackIndex) {
    const isReversed = trackIndex === 1;
    const track = elements.bgTracks[trackIndex];
    if (!track) return;

    const train = document.createElement('div');
    train.className = `bg-train moving-bg ${isReversed ? 'reversed' : ''}`;
    const coachCount = Math.floor(Math.random() * 3) + 2;

    let html = '';
    if (!isReversed) html += '<div class="car loco"></div>';
    for (let i = 0; i < coachCount; i++) html += '<div class="car coach"></div>';
    if (isReversed) html += '<div class="car loco"></div>';

    train.innerHTML = html;
    track.appendChild(train);

    const duration = isReversed ? 6000 : 8000;
    train.style.animation = `${isReversed ? 'bgTrainReverse' : 'bgTrainForward'} ${duration}ms linear forwards`;

    setTimeout(() => {
        if (train.parentNode) train.remove();
    }, duration + 100);
}

function gameLoop(timestamp) {
    if (state.phase === 'playing') {
        const deltaTime = timestamp - (state.lastFrameTime || timestamp);
        state.lastFrameTime = timestamp;

        updateAutomatedSignals();
        updatePhysics();
        updateUI();
        checkRules();
    }
    requestAnimationFrame(gameLoop);
}

function updateAutomatedSignals() {
    const now = Date.now();
    const cycle = state.signal === 'red' ? config.signalCycle.red : config.signalCycle.green;

    if (now - state.lastSignalToggle > cycle) {
        state.signal = state.signal === 'green' ? 'red' : 'green';
        state.lastSignalToggle = now;
        updateSignalUI();
    }
}

function updatePhysics() {
    // MANUAL CONTROL: Only move if signal is GREEN and user is pressing THROTTLE (isBraking is false)
    if (!state.isBraking && !state.isAtStation && state.signal === 'green') {
        state.speed = Math.min(state.speed + config.acceleration, config.maxSpeed);
    } else {
        // Naturally slow down if no throttle or blocked
        state.speed = Math.max(state.speed - config.deceleration, 0);
    }

    if (!state.isAtStation) {
        state.position += state.speed;
    }

    // Visual Updates
    const trackPos = -(state.position % 45);
    elements.track.style.transform = `translateX(${trackPos}px)`;

    if (state.speed > 0.1) {
        elements.train.classList.add('moving');
    } else {
        elements.train.classList.remove('moving');
    }
}

function updateUI() {
    const status = state.isAtStation ? 'STATIONARY' : (state.speed > 0.1 ? `${Math.round(state.speed * 10)} KM/H` : 'IDLE');
    elements.speedVal.textContent = status;

    if (state.isAtStation) {
        const elapsed = Date.now() - state.stayStartTime;
        const remaining = Math.max(0, config.stationStayDuration - elapsed);
        state.countdown = Math.ceil(remaining / 1000);

        elements.countdownContainer.classList.remove('hidden');
        elements.countdownVal.textContent = `${state.countdown}s`;

        if (remaining <= 0) {
            if (state.signal === 'green') {
                showNotification('READY TO DEPART - PRESS ACCELERATE', 'var(--success)');
            } else {
                showNotification('SIGNAL RED: WAIT FOR GREEN', 'var(--warning)');
            }
        } else {
            showNotification(`STATION STOP: ${config.stations[state.currentStationIndex].name}`, 'var(--success)');
        }
    } else {
        elements.countdownContainer.classList.add('hidden');
        if (state.signal === 'red') {
            showNotification('SIGNAL IS RED', 'var(--danger)');
        } else if (state.isBraking && state.speed > 1) {
            showNotification('BRAKING', 'var(--text-dim)');
        } else {
            hideNotification();
        }
    }

    elements.actionBtn.textContent = state.isAtStation ? 'GO' : (state.isBraking ? 'ACCELERATE' : 'ACCELERATING...');
    elements.actionBtn.style.background = state.isBraking ? 'var(--glass-bg)' : 'var(--accent)';
}

function leaveStation() {
    state.isAtStation = false;
    state.stayStartTime = null;
    hideNotification();
}

function checkRules() {
    const nextStationIdx = state.currentStationIndex + 1;
    if (nextStationIdx < config.stations.length) {
        const station = config.stations[nextStationIdx];

        if (state.position >= station.distance && !state.isAtStation) {
            state.currentStationIndex = nextStationIdx;
            state.isAtStation = true;
            state.speed = 0;
            state.isBraking = true; // Force brake to stop
            state.stayStartTime = Date.now();
            updateStationUI();
        }
    }

    if (state.currentStationIndex === config.stations.length - 1 && state.isAtStation) {
        setTimeout(() => endGame('JOURNEY COMPLETE', 'You reached the destination successfully!', false), 2000);
    }
}

function updateStationUI() {
    const nextStation = config.stations[state.currentStationIndex + 1];
    elements.stationVal.textContent = nextStation ? `NEXT: ${nextStation.name}` : `FINAL STOP`;
}

function showNotification(text, color) {
    elements.notifBanner.classList.remove('hidden');
    elements.notifText.textContent = text;
    elements.notifBanner.style.borderColor = color;
}

function hideNotification() {
    elements.notifBanner.classList.add('hidden');
}

function endGame(title, msg, isFailure) {
    state.phase = 'result';
    elements.resultTitle.textContent = title;
    elements.resultMsg.textContent = msg;
    elements.resultTitle.style.color = isFailure ? 'var(--danger)' : 'var(--success)';
    switchScreen('result');
}

function resetGame() {
    state = {
        phase: 'intro',
        speed: 0,
        position: 0,
        isBraking: true,
        signal: 'green',
        lastFrameTime: 0,
        currentStationIndex: 0,
        isAtStation: true,
        stayStartTime: null,
        countdown: 0,
        lastSignalToggle: Date.now()
    };
    elements.bgTracks.forEach(track => {
        if (track) {
            while (track.firstChild) track.removeChild(track.firstChild);
        }
    });
    hideNotification();
    updateStationUI();
    updateSignalUI();
    switchScreen('intro');
}

init();
