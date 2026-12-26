# 🔐 Password Manager

A secure password vault built with React 19 + Vite + Firebase. Sign up, log in, and store your passwords encrypted — only you can read them.

## Features
- 🔑 **Email/Password Auth** — sign up, log in, log out, and reset a forgotten password (Firebase Auth)
- 🔒 **Encrypted Vault** — passwords are AES-256 encrypted in your browser with a key derived from your login password (PBKDF2, 10,000 iterations) before being saved to Firestore
- 📁 **Folders** — organise passwords into General, Social, Bank, Work, and Gaming
- 🔍 **Search** — find a saved password instantly
- 🌙 **Dark Mode** — dark theme by default, saved with your vault
- ⏱️ **Auto-Logout** — logs you out after 2 minutes idle
- ✅ **Password Rules** — new passwords must be 8+ characters with a special character
- 💾 **Cloud Sync** — your encrypted vault syncs with Firestore, so it follows you to any device

## Tech Stack
- React 19 + Vite
- Firebase Auth + Cloud Firestore
- crypto-js (AES + PBKDF2)
- Tailwind CSS

## Setup
```bash
npm install
cp .env.example .env
# fill in your Firebase web app config in .env
npm run dev
```

### Firebase setup
1. Create a project at https://console.firebase.google.com
2. Enable **Authentication → Email/Password**
3. Create a **Firestore Database**
4. Copy the web app config values into `.env` (see `.env.example`)

## Security notes
- Passwords are encrypted **before** they leave your browser — Firebase only ever stores the encrypted vault.
- Your `.env` file holds Firebase config and is never committed (see `.gitignore`).
- The Firebase `apiKey` in the config is a public client identifier, not a secret — real security comes from Firestore rules plus the encryption key.
