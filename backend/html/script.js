/**
 * R.I.T.I. AI Assistant — Frontend Controller
 * 
 * Supports two modes:
 *   1. Manual mic button (default, voice mode OFF)
 *   2. Continuous voice mode with "Hey ZiuroHire" wake-phrase detection
 * 
 * Settings (persisted in localStorage):
 *   - ZiuroHireResponseDelay: seconds to wait after speech before sending (default 1.5)
 */

class JarvisAssistant {
    constructor() {
        this.apiUrl = 'http://localhost:8000/chat';
        this.sessionId = null;
        this.isListening = false;
        this.voiceModeEnabled = false;
        this.isSpeaking = false;

        // Response delay (seconds) — read from localStorage
        this.responseDelay = parseFloat(localStorage.getItem('ZiuroHireResponseDelay')) || 1.5;
        this.delayTimer = null;
        this.pendingTranscript = '';

        // DOM Elements
        this.messagesContainer = document.getElementById('chat-messages');
        this.userInput = document.getElementById('user-input');
        this.sendBtn = document.getElementById('send-btn');
        this.micBtn = document.getElementById('mic-btn');
        this.statusText = document.getElementById('status-text');
        this.statusDot = document.getElementById('status-dot');

        // Voice mode elements
        this.voiceModeToggle = document.getElementById('voice-mode-toggle');
        this.voiceHint = document.getElementById('voice-hint');

        // Settings elements
        this.settingsBtn = document.getElementById('settings-btn');
        this.settingsOverlay = document.getElementById('settings-overlay');
        this.settingsCloseBtn = document.getElementById('settings-close-btn');
        this.delaySlider = document.getElementById('delay-slider');
        this.delayValue = document.getElementById('delay-value');

        // Initialize Speech Recognition
        this.recognition = null;
        this.setupRecognition();

        // Initialize Speech Synthesis
        this.synth = window.speechSynthesis;

        // Event Listeners
        this.setupEventListeners();

        // Apply saved settings to UI
        this.delaySlider.value = this.responseDelay;
        this.delayValue.textContent = this.responseDelay + 's';

        this.addMessage('assistant', 'System fully operational. How may I assist you today?');
    }

    // ─── Speech Recognition Setup ───────────────────────────
    setupRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.lang = 'en-US';
            this.recognition.interimResults = false;
            this.recognition.maxAlternatives = 1;

            this.recognition.onstart = () => {
                this.isListening = true;
                if (!this.voiceModeEnabled) {
                    this.micBtn.classList.add('listening');
                }
                this.setUIState('listening');
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[event.results.length - 1][0].transcript.trim();
                console.log(`Speech recognized: ${transcript}`);

                if (this.voiceModeEnabled) {
                    this.handleVoiceModeResult(transcript);
                } else {
                    // Manual mode: send directly
                    this.userInput.value = transcript;
                    this.sendMessage(transcript);
                }
            };

