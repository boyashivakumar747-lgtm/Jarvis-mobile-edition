// =======================================
// J.A.R.V.I.S AI ASSISTANT
// Gemini + Chat + Voice + Image + Memory
// =======================================

// 1. GEMINI API KEY

let API_KEY = localStorage.getItem("jarvis_key");

if (!API_KEY) {
    API_KEY = prompt("Enter your Gemini API Key:");

    if (API_KEY) {
        API_KEY = API_KEY.trim();
        localStorage.setItem("jarvis_key", API_KEY);
    }
}

// 2. GEMINI MODEL

const MODEL = "gemini-3.8-flash";

const API_URL =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// 3. HTML ELEMENTS

const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const sendBtn = document.getElementById("send");
const micBtn = document.getElementById("mic-btn");
const camBtn = document.getElementById("cam-btn");
const clearBtn = document.getElementById("clear-btn");
const imgInput = document.getElementById("img-input");

// 4. MEMORY SYSTEM

let MEMORY = [];

try {
    MEMORY = JSON.parse(
        localStorage.getItem("jarvis_memory") || "[]"
    );
} catch (error) {
    MEMORY = [];
}

function saveMemory() {
    localStorage.setItem(
        "jarvis_memory",
        JSON.stringify(MEMORY)
    );
}

function add(text, type) {
    const div = document.createElement("div");

    div.className = "msg " + type;
    div.textContent = text;

    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;

    return div;
}

// Restore previous messages

MEMORY.forEach(message => {
    add(
        (message.role === "user" ? "YOU: " : "J.A.R.V.I.S: ") +
        message.text,
        message.role === "user" ? "user" : "ai"
    );
});

// 5. GEMINI AI BRAIN

async function callGemini(promptText) {

    if (!API_KEY) {
        throw new Error("API key missing. Reload and enter your key.");
    }

    const history = MEMORY.slice(-12).map(message => ({
        role: message.role,
        parts: [{ text: message.text }]
    }));

    history.push({
        role: "user",
        parts: [{ text: promptText }]
    });

    const response = await fetch(API_URL + "?key=" + encodeURIComponent(API_KEY), {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            systemInstruction: {
                parts: [{
                    text: "You are J.A.R.V.I.S, a helpful AI assistant. Give clear and useful answers. Reply in the language used by the user."
                }]
            },
            contents: history
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error?.message || "Gemini API request failed."
        );
    }

    const reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("");

    if (!reply) {
        throw new Error("Gemini returned an empty response.");
    }

    return reply;
}

// 6. CHAT FUNCTION

async function askGemini(question) {

    const loading = add(
        "J.A.R.V.I.S: Thinking...",
        "ai"
    );

    try {

        const reply = await callGemini(question);

        MEMORY.push({
            role: "user",
            text: question
        });

        MEMORY.push({
            role: "model",
            text: reply
        });

        MEMORY = MEMORY.slice(-30);

        saveMemory();

        loading.textContent = "J.A.R.V.I.S: " + reply;

        speak(reply);

    } catch (error) {

        loading.textContent =
            "ERROR: " + error.message;

        console.error(error);
    }
}

// 7. IMAGE UPLOAD AND VISION

camBtn.addEventListener("click", () => {
    imgInput.click();
});

imgInput.addEventListener("change", async () => {

    const file = imgInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        add("Please select an image.", "ai");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        add("Please select an image smaller than 5 MB.", "ai");
        imgInput.value = "";
        return;
    }

    const question =
        input.value.trim() || "Describe this image.";

    input.value = "";

    add("YOU: [IMAGE] " + question, "user");

    const loading = add(
        "J.A.R.V.I.S: Analyzing image...",
        "ai"
    );

    try {

        const base64 = await new Promise((resolve, reject) => {

            const reader = new FileReader();

            reader.onload = () => {
                resolve(reader.result.split(",")[1]);
            };

            reader.onerror = () => {
                reject(new Error("Unable to read image."));
            };

            reader.readAsDataURL(file);
        });

        const response = await fetch(
            API_URL + "?key=" + encodeURIComponent(API_KEY),
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    contents: [{
                        role: "user",
                        parts: [
                            { text: question },
                            {
                                inlineData: {
                                    mimeType: file.type,
                                    data: base64
                                }
                            }
                        ]
                    }]
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error?.message || "Image request failed."
            );
        }

        const reply = data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("");

        if (!reply) {
            throw new Error("No image response received.");
        }

        loading.textContent = "J.A.R.V.I.S: " + reply;

        speak(reply);

    } catch (error) {

        loading.textContent = "IMAGE ERROR: " + error.message;

        console.error(error);

    } finally {
        imgInput.value = "";
    }
});

// 8. VOICE RECOGNITION

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition) {

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    micBtn.addEventListener("click", () => {

        try {
            recognition.start();
            micBtn.textContent = "LISTENING...";
        } catch (error) {
            add("Voice recognition is already running.", "ai");
        }
    });

    recognition.onresult = event => {

        const spokenText =
            event.results[0][0].transcript;

        add("YOU: " + spokenText, "user");

        askGemini(spokenText);
    };

    recognition.onerror = event => {
        add("VOICE ERROR: " + event.error, "ai");
    };

    recognition.onend = () => {
        micBtn.textContent = "MIC";
    };

} else {

    micBtn.addEventListener("click", () => {
        add("Voice recognition is not supported in this browser.", "ai");
    });
}

// 9. VOICE RESPONSE

function speak(text) {

    if (!window.speechSynthesis) return;

    speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-IN";
    speech.rate = 1;
    speech.pitch = 0.9;

    speechSynthesis.speak(speech);
}

// 10. SEND MESSAGE

sendBtn.addEventListener("click", () => {

    const question = input.value.trim();

    if (!question) return;

    add("YOU: " + question, "user");

    input.value = "";

    askGemini(question);
});

// Enter key

input.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        event.preventDefault();
        sendBtn.click();
    }
});

// 11. CLEAR MEMORY

clearBtn.addEventListener("click", () => {

    MEMORY = [];

    saveMemory();

    chat.innerHTML = "";

    add("J.A.R.V.I.S: Memory cleared.", "ai");
});

// 12. SYSTEM START

console.log("J.A.R.V.I.S SYSTEM READY.");

              
