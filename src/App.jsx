import { useState, useEffect, useRef } from "react";
import "./animations.css";
import CryptoJS from "crypto-js";
import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail, // <-- Naya import
} from "firebase/auth";
import { doc, setDoc, getDoc, deleteDoc } from "firebase/firestore";

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [sessionKey, setSessionKey] = useState(null);
  const [inputEmail, setInputEmail] = useState("");
  const [inputPassword, setInputPassword] = useState("");
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [toast, setToast] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const [passwords, setPasswords] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [darkMode, setDarkMode] = useState(true);
  const [selectedFolder, setSelectedFolder] = useState("All"); // <-- Naya

  const [website, setWebsite] = useState("");
  const [username, setUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [folder, setFolder] = useState("General"); // <-- Naya
  const [showPasswords, setShowPasswords] = useState({});
  const [editingId, setEditingId] = useState(null);
  const fileInputRef = useRef(null);
  const isFirstRender = useRef(true);
  const logoutTimerRef = useRef(null);

  const FOLDERS = ["All", "General", "Social", "Bank", "Work", "Gaming"]; // <-- Naye Folders

  const deriveKey = (password, salt) => {
    return CryptoJS.PBKDF2(password, salt, {
      keySize: 256 / 32,
      iterations: 10000,
    }).toString();
  };
  const encryptData = (data, secret) =>
    CryptoJS.AES.encrypt(JSON.stringify(data), secret).toString();
  const decryptData = (cipherText, secret) => {
    try {
      const bytes = CryptoJS.AES.decrypt(cipherText, secret);
      const decrypted = bytes.toString(CryptoJS.enc.Utf8);
      return decrypted ? JSON.parse(decrypted) : null;
    } catch {
      return null;
    }
  };
  const validatePassword = (password) => {
    const passwordRegex = /^(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;
    return passwordRegex.test(password);
  };

  const resetLogoutTimer = () => {
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (currentUser) {
      logoutTimerRef.current = setTimeout(() => {
        showToast("2 min idle: Auto Logout");
        handleLogout();
      }, 120000);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user.email);
        const docRef = doc(db, "vaults", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setDarkMode(data.darkMode ?? true);
        }
      } else {
        setCurrentUser(null);
        setSessionKey(null);
        setPasswords([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (currentUser && sessionKey) {
      const saveData = async () => {
        const encryptedVault = encryptData(passwords, sessionKey);
        const docRef = doc(db, "vaults", auth.currentUser.uid);
        await setDoc(docRef, { encryptedVault, darkMode }, { merge: true });
      };
      saveData();
    }
  }, [passwords, darkMode, currentUser, sessionKey]);

  useEffect(() => {
    if (currentUser) {
      window.addEventListener("mousemove", resetLogoutTimer);
      window.addEventListener("keydown", resetLogoutTimer);
      resetLogoutTimer();
    }
    return () => {
      window.removeEventListener("mousemove", resetLogoutTimer);
      window.removeEventListener("keydown", resetLogoutTimer);
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    };
  }, [currentUser]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleAuth = async () => {
    if (inputEmail === "" || inputPassword === "")
      return showToast("Sab fields bharo");
    if (isLoginMode) {
      try {
        const userCredential = await signInWithEmailAndPassword(
          auth,
          inputEmail,
          inputPassword,
        );
        const key = deriveKey(inputPassword, inputEmail);
        const docRef = doc(db, "vaults", userCredential.user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          const decryptedVault = decryptData(data.encryptedVault, key);
          if (decryptedVault !== null) {
            setCurrentUser(inputEmail);
            setSessionKey(key);
            setPasswords(decryptedVault || []);
            setDarkMode(data.darkMode ?? true);
            showToast(`Welcome ${inputEmail}`);
          } else {
            showToast("Master Password Wrong");
            await signOut(auth);
          }
        } else {
          setPasswords([]);
          setSessionKey(key);
        }
      } catch (err) {
        showToast("User Not Found or Password Wrong");
      }
    } else {
      if (!validatePassword(inputPassword)) {
        return showToast("Password Must be 8 digit or 1 special char !@#$%");
      }
      try {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          inputEmail,
          inputPassword,
        );
        const key = deriveKey(inputPassword, inputEmail);
        const encryptedVault = encryptData([], key);
        const docRef = doc(db, "vaults", userCredential.user.uid);
        await setDoc(docRef, {
          email: inputEmail,
          encryptedVault,
          darkMode: true,
        });
        setSessionKey(key);
        setPasswords([]);
        showToast("Account Created! Plz Login ");
        setIsLoginMode(true);
      } catch (err) {
        showToast("User already exists");
      }
    }
    setInputEmail("");
    setInputPassword("");
  };

  // NAYA: EMAIL SE PASSWORD RESET
  const handleForgotPassword = async () => {
    if (inputEmail === "") return showToast("Email write Plz");
    try {
      await sendPasswordResetEmail(auth, inputEmail);
      showToast("Reset Password link sent on email. Check Plz");
    } catch (err) {
      showToast("Your email not exist");
    }
  };
  <p className="text-center mt-4 text-xs">
    VaultApp © 2026 | Created by <span className="font-bold">Hamxii056</span>
  </p>;

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    setSessionKey(null);
    setPasswords([]);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    showToast("Logged Out");
  };

  const handleDeleteAccount = async () => {
    if (window.confirm(`Sure ${currentUser} You wanted to delete Account?`)) {
      const docRef = doc(db, "vaults", auth.currentUser.uid);
      await deleteDoc(docRef);
      await auth.currentUser.delete();
      handleLogout();
      showToast("Account is deleted ");
    }
  };

  const handleAddPassword = () => {
    if (!website || !username || !newPassword) return showToast("Full Filled");
    setPasswords([
      { id: Date.now(), website, username, password: newPassword, folder },
      ...passwords,
    ]);
    setWebsite("");
    setUsername("");
    setNewPassword("");
    setFolder("General");
    showToast("Password Saved");
  };

  const handleDelete = (id) => {
    setDeletingId(id);
    setTimeout(() => {
      setPasswords(passwords.filter((p) => p.id !== id));
      setDeletingId(null);
      showToast("Deleted");
    }, 300);
  };
  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    showToast("Copied!");
  };
  const toggleShow = (id) =>
    setShowPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  const startEdit = (p) => {
    setEditingId(p.id);
    setWebsite(p.website);
    setUsername(p.username);
    setNewPassword(p.password);
    setFolder(p.folder || "General");
  };
  const handleUpdatePassword = () => {
    setPasswords(
      passwords.map((p) =>
        p.id === editingId
          ? { ...p, website, username, password: newPassword, folder }
          : p,
      ),
    );
    setEditingId(null);
    setWebsite("");
    setUsername("");
    setNewPassword("");
    setFolder("General");
    showToast("Updated");
  };

  const handleExport = () => {
    if (!sessionKey) return;
    const encryptedExport = encryptData(passwords, sessionKey);
    const link = document.createElement("a");
    link.href =
      "data:application/json," +
      encodeURIComponent(
        JSON.stringify({ data: encryptedExport, version: "3.0" }),
      );
    link.download = `${currentUser}-vault.enc.json`;
    link.click();
    showToast("Exported Encrypted");
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!imported.data) throw new Error("Invalid file");
        const decrypted = decryptData(imported.data, sessionKey);
        if (!Array.isArray(decrypted)) throw new Error("Wrong key");
        setPasswords(decrypted);
        showToast("Imported!");
      } catch {
        showToast("Error: Invalid or Corrupted file");
      }
    };
    reader.readAsText(file);
  };

  const filteredPasswords = passwords.filter((p) => {
    const matchSearch =
      p.website.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchFolder = selectedFolder === "All" || p.folder === selectedFolder;
    return matchSearch && matchFolder;
  });

  const themeClasses = darkMode
    ? "bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-950 text-white"
    : "bg-gradient-to-br from-blue-50 to-cyan-50 text-gray-900";
  const inputClasses = darkMode
    ? `bg-white/5 border-white/10 focus:ring-blue-500 text-white placeholder-gray-400 backdrop-blur-md`
    : `bg-black/5 border-black/10 focus:ring-blue-500 text-gray-900 placeholder-gray-500 backdrop-blur-md`;
  const totalPasswords = passwords.length;

  return (
    <div className={`min-h-screen p-4 sm:p-6 ${themeClasses} animate-fadeIn`}>
      <div className="fixed top-0 left-0 w-[500px] h-[500px] bg-blue-600 rounded-full blob opacity-20 -z-10"></div>
      <div
        className="fixed bottom-0 right-0 w-[500px] h-[500px] bg-cyan-600 rounded-full blob opacity-20 -z-10"
        style={{ animationDelay: "4s" }}
      ></div>
      {toast && (
        <div className="fixed top-4 right-4 notification bg-blue-600/90 backdrop-blur-md text-white px-4 py-2 rounded-lg shadow-lg z-50">
          {toast}
        </div>
      )}
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8 animate-slideUp">
          <h1 className="text-4xl font-bold flex items-center gap-3 bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
            🔒 Vault v4.0 Cloud
          </h1>
          {currentUser && (
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`px-4 py-2 rounded-xl glass-card hover:scale-110 text-xl`}
            >
              {darkMode ? "☀️" : "🌙"}
            </button>
          )}
        </div>

        {!currentUser && (
          <div
            className={`p-8 rounded-2xl shadow-2xl glass-card animate-slideUp max-w-md mx-auto mt-10 border ${darkMode ? "border-white/10" : "border-black/10"}`}
          >
            <div>
              <h2 className="text-3xl font-bold mb-6 text-center bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                {isLoginMode ? "Login" : "Sign Up"}
              </h2>
              <input
                type="email"
                placeholder="Email"
                value={inputEmail}
                onChange={(e) => setInputEmail(e.target.value)}
                className={`w-full p-3 mb-4 rounded-lg glass-card border-glow ${inputClasses} outline-none`}
              />
              <input
                type="password"
                placeholder="Master Password"
                value={inputPassword}
                onChange={(e) => setInputPassword(e.target.value)}
                className={`w-full p-3 mb-2 rounded-lg glass-card border-glow ${inputClasses} outline-none`}
              />
              {!isLoginMode && (
                <p className="text-xs opacity-60 mb-4">
                  Min 8 characters. Must include!@#$%^&*
                </p>
              )}

              {isLoginMode && (
                <p
                  onClick={handleForgotPassword}
                  className="text-right mb-4 text-sm text-blue-400 cursor-pointer hover:underline"
                >
                  Forget Master Password?
                </p>
              )}

              <button
                onClick={handleAuth}
                className="w-full btn-premium ripple text-white font-bold py-3 rounded-xl shadow-lg text-lg"
              >
                {isLoginMode ? "Login" : "Sign Up"}
              </button>
              <p
                onClick={() => setIsLoginMode(!isLoginMode)}
                className="text-center mt-4 text-blue-400 cursor-pointer hover:underline font-medium"
              >
                {isLoginMode
                  ? "Account not find? Sign Up"
                  : "Account is created? Login"}
              </p>
            </div>
          </div>
        )}

        {currentUser && (
          <div className="animate-slideUp">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <h2 className="text-3xl">
                Welcome,{" "}
                <span className="font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                  {currentUser}
                </span>
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={handleDeleteAccount}
                  className="btn-premium ripple bg-red-600/80 text-white px-4 py-2 rounded-xl"
                >
                  Delete Account
                </button>
                <button
                  onClick={handleLogout}
                  className="btn-premium ripple bg-gray-600/80 text-white px-4 py-2 rounded-xl"
                >
                  Logout
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 animate-slideUp">
              <div
                className={`glass-card p-4 rounded-2xl ${darkMode ? "border-white/10" : "border-black/10"}`}
              >
                <p className="text-sm opacity-70">Total Passwords</p>
                <p className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                  {totalPasswords}
                </p>
              </div>
              <div
                className={`glass-card p-4 rounded-2xl ${darkMode ? "border-white/10" : "border-black/10"}`}
              >
                <p className="text-sm opacity-70">Folders</p>
                <p className="text-2xl font-bold text-green-400">
                  {FOLDERS.length - 1}
                </p>
              </div>
              <div
                className={`glass-card p-4 rounded-2xl ${darkMode ? "border-white/10" : "border-black/10"}`}
              >
                <p className="text-sm opacity-70">Sync</p>
                <p className="text-2xl font-bold text-yellow-400">Firebase</p>
              </div>
            </div>

            {/* NAYA: FOLDER FILTER */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
              {FOLDERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFolder(f)}
                  className={`px-4 py-2 rounded-xl whitespace-nowrap ${selectedFolder === f ? "bg-blue-600 text-white" : "glass-card"}`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div
              className={`p-6 rounded-3xl shadow-2xl mb-6 glass-card ${darkMode ? "border-white/10" : "border-black/10"}`}
            >
              <h3 className="text-2xl font-bold mb-4">
                {editingId ? "✏️ Edit Password" : "➕ Add New Password"}
              </h3>
              <input
                type="text"
                placeholder="Website: google.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className={`w-full p-3 mb-3 rounded-xl glass-card border-glow ${inputClasses} outline-none`}
              />
              <input
                type="text"
                placeholder="Username / Email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full p-3 mb-3 rounded-xl glass-card border-glow ${inputClasses} outline-none`}
              />
              <input
                type="password"
                placeholder="Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={`w-full p-3 mb-3 rounded-xl glass-card border-glow ${inputClasses} outline-none`}
              />

              {/* NAYA: FOLDER SELECT */}
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className={`w-full p-3 mb-4 rounded-xl glass-card border-glow ${inputClasses} outline-none`}
              >
                {FOLDERS.filter((f) => f !== "All").map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <button
                onClick={editingId ? handleUpdatePassword : handleAddPassword}
                className="w-full btn-premium ripple text-white font-bold py-3 rounded-xl shadow-lg"
              >
                {editingId ? "Update Password" : "Save Password"}
              </button>
            </div>
            <input
              type="text"
              placeholder="🔍 Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full p-3 mb-4 rounded-xl glass-card border-glow ${inputClasses} outline-none`}
            />
            <div className="flex gap-2 mb-6">
              <button
                onClick={handleExport}
                className="btn-premium ripple text-white px-4 py-2 rounded-xl flex-1"
              >
                Export Encrypted
              </button>
              <input
                type="file"
                accept=".json"
                ref={fileInputRef}
                onChange={handleImport}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current.click()}
                className="btn-premium ripple text-white px-4 py-2 rounded-xl flex-1"
              >
                Import Encrypted
              </button>
            </div>
            <div className="space-y-4 list">
              {filteredPasswords.length === 0 && (
                <div className="text-center glass-card p-10 rounded-3xl">
                  <p className="text-5xl mb-3">🔒</p>
                  <p className="opacity-70"> No password saved yet </p>
                </div>
              )}
              {filteredPasswords.map((p) => (
                <div
                  key={p.id}
                  className={`p-5 rounded-2xl shadow-lg glass-card ${darkMode ? "border-white/10" : "border-black/10"} ${deletingId === p.id ? "animate-fadeOut" : ""}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-4">
                      <img
                        src={`https://www.google.com/s2/favicons?domain=${p.website}&sz=32`}
                        className="w-10 h-10 rounded-lg bg-white/10 p-1"
                        onError={(e) => (e.target.style.display = "none")}
                      />
                      <div>
                        <p className="font-bold text-xl">{p.website}</p>
                        <p className="text-sm opacity-70">{p.username}</p>
                        <span className="text-xs px-2 py-1 rounded-full bg-blue-600/30 mt-1 inline-block">
                          {p.folder || "General"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCopy(p.username)}
                        className="text-xs btn-premium ripple px-3 py-1.5 rounded-lg"
                      >
                        Copy U
                      </button>
                      <button
                        onClick={() => handleCopy(p.password)}
                        className="text-xs btn-premium ripple px-3 py-1.5 rounded-lg"
                      >
                        Copy P
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-4 p-3 rounded-lg bg-black/20">
                    <p className="font-mono">
                      {showPasswords[p.id] ? p.password : "••••"}
                    </p>
                    <button
                      onClick={() => toggleShow(p.id)}
                      className="text-sm text-blue-400 hover:underline"
                    >
                      {showPasswords[p.id] ? "Hide" : "Show"}
                    </button>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => startEdit(p)}
                      className="flex-1 btn-premium ripple text-white py-2.5 rounded-xl"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="flex-1 btn-premium ripple bg-red-600/80 text-white py-2.5 rounded-xl"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
       <footer className="w-full text-center py-4 text-gray-500 text-sm">
    Built by <span className="font-bold text-blue">Hamxii056</span> 🩵
  </footer>;

    </div>
  );
}
export default App;
