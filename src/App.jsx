import { useState, useEffect, useRef } from "react";
import "./animations.css";
import CryptoJS from "crypto-js";

function App() {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [inputEmail, setInputEmail] = useState(""); // username -> email
  const [inputPassword, setInputPassword] = useState("");
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isForgotMode, setIsForgotMode] = useState(false); // new
  const [recoveryInput, setRecoveryInput] = useState(""); // new
  const [newMasterPassword, setNewMasterPassword] = useState(""); // new
  const [showRecoveryKey, setShowRecoveryKey] = useState(""); // new: signup pe dikhane k liye
  const [toast, setToast] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const [passwords, setPasswords] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [darkMode, setDarkMode] = useState(true);

  const [website, setWebsite] = useState("");
  const [username, setUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState({});
  const [editingId, setEditingId] = useState(null);
  const fileInputRef = useRef(null);
  const isFirstRender = useRef(true);

  const logoutTimerRef = useRef(null);

  const encryptData = (data, secret) => CryptoJS.AES.encrypt(JSON.stringify(data), secret).toString();
  const decryptData = (cipherText, secret) => {
    try {
      const bytes = CryptoJS.AES.decrypt(cipherText, secret);
      return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
    } catch { return null; }
  };
  const generateRecoveryKey = () => CryptoJS.lib.WordArray.random(16).toString(); // 32 char key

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
    const savedUsers = JSON.parse(localStorage.getItem("allUsers")) || [];
    setUsers(savedUsers);
    const loggedInUser = localStorage.getItem("currentUser");
    const loggedInKey = localStorage.getItem("currentKey");
    if (loggedInUser && loggedInKey) {
      setCurrentUser(loggedInUser);
      const userData = savedUsers.find((u) => u.email === loggedInUser);
      if (userData) {
        const decryptedVault = decryptData(userData.encryptedVault, loggedInKey);
        setPasswords(decryptedVault || []);
        setDarkMode(userData?.darkMode?? true);
      }
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (currentUser) {
      const allUsersFromStorage = JSON.parse(localStorage.getItem("allUsers")) || [];
      const loggedInKey = localStorage.getItem("currentKey");
      const encryptedVault = encryptData(passwords, loggedInKey);
      const updatedUsers = allUsersFromStorage.map((u) => u.email === currentUser? {...u, encryptedVault, darkMode } : u);
      localStorage.setItem("allUsers", JSON.stringify(updatedUsers));
      setUsers(updatedUsers);
    }
  }, [passwords, darkMode, currentUser]);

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

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const handleAuth = () => {
    if (inputEmail === "" || inputPassword === "") return showToast("Sab fields bharo");
    if (isLoginMode) {
      const user = users.find((u) => u.email === inputEmail);
      if (user) {
        const decryptedVault = decryptData(user.encryptedVault, inputPassword);
        if (decryptedVault!== null) {
          setCurrentUser(inputEmail); localStorage.setItem("currentUser", inputEmail); localStorage.setItem("currentKey", inputPassword);
          setPasswords(decryptedVault || []); setDarkMode(user.darkMode?? true); showToast(`Welcome ${inputEmail}`);
        } else { showToast("Master Password Wrong"); }
      } else { showToast("User Not Found"); }
    } else {
      if (users.find((u) => u.email === inputEmail)) return showToast("User already exists");

      // SIGNUP: Recovery Key generate
      const recoveryKey = generateRecoveryKey();
      const encryptedVault = encryptData([], inputPassword);
      const recoveryEncryptedVault = encryptData([], recoveryKey); // khali vault ki backup copy

      const newUser = { email: inputEmail, encryptedVault, recoveryEncryptedVault, darkMode: true };
      const updatedUsers = [...users, newUser]; setUsers(updatedUsers); localStorage.setItem("allUsers", JSON.stringify(updatedUsers));

      setShowRecoveryKey(recoveryKey); // user ko dikhao
      showToast("Account Created! Plz Saved Recovery Key ");
      setIsLoginMode(true);
    }
    setInputEmail(""); setInputPassword("");
  };

  // OPTION 2: FORGET PASSWORD WITH RECOVERY KEY
  const handleForgotPassword = () => {
    if (inputEmail === "" || recoveryInput === "" || newMasterPassword === "") return showToast("3no fields bharo");

    const user = users.find((u) => u.email === inputEmail);
    if (!user) return showToast("User Not Found");

    // 1. Recovery Key se backup vault decrypt karo
    const decryptedVault = decryptData(user.recoveryEncryptedVault, recoveryInput);
    if (decryptedVault === null) return showToast("Recovery Key Wrong");

    // 2. Naye master password se main vault encrypt karo
    const newEncryptedVault = encryptData(decryptedVault, newMasterPassword);
    // 3. Naye master password se recovery backup bhi update karo
    const newRecoveryEncryptedVault = encryptData(decryptedVault, recoveryInput);

    const updatedUsers = users.map((u) =>
      u.email === inputEmail? {...u, encryptedVault: newEncryptedVault, recoveryEncryptedVault: newRecoveryEncryptedVault } : u
    );

    setUsers(updatedUsers);
    localStorage.setItem("allUsers", JSON.stringify(updatedUsers));
    showToast("Your Password is Reset . Data Safe Now");
    setIsForgotMode(false);
    setInputEmail(""); setRecoveryInput(""); setNewMasterPassword("");
  }

  const handleLogout = () => {
    setCurrentUser(null); localStorage.removeItem("currentUser"); localStorage.removeItem("currentKey");
    setPasswords([]); if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current); showToast("Logged Out");
  };

  const handleDeleteAccount = () => {
    if (window.confirm(`Sure ${currentUser} You wanted to delete Account?`)) {
      const updatedUsers = users.filter((u) => u.email!== currentUser);
      localStorage.setItem("allUsers", JSON.stringify(updatedUsers)); handleLogout(); showToast("Account is deleted ");
    }
  };

  const handleAddPassword = () => {
    if (!website ||!username ||!newPassword) return showToast("Full Filled");
    setPasswords([{ id: Date.now(), website, username, password: newPassword },...passwords]);
    setWebsite(""); setUsername(""); setNewPassword(""); showToast("Password Saved");
  };

  const handleDelete = (id) => { setDeletingId(id); setTimeout(() => { setPasswords(passwords.filter((p) => p.id!== id)); setDeletingId(null); showToast("Deleted"); }, 300); };
  const handleCopy = (text) => { navigator.clipboard.writeText(text); showToast("Copied!"); };
  const toggleShow = (id) => setShowPasswords((prev) => ({...prev, [id]:!prev[id] }));
  const startEdit = (p) => { setEditingId(p.id); setWebsite(p.website); setUsername(p.username); setNewPassword(p.password); };
  const handleUpdatePassword = () => { setPasswords(passwords.map((p) => (p.id === editingId? {...p, website, username, password: newPassword } : p))); setEditingId(null); setWebsite(""); setUsername(""); setNewPassword(""); showToast("Updated"); };
  const handleExport = () => { const link = document.createElement("a"); link.href = "data:application/json," + encodeURIComponent(JSON.stringify(passwords)); link.download = `${currentUser}-vault.json`; link.click(); showToast("Exported"); };
  const handleImport = (e) => { const file = e.target.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = (ev) => { try { setPasswords(JSON.parse(ev.target.result)); showToast("Imported!"); } catch { showToast("Error in file"); } }; reader.readAsText(file); };

  const filteredPasswords = passwords.filter((p) => p.website.toLowerCase().includes(searchTerm.toLowerCase()) || p.username.toLowerCase().includes(searchTerm.toLowerCase()));

  const themeClasses = darkMode? "bg-gradient-to-br from-gray-950 via-purple-950 to-gray-950 text-white" : "bg-gradient-to-br from-blue-50 to-purple-50 text-gray-900";
  const inputClasses = darkMode? `bg-white/5 border-white/10 focus:ring-purple-500 text-white placeholder-gray-400 backdrop-blur-md` : `bg-black/5 border-black/10 focus:ring-purple-500 text-gray-900 placeholder-gray-500 backdrop-blur-md`;
  const totalPasswords = passwords.length;

  return (
    <div className={`min-h-screen p-4 sm:p-6 ${themeClasses} animate-fadeIn`}>
      <div className="fixed top-0 left-0 w-[500px] h-[500px] bg-purple-600 rounded-full blob opacity-20 -z-10"></div>
      <div className="fixed bottom-0 right-0 w-[500px] h-[500px] bg-blue-600 rounded-full blob opacity-20 -z-10" style={{ animationDelay: "4s" }}></div>

      {toast && (<div className="fixed top-4 right-4 notification bg-green-600/90 backdrop-blur-md text-white px-4 py-2 rounded-lg shadow-lg z-50">{toast}</div>)}

      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8 animate-slideUp">
          <h1 className="text-4xl font-bold flex items-center gap-3 bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">🔒 Vault</h1>
          {currentUser && (<button onClick={() => setDarkMode(!darkMode)} className={`px-4 py-2 rounded-xl glass-card hover:scale-110 text-xl`}>{darkMode? "☀️" : "🌙"}</button>)}
        </div>

        {!currentUser && (
          <div className={`p-8 rounded-2xl shadow-2xl glass-card animate-slideUp max-w-md mx-auto mt-10 border ${darkMode? 'border-white/10' : 'border-black/10'}`}>

            {showRecoveryKey && ( // SIGNUP KE BAAD KEY DIKHAO
              <div className="mb-6 p-4 bg-red-900/50 rounded-xl">
                <p className="font-bold text-red-400 mb-2">⚠️ Ye Recovery Key save kar lo!</p>
                <p className="font-mono text-sm break-all bg-black/30 p-2 rounded">{showRecoveryKey}</p>
                <button onClick={() => {navigator.clipboard.writeText(showRecoveryKey); showToast("Copied!")}} className="mt-2 text-xs btn-premium ripple px-3 py-1">Copy Key</button>
                <button onClick={() => setShowRecoveryKey("")} className="mt-2 ml-2 text-xs btn-premium ripple px-3 py-1">Done</button>
              </div>
            )}

            {isForgotMode? (
              <>
                <h2 className="text-3xl font-bold mb-6 text-center bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">Forget Password</h2>
                <input type="email" placeholder="Email" value={inputEmail} onChange={(e) => setInputEmail(e.target.value)} className={`w-full p-3 mb-3 rounded-lg glass-card border-glow ${inputClasses} outline-none`} />
                <input type="text" placeholder="Recovery Key" value={recoveryInput} onChange={(e) => setRecoveryInput(e.target.value)} className={`w-full p-3 mb-3 rounded-lg glass-card border-glow ${inputClasses} outline-none`} />
                <input type="password" placeholder="Naya Master Password" value={newMasterPassword} onChange={(e) => setNewMasterPassword(e.target.value)} className={`w-full p-3 mb-6 rounded-lg glass-card border-glow ${inputClasses} outline-none`} />
                <button onClick={handleForgotPassword} className="w-full btn-premium ripple text-white font-bold py-3 rounded-xl shadow-lg text-lg">Reset Password</button>
                <p onClick={() => setIsForgotMode(false)} className="text-center mt-4 text-purple-400 cursor-pointer hover:underline font-medium">Wapis Login</p>
              </>
            ) : (
              <>
                <h2 className="text-3xl font-bold mb-6 text-center bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">{isLoginMode? "Login" : "Sign Up"}</h2>
                <input type="email" placeholder="Email" value={inputEmail} onChange={(e) => setInputEmail(e.target.value)} className={`w-full p-3 mb-4 rounded-lg glass-card border-glow ${inputClasses} outline-none`} />
                <input type="password" placeholder="Master Password" value={inputPassword} onChange={(e) => setInputPassword(e.target.value)} className={`w-full p-3 mb-4 rounded-lg glass-card border-glow ${inputClasses} outline-none`} />

                {isLoginMode && <p onClick={() => setIsForgotMode(true)} className="text-right mb-4 text-sm text-purple-400 cursor-pointer hover:underline">Forget Master Password?</p>}

                <button onClick={handleAuth} className="w-full btn-premium ripple text-white font-bold py-3 rounded-xl shadow-lg text-lg">{isLoginMode? "Login" : "Sign Up"}</button>
                <p onClick={() => setIsLoginMode(!isLoginMode)} className="text-center mt-4 text-purple-400 cursor-pointer hover:underline font-medium">{isLoginMode? "Account not find? Sign Up" : "Account is created? Login"}</p>
              </>
            )}
          </div>
        )}

        {currentUser && (
          <div className="animate-slideUp">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <h2 className="text-3xl">Welcome, <span className="font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">{currentUser}</span></h2>
              <div className="flex gap-2">
                <button onClick={handleDeleteAccount} className="btn-premium ripple bg-red-600/80 text-white px-4 py-2 rounded-xl">Delete Account</button>
                <button onClick={handleLogout} className="btn-premium ripple bg-gray-600/80 text-white px-4 py-2 rounded-xl">Logout</button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 animate-slideUp">
              <div className={`glass-card p-4 rounded-2xl ${darkMode? 'border-white/10' : 'border-black/10'}`}><p className="text-sm opacity-70">Total Passwords</p><p className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">{totalPasswords}</p></div>
              <div className={`glass-card p-4 rounded-2xl ${darkMode? 'border-white/10' : 'border-black/10'}`}><p className="text-sm opacity-70">Security</p><p className="text-2xl font-bold text-green-400">AES-256</p></div>
              <div className={`glass-card p-4 rounded-2xl ${darkMode? 'border-white/10' : 'border-black/10'}`}><p className="text-sm opacity-70">Recovery</p><p className="text-2xl font-bold text-yellow-400">Enabled</p></div>
            </div>

            <div className={`p-6 rounded-3xl shadow-2xl mb-6 glass-card ${darkMode? 'border-white/10' : 'border-black/10'}`}>
              <h3 className="text-2xl font-bold mb-4">{editingId? "✏️ Edit Password" : "➕ Add New Password"}</h3>
              <input type="text" placeholder="Website: google.com" value={website} onChange={(e) => setWebsite(e.target.value)} className={`w-full p-3 mb-3 rounded-xl glass-card border-glow ${inputClasses} outline-none`} />
              <input type="text" placeholder="Username / Email" value={username} onChange={(e) => setUsername(e.target.value)} className={`w-full p-3 mb-3 rounded-xl glass-card border-glow ${inputClasses} outline-none`} />
              <input type="password" placeholder="Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={`w-full p-3 mb-4 rounded-xl glass-card border-glow ${inputClasses} outline-none`} />
              <button onClick={editingId? handleUpdatePassword : handleAddPassword} className="w-full btn-premium ripple text-white font-bold py-3 rounded-xl shadow-lg">{editingId? "Update Password" : "Save Password"}</button>
            </div>

            <input type="text" placeholder="🔍 Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className={`w-full p-3 mb-4 rounded-xl glass-card border-glow ${inputClasses} outline-none`} />

            <div className="flex gap-2 mb-6">
              <button onClick={handleExport} className="btn-premium ripple text-white px-4 py-2 rounded-xl flex-1">Export</button>
              <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
              <button onClick={() => fileInputRef.current.click()} className="btn-premium ripple text-white px-4 py-2 rounded-xl flex-1">Import</button>
            </div>

            <div className="space-y-4 list">
              {filteredPasswords.length === 0 && (<div className="text-center glass-card p-10 rounded-3xl"><p className="text-5xl mb-3">🔒</p><p className="opacity-70"> Now password is Not </p></div>)}
              {filteredPasswords.map((p) => (
                <div key={p.id} className={`p-5 rounded-2xl shadow-lg glass-card ${darkMode? 'border-white/10' : 'border-black/10'} ${deletingId === p.id? "animate-fadeOut" : ""}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-4">
                      <img src={`https://www.google.com/s2/favicons?domain=${p.website}&sz=32`} className="w-10 h-10 rounded-lg bg-white/10 p-1" onError={(e) => (e.target.style.display = "none")} />
                      <div><p className="font-bold text-xl">{p.website}</p><p className="text-sm opacity-70">{p.username}</p></div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleCopy(p.username)} className="text-xs btn-premium ripple px-3 py-1.5 rounded-lg">Copy U</button>
                      <button onClick={() => handleCopy(p.password)} className="text-xs btn-premium ripple px-3 py-1.5 rounded-lg">Copy P</button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-4 p-3 rounded-lg bg-black/20">
                    <p className="font-mono">{showPasswords[p.id]? p.password : "••••"}</p>
                    <button onClick={() => toggleShow(p.id)} className="text-sm text-purple-400 hover:underline">{showPasswords[p.id]? "Hide" : "Show"}</button>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => startEdit(p)} className="flex-1 btn-premium ripple text-white py-2.5 rounded-xl">Edit</button>
                    <button onClick={() => handleDelete(p.id)} className="flex-1 btn-premium ripple bg-red-600/80 text-white py-2.5 rounded-xl">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default App;