# FIFA World Cup 2026 - AI Stadium Operations & Fan Companion

[![FIFA World Cup 2026](https://img.shields.io/badge/FIFA-World%20Cup%202026-blue.svg)](https://www.fifa.com/)
[![Google GenAI](https://img.shields.io/badge/Google-GenAI%20Hackathon-green.svg)](https://ai.google/)
[![Tech Stack](https://img.shields.io/badge/Tech-HTML5%20%7C%20CSS3%20%7C%20JS%20(ES6%2B)-orange.svg)]()
[![Aesthetics](https://img.shields.io/badge/UI%2FUX-Premium%20Dark%20%7C%20Glassmorphism-purple.svg)]()

An intelligent, real-time stadium operations command center and personalized visitor assistant designed for the FIFA World Cup 2026. Powered by Google's Gemini 2.5 Flash API, this solution optimizes crowd throughput, automates incident response, provides emergency tactical plans, and upgrades the attendee experience through context-aware artificial intelligence.

---

## 📖 Project Overview

Managing stadium operations for major tournaments like the FIFA World Cup 2026 presents massive logistics challenges: bottlenecked security gates, concourse congestion during sudden weather changes, and delayed response times for emergencies. 

This project demonstrates a dual-mode solution powered by Google Gemini reasoning nodes:
1. **Operations Command Center**: Enables stadium staff to monitor crowd densities, interact with an AI Co-Pilot generating real-time traffic directives, and prioritize incident dispatches.
2. **Fan Companion Portal**: Provides fans with dynamic matchday timelines, seat navigation, real-time restroom/food-court wait times, and an AI chat assistant with visual reasoning steps.

---

## ✨ Features

### 💻 1. Operations Command Center
*   **Live Telemetry Visualizer**: HTML5 Canvas-based map illustrating crowd flow animations (approaching, queuing, concourses, and seating zones).
*   **Gemini Live Co-Pilot**: Feed of real-time AI reasoning logs that analyzes bottlenecks and constructs actionable operational recommendations with confidence ratings.
*   **AI Congestion Forecasting**: Estimates checkpoint traffic loads in 30 minutes to proactively prevent bottlenecks.
*   **GenAI Tactical Dispatch**: Generates safe evacuation route plans, drafts multilingual screen public announcements, and optimizes staff deployment on-demand.
*   **Incident Response Desk**: Prioritized queue triaging incidents (medical, maintenance, security) and showing automated staff routing.

### 📱 2. Fan Companion Portal
*   **Smart Matchday Timeline**: Personalized chronological plan based on gates, seat sections, and arrival transit choices.
*   **Multilingual Support**: Quick-translation channels in English, Spanish (Español), Portuguese (Português), and French (Français).
*   **Facility Queue Telemetry**: Live indicators of restroom and concession stall wait times, suggesting the fastest options.
*   **GenAI Assistant (Chatbot)**: Handles natural-language fan inquiries, displaying Gemini's structured thought processes before delivering the final guide.

### ⚙️ 3. Scenario Sandbox & UI Sonification
*   **Interactive Simulator**: Allows staff to trigger real-world matchday stress-tests:
    *   *Normal Flow*: Standard tournament entry parameters.
    *   *Gate A Bottleneck*: Turnstile failure causing crowd density queues; AI suggests dynamic gate redirection.
    *   *Sudden Downpour*: Spectators evacuated to sheltered concourses; concession demand spikes.
    *   *Medical Alert*: Emergency dispatch of a medical unit particle navigating directly to the victim.
*   **Synthesized Sonification**: Custom-built Web Audio API synth tones producing UI auditory alerts and beeps.

---

## 🛠️ Technologies Used

| Technology | Purpose |
| :--- | :--- |
| **HTML5** | Clean, semantic document structure. |
| **Vanilla CSS3** | Design tokens, glassmorphism card UI, animations, & responsive layouts. |
| **Vanilla JavaScript (ES6+)** | State management, sandbox simulation runner, and chatbot engine. |
| **Google Gemini API** | Real-time GenAI completions via `gemini-2.5-flash` model endpoint. |
| **HTML5 Canvas API** | Performant rendering of live stadium telemetry and animated crowd flows. |
| **Web Audio API** | Real-time synthesis of custom UI sonification cues (clicks, beeps, alarms). |
| **Lucide Icons** | Premium vector iconography. |
| **Google Fonts** | Elegant typography utilizing *Outfit* (headers) and *Inter* (body & metrics). |

---

## 📂 Folder Structure

```text
FIFA-Stadium-Operations/
├── index.html                  # Main entry point (loads css/style.css & js/app.js)
├── README.md                   # Project documentation & walkthrough
├── css/
│   └── style.css               # Premium design system tokens, glassmorphic UI, and animations
├── js/
│   └── app.js                  # Simulator loop, canvas rendering, Gemini API, and synth
├── assets/
│   ├── images/                 # Project images
│   ├── icons/                  # SVG and Lucide icon assets
│   └── sounds/                 # Sound elements
└── docs/                       # Technical documentations
```

---

## 🚀 Installation & Running the Project

### Prerequisites
The application is fully client-side and requires **no external servers, databases, or npm dependencies**.

### Running Steps
1. Clone or download this project folder to your local filesystem.
2. Open the directory and launch the application:
   *   **Option A**: Double-click [index.html](file:///C:/Users/sowmiya/.gemini/antigravity/scratch/fifa-stadium-ops/index.html) to open it directly in any modern browser.
   *   **Option B (Recommended)**: Launch a simple local development server to ensure correct Web Audio API context loading:
       ```bash
       # Using Python
       python -m http.server 8000
       
       # Or using Node.js
       npm install -g serve
       serve .
       ```
       Then navigate to `http://localhost:8000` or `http://localhost:3000` in your web browser.

3. Configure your **Gemini API Key** by clicking the gear settings icon in the top header to connect to the real-time model.

---

## 📄 License
Distributed under the MIT License. See `LICENSE` for more information.

---

## 🏆 Credits
*   **Design Inspiration**: Apple design guidelines, Stripe dashboards, and Linear's clean interface patterns.
*   **Google Gemini Team**: For AI Co-Pilot concept models.
*   **FIFA World Cup 26 Host Committee**: Reference layout patterns.
