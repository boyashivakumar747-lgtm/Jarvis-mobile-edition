// ===== 1. API KEY (Safe: browser లో మాత్రమే) =====
let API_KEY = localStorage.getItem('jarvis_key');
if (!API_KEY) {
    API_KEY = prompt('Enter your Gemini API Key:');
    if (API_KEY) localStorage.setItem('jarvis_key', API_KEY.trim());
}

// ===== 2. SMART MODELS (ఒకటి fail అయితే next auto try) =====
const MODELS = ["gemini-2.5-flash", "gemini-flash-latest"];
const chat = document.getElementById('chat');
const input = document.getElementById('msg');
const micBtn = document.getElementById('mic-btn');

// ===== 3. GEMINI BRAIN (auto-fallback) =====
async function callGemini(p) {
    let lastErr;
    for (const m of MODELS) {
        try {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${API_KEY}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ contents: [{ parts: [{ text: p }] }] })
                }
            );
            const data = await res.json();
            
            if (data.error) {
                lastErr = new Error(data.error.message);
                // Line break లేకుండా ఒకే లైన్‌లో Regex
                if (/high demand|temporar|quota|rate|unavailable|no longer available|deprecated|not found/i.test(data.error.message)) {
                    continue;
                }
                throw lastErr;
            }
            
            return data.candidates[0].content.parts[0].text;
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr;
}

async function askGemini(p) {
    if (!API_KEY) {
        add('J.A.R.V.I.S: API Key లేదు. పేజీని Refresh చేసి Key ఇవ్వండి.', 'ai');
        return;
    }
    add('J.A.R.V.I.S: Thinking...', 'ai');
    try {
        const reply = await callGemini(p);
        chat.lastChild.innerText = 'J.A.R.V.I.S: ' + reply;
        speak(reply); // reply వచ్చిన వెంటనే VOICE
    } catch (e) {
        chat.lastChild.innerText = 'J.A.R.V.I.S: ERROR - ' + e.message;
    }
}

// ===== 4. SPEECH RECOGNITION (వినడం - Safe Check తో) =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
    const rec = new SR();
    rec.lang = 'en-US'; // Telugu కి 'te-IN' మార్చుకోవచ్చు

    rec.onresult = (e) => {
        const t = e.results[0][0].transcript;
        add('YOU: ' + t, 'user');
        askGemini(t);
    };

    micBtn.onclick = () => {
        try {
            rec.start();
            micBtn.innerText = 'LISTENING...';
        } catch (err) {
            console.warn("Mic already active:", err);
        }
    };

    rec.onerror = (e) => {
        micBtn.innerText = '🎙️';
        add('J.A.R.V.I.S: Mic Error - ' + e.error, 'ai');
    };

    rec.onend = () => {
        micBtn.innerText = '🎙️';
    };
} else {
    micBtn.disabled = true;
    micBtn.title = "Speech Recognition not supported in this browser";
}

// ===== 5. TEXT-TO-SPEECH (మాట్లాడటం) =====
let voices = [];
function loadVoices() {
    voices = speechSynthesis.getVoices();
}
loadVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(t) {
    speechSynthesis.cancel(); // పాత వాయిస్ ఇంకా మాట్లాడుతుంటే ఆపేస్తుంది
    const u = new SpeechSynthesisUtterance(t);
    u.rate = 1.05;
    u.pitch = 0.85;
    const v = voices.find(v => v.lang.startsWith('en'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
}

// ===== 6. TEXT SEND BUTTON & ENTER KEY =====
function sendMessage() {
    const t = input.value.trim();
    if (!t) return;
    add('YOU: ' + t, 'user');
    input.value = '';
    askGemini(t);
}

document.getElementById('send').onclick = sendMessage;

// Enter నొక్కినా మెసేజ్ వెళ్ళేలా (Bonus)
input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

function add(t, w) {
    const d = document.createElement('div');
    d.className = 'msg ' + w; // ఒకే లైన్‌లోకి మార్చబడింది
    d.innerText = t;
    chat.appendChild(d);
    chat.scrollTop = chat.scrollHeight;
}
