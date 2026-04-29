# 🌐 Agentic Website Cloner

An AI-powered full-stack web application that clones websites by simply entering a URL.  
The system scrapes the target website, extracts its structure and styles, processes the data using vector embeddings, and uses Generative AI to recreate the website code in **HTML, CSS, and JavaScript**. :contentReference[oaicite:0]{index=0}

---

## 📌 Project Overview

Building websites from scratch can take time. This project automates the process by analyzing an existing website and generating a clone of it.

Users only need to paste a website URL, and the platform returns the recreated frontend code with separate tabs for:

- HTML
- CSS
- JavaScript

This project combines **Web Scraping + Vector Database + Embeddings + Generative AI + React UI** into one intelligent system.

---

## 🚀 Key Features

- 🌍 Clone any website by entering its URL
- 🕷️ Scrape website HTML, CSS, and images automatically
- 🧠 Convert scraped data into embeddings
- 📦 Store vectors in Qdrant vector database
- 🤖 Use Gemini AI to generate clean clone code
- 🎨 Interactive frontend built with React
- 📄 Separate output tabs for HTML, CSS, JS
- ⚡ Fast API-based architecture using Express.js

---

## 🛠️ Tech Stack

### Frontend
- React.js
- JavaScript
- Fetch API

### Backend
- Node.js
- Express.js
- Body Parser
- CORS

### AI / Data Layer
- Puppeteer (Web scraping)
- Qdrant Vector Database
- OpenAI Embeddings
- Gemini 1.5 Flash API
- LangChain

---

## 🧠 How It Works

### Step 1: User Inputs URL
The user enters a website link into the React frontend.

### Step 2: Website Scraping
Using Puppeteer, the backend opens the website and extracts:

- Full HTML
- CSS files
- Inline styles
- Image URLs

### Step 3: Chunking Data
Large website content is split into smaller chunks.

### Step 4: Generate Embeddings
Each chunk is converted into vector embeddings using OpenAI Embeddings.

### Step 5: Store in Qdrant
Vectors are stored in Qdrant for semantic retrieval.

### Step 6: Relevant Context Search
The most relevant chunks are retrieved based on the website query.

### Step 7: AI Code Generation
Gemini AI uses the retrieved data to generate:

- `index.html`
- `style.css`
- `script.js`

### Step 8: Show Results
The generated code is displayed in the frontend editor tabs.

---

## 📂 Project Structure

```bash
website-cloner/
│── client/
│   └── src/
│       └── App.jsx
│
│── backend/
│   └── server.js
│
│── .env
│── package.json