            this.recognition.onspeechend = () => {
                if (!this.voiceModeEnabled) {
                    this.stopListening();
                }
            };

            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                // "no-speech" and "aborted" are expected in continuous mode
                if (event.error === 'no-speech' || event.error === 'aborted') {
                    return;
                }
                if (!this.voiceModeEnabled) {
                    this.stopListening();
                    this.setUIState('error');
                }
            };

            this.recognition.onend = () => {
                this.isListening = false;
                if (!this.voiceModeEnabled) {
                    this.micBtn.classList.remove('listening');
                    this.setUIState('idle');
                } else if (!this.isSpeaking) {
                    // Auto-restart in voice mode (unless we're speaking)
                    this.startContinuousListening();
                }
            };
        } else {
            console.error('Speech Recognition not supported in this browser.');
            this.micBtn.style.display = 'none';
        }
    }

    // ─── Event Listeners ────────────────────────────────────
    setupEventListeners() {
        this.sendBtn.addEventListener('click', () => this.handleSendMessage());
        this.userInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSendMessage();
        });
        this.micBtn.addEventListener('click', () => this.toggleListening());

        // Voice mode toggle
        this.voiceModeToggle.addEventListener('change', (e) => {
            this.toggleVoiceMode(e.target.checked);
        });

        // Settings
        this.settingsBtn.addEventListener('click', () => this.openSettings());
        this.settingsCloseBtn.addEventListener('click', () => this.closeSettings());
        this.settingsOverlay.addEventListener('click', (e) => {
            if (e.target === this.settingsOverlay) this.closeSettings();
        });
        this.delaySlider.addEventListener('input', (e) => {
            this.responseDelay = parseFloat(e.target.value);
            this.delayValue.textContent = this.responseDelay + 's';
            localStorage.setItem('ZiuroHireResponseDelay', this.responseDelay);
        });
    }

    // ─── Voice Mode ─────────────────────────────────────────
    toggleVoiceMode(enabled) {
        this.voiceModeEnabled = enabled;
        console.log(`Voice mode: ${enabled ? 'ON' : 'OFF'}`);

        if (enabled) {
            this.micBtn.classList.add('voice-mode-active');
            this.voiceHint.classList.remove('hidden');
            this.startContinuousListening();
        } else {
            this.micBtn.classList.remove('voice-mode-active');
            this.voiceHint.classList.add('hidden');
            this.stopContinuousListening();
            this.clearPendingTranscript();
            this.setUIState('idle');
        }
    }

    startContinuousListening() {
        if (!this.recognition || this.isSpeaking) return;
        try {
            this.recognition.continuous = true;
            this.recognition.start();
        } catch (e) {
            // Already running — that's fine
            console.log('Recognition already started:', e.message);
        }
    }

    stopContinuousListening() {
        if (this.recognition) {
            this.recognition.continuous = false;
            try { this.recognition.stop(); } catch (e) { }
        }
        this.isListening = false;
    }

    handleVoiceModeResult(transcript) {
        const lower = transcript.toLowerCase();
        const wakePhrase = 'hey ZiuroHire';

        if (lower.startsWith(wakePhrase)) {
            // Strip wake phrase and extract query
            let query = transcript.substring(wakePhrase.length).trim();

            // Also handle "hey ZiuroHire," or "hey ZiuroHire." prefixes
            query = query.replace(/^[,.\s]+/, '');

            if (query.length === 0) {
                // User only said the wake phrase, wait for more
                this.setUIState('activated');
                this.showHint('Listening… say your query after "Hey ZiuroHire".');
                return;
            }

            this.setUIState('activated');
            this.showHint('Wake phrase detected — processing…');

            // Apply response delay
            this.pendingTranscript = query;
            this.clearDelayTimer();
            this.delayTimer = setTimeout(() => {
                const finalQuery = this.pendingTranscript;
                this.pendingTranscript = '';
                if (finalQuery) {
                    this.userInput.value = finalQuery;
                    this.sendMessage(finalQuery);
                }
            }, this.responseDelay * 1000);

        } else {
            // No wake phrase — show hint
            this.showHint("Say <strong>\"Hey ZiuroHire\"</strong> to activate.");
        }
    }

    clearPendingTranscript() {
        this.pendingTranscript = '';
        this.clearDelayTimer();
    }

    clearDelayTimer() {
        if (this.delayTimer) {
            clearTimeout(this.delayTimer);
            this.delayTimer = null;
        }
    }

    showHint(html) {
        this.voiceHint.innerHTML = '🎙️ ' + html;
        this.voiceHint.classList.remove('hidden');
    }

    // ─── Manual Mic Toggle ──────────────────────────────────
    toggleListening() {
        if (this.voiceModeEnabled) {
            // In voice mode, the mic button does nothing special
            return;
        }
        if (this.isListening) {
            this.stopListening();
        } else {
            this.startListening();
        }
    }

    startListening() {
        if (this.recognition) {
            try {
                this.recognition.continuous = false;
                this.recognition.start();
            } catch (e) {
                console.error('Failed to start recognition:', e);
            }
        }
    }

    stopListening() {
        if (this.recognition) {
            try { this.recognition.stop(); } catch (e) { }
        }
        this.isListening = false;
        this.micBtn.classList.remove('listening');
        this.setUIState('idle');
    }

    // ─── UI State Management ────────────────────────────────
    setUIState(state) {
        // Update status text
        const stateLabels = {
            idle: 'SYSTEM ONLINE',
            listening: 'LISTENING…',
            activated: 'WAKE PHRASE DETECTED',
            thinking: 'THINKING…',
            speaking: 'SPEAKING…',
            error: 'SYSTEM ERROR'
        };
        this.statusText.innerText = stateLabels[state] || 'SYSTEM ONLINE';

        // Update status dot class
        this.statusDot.className = 'status-dot';
        if (state !== 'idle' && state !== 'error') {
            this.statusDot.classList.add('state-' + state);
        }

        // Update orb
        if (window.jarvisOrb) {
            window.jarvisOrb.setState(state);
        }
    }

    // ─── Send Message ───────────────────────────────────────
    handleSendMessage() {
        const message = this.userInput.value.trim();
        if (message) {
            this.sendMessage(message);
            this.userInput.value = '';
        }
    }

    async sendMessage(message) {
        this.addMessage('user', message);
        this.setUIState('thinking');

        // Pause continuous listening while processing
        if (this.voiceModeEnabled) {
            this.stopContinuousListening();
        }

        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message,
                    session_id: this.sessionId
                })
            });

            if (!response.ok) throw new Error('API request failed');

            const data = await response.json();
            this.sessionId = data.session_id;

            this.addMessage('assistant', data.response);
            this.speak(data.response);

        } catch (error) {
            console.error('Error:', error);
            this.addMessage('assistant', 'Forgive me. I am having trouble connecting to the mainframe.');
            this.setUIState('error');

            // Resume listening in voice mode after error
            if (this.voiceModeEnabled) {
                setTimeout(() => {
                    this.setUIState('listening');
                    this.startContinuousListening();
                }, 2000);
            }
        }
    }

    // ─── Chat Messages ──────────────────────────────────────
    addMessage(role, text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;

        const label = document.createElement('span');
        label.className = 'message-label';
        label.innerText = role === 'user' ? 'YOU' : 'ZiuroHire';

        const content = document.createElement('p');
        content.innerText = text;

        messageDiv.appendChild(label);
        messageDiv.appendChild(content);

        this.messagesContainer.appendChild(messageDiv);
        this.messagesContainer.scrollTo({
            top: this.messagesContainer.scrollHeight,
            behavior: 'smooth'
        });
    }

    // ─── Speech Synthesis ───────────────────────────────────
    speak(text) {
        if (!this.synth) return;

        // Stop recognition while speaking (avoid echo)
        this.isSpeaking = true;
        if (this.voiceModeEnabled) {
            this.stopContinuousListening();
        }

        this.synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);

        // Try to find a good voice
        const voices = this.synth.getVoices();
        const preferredVoice = voices.find(v =>
            v.name.includes('Daniel') || v.name.includes('Google UK English Male')
        ) || voices[0];
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.pitch = 0.9;
        utterance.rate = 1.0;

        utterance.onstart = () => {
            this.setUIState('speaking');
        };

        utterance.onend = () => {
            this.isSpeaking = false;
            if (this.voiceModeEnabled) {
                this.setUIState('listening');
                this.startContinuousListening();
            } else {
                this.setUIState('idle');
            }
        };

        utterance.onerror = () => {
            this.isSpeaking = false;
            if (this.voiceModeEnabled) {
                this.setUIState('listening');
                this.startContinuousListening();
            } else {
                this.setUIState('idle');
            }
        };

        // Simulated volume for orb animation
        const volumeInterval = setInterval(() => {
            if (this.synth.speaking && window.jarvisOrb) {
                window.jarvisOrb.setVolume(0.5 + Math.random() * 0.5);
            } else {
                clearInterval(volumeInterval);
                if (window.jarvisOrb) window.jarvisOrb.setVolume(0);
            }
        }, 100);

        this.synth.speak(utterance);
    }

    // ─── Settings Modal ─────────────────────────────────────
    openSettings() {
        this.settingsOverlay.classList.remove('hidden');
    }

    closeSettings() {
        this.settingsOverlay.classList.add('hidden');
    }
}

// Initialize Assistant
document.addEventListener('DOMContentLoaded', () => {
    window.assistant = new JarvisAssistant();
});

// Need to call getVoices once to populate the list in some browsers
window.speechSynthesis.getVoices();
