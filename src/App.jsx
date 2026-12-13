import { useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup,
  signOut, onAuthStateChanged, updateProfile
} from "firebase/auth";
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc,
  serverTimestamp, query, orderBy
} from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import {
  ArrowRight, ArrowLeft, Plus, Globe2, LayoutTemplate, Search, Settings,
  LogOut, MoreHorizontal, Monitor, Smartphone, Tablet, Eye, ExternalLink,
  Save, Check, X, Type, Image as ImageIcon, Square, MousePointer2,
  Palette, Trash2, Copy, ChevronDown, Sparkles, Menu, LoaderCircle, UserRound, Camera, AtSign, Link as LinkIcon
} from "lucide-react";
import {
  auth, db, storage, firebaseConfigured, authReadyPromise, googleProvider, githubProvider, microsoftProvider
} from "./firebase";

const starter = {
  title: "Your next big idea starts here.",
  subtitle: "A beautiful website, made entirely yours.",
  button: "Get started",
  background: "#f7f8f5",
  accent: "#b9e5a5",
  text: "#20231f",
  blocks: ["hero", "about", "contact"],
  sections: [
    { id: "about", type: "text", heading: "A little about us.", body: "Tell your visitors what makes your idea, business or portfolio worth exploring." },
    { id: "feature", type: "text", heading: "Made with intention.", body: "Add another section to share your work, explain what you do or tell your story." },
    { id: "contact", type: "contact", heading: "Let's make something happen.", body: "Give visitors a simple way to get in touch." }
  ]
};
const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-site";

function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState("home");
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sites, setSites] = useState([]);
  const [activeSite, setActiveSite] = useState(null);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState("desktop");
  const [saved, setSaved] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [profile,setProfile]=useState({displayName:"",username:"",bio:"",website:"",photoURL:""});
  const [profileMessage,setProfileMessage]=useState("");

  useEffect(() => {
    if (!auth) { setAuthReady(true); return; }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        setView(current => current === "auth" || current === "home" ? "dashboard" : current);
        if (window.location.pathname === "/login" || window.location.pathname === "/register" || window.location.pathname === "/") {
          window.history.replaceState({}, "", "/dashboard");
        }
      }
    }, (authError) => {
      console.error("Firebase auth state error:", authError);
      setError(authError.message || "Could not restore your sign-in session.");
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    const path = window.location.pathname;
    const hostname = window.location.hostname.toLowerCase();
    const siteeBases = ["my-sitee-site.cc.cd", "sitee-site.cc.cd"];
    const appHosts = [...siteeBases, "sitee.cc.cd"].flatMap(base => [base, "www." + base]);
    const isPublishedSubdomain = siteeBases.some(base => hostname.endsWith("." + base) && hostname !== "www." + base);
    const isSiteeBase = appHosts.includes(hostname);
    const isCustomDomain = !isSiteeBase && !isPublishedSubdomain && !hostname.endsWith(".vercel.app") && !hostname.endsWith(".localhost");
    // App routes always win over custom-domain publishing. This prevents the
    // dashboard from being mistaken for a published website on an unrecognised host.
    if (path === "/login") { setAuthMode("login"); setView("auth"); }
    else if (path === "/register") { setAuthMode("register"); setView("auth"); }
    else if (path === "/privacy") setView("privacy");
    else if (path === "/terms") setView("terms");
    else if (path === "/dashboard") setView("dashboard");
    else if (path === "/settings") setView("settings");
    else if (path === "/editor") setView("editor");
    else if (path.startsWith("/s/") || isPublishedSubdomain || isCustomDomain) setView("published");
  }, []);

  useEffect(() => {
    if(!user){setProfile({displayName:"",username:"",bio:"",website:"",photoURL:""});return;}
    setProfile(p=>({...p,displayName:user.displayName||"",photoURL:user.photoURL||""}));
    getDoc(doc(db,"users",user.uid)).then(snap=>{
      const data=snap.exists()?snap.data():{};
      setProfile(p=>({...p,displayName:data.displayName||user.displayName||"",username:data.username||"",bio:data.bio||"",website:data.website||"",photoURL:data.photoURL||user.photoURL||""}));
    }).catch(e=>console.warn("Could not load Sitee profile:",e));
  },[user]);

  const saveProfile=async()=>{
    if(!user||!db)return;
    setBusy(true);setError("");setProfileMessage("");
    try{
      const clean={displayName:profile.displayName.trim(),username:profile.username.trim().toLowerCase().replace(/[^a-z0-9_]/g,""),bio:profile.bio.trim(),website:profile.website.trim(),photoURL:profile.photoURL.trim()};
      await updateProfile(auth.currentUser,{displayName:clean.displayName,photoURL:clean.photoURL||null});
      await setDoc(doc(db,"users",user.uid),{...clean,email:user.email||"",updatedAt:serverTimestamp()},{merge:true});
      setUser({...auth.currentUser});setProfile(clean);setProfileMessage("Your profile has been saved.");
    }catch(e){setError("Couldn't save your profile: "+e.message);}
    finally{setBusy(false);}
  };

  const uploadAvatar=async(file)=>{
    if(!file||!user)return;
    if(!file.type.startsWith("image/")){setError("Choose an image file.");return;}
    if(file.size>5*1024*1024){setError("Profile pictures must be 5 MB or smaller.");return;}
    if(!storage){setError("Profile picture storage isn't configured. You can still add an image URL.");return;}
    setBusy(true);setError("");setProfileMessage("");
    try{
      const target=storageRef(storage,"profilePictures/"+user.uid+"/avatar-"+Date.now());
      await uploadBytes(target,file,{contentType:file.type});
      const photoURL=await getDownloadURL(target);setProfile(p=>({...p,photoURL}));
    }catch(e){setError("Couldn't upload profile picture: "+e.message);}
    finally{setBusy(false);}
  };

  useEffect(() => {
    if (!user || !db) { setSites([]); return; }
    let live = true;
    getDocs(query(collection(db, "users", user.uid, "sites"), orderBy("updatedAt", "desc")))
      .then(s => { if (live) setSites(s.docs.map(d => ({ id: d.id, ...d.data() }))); })
      .catch(e => setError(e.message));
    return () => { live = false; };
  }, [user]);

  useEffect(() => {
    if ((view === "dashboard" || view === "settings") && !user && authReady && firebaseConfigured) {
      setAuthMode("login");setView("auth");window.history.replaceState({}, "", "/login");
    }
  }, [view, user, authReady]);

  const go = (next) => {
    setView(next);
    const paths = { home: "/", auth: authMode === "register" ? "/register" : "/login", dashboard: "/dashboard", settings: "/settings", editor: "/editor", privacy: "/privacy", terms: "/terms" };
    if (paths[next]) window.history.pushState({}, "", paths[next]);
    window.scrollTo(0, 0);
  };

  const authenticate = async (provider) => {
    if (!firebaseConfigured) { setError("Add your Firebase web API key to the environment variables to enable sign-in."); return; }
    setBusy(true); setError("");
    try {
      // Wait for Firebase's browser session persistence before starting any provider flow.
      await authReadyPromise;
      if (provider === "email") {
        if (authMode === "register") {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          if (displayName) await updateProfile(cred.user, { displayName });
          await setDoc(doc(db, "users", cred.user.uid), { displayName, email, createdAt: serverTimestamp() }, { merge: true });
        } else {
          await signInWithEmailAndPassword(auth, email, password);
        }
      } else {
        await signInWithPopup(auth, provider);
      }
      // Navigation is driven by onAuthStateChanged to avoid racing Firebase's
      // session update and accidentally redirecting an authenticated user back to login.
    } catch (e) {
      console.error("Sitee sign-in failed:", e);
      const messages = {
        "auth/popup-closed-by-user": "The sign-in window was closed before authentication completed. Please try again.",
        "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for Sitee and try again.",
        "auth/unauthorized-domain": "This website is not authorised in Firebase Authentication. Add both Sitee domains to Firebase Authentication → Settings → Authorised domains.",
        "auth/operation-not-allowed": "This sign-in provider is not enabled in Firebase Authentication.",
        "auth/network-request-failed": "A network error interrupted sign-in. Check your connection and try again."
      };
      setError(e.code === "auth/invalid-credential" ? "Email or password is incorrect." : (messages[e.code] || e.message || "Sign-in failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const createSite = async () => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await authReadyPromise;
      const currentUser = auth?.currentUser || user;
      if (!firebaseConfigured || !db) {
        throw new Error("Sitee is not connected to Firebase. Please refresh and try again.");
      }
      if (!currentUser) {
        setAuthMode("login");
        setView("auth");
        window.history.pushState({}, "", "/login");
        throw new Error("Please sign in before creating a website.");
      }
      const data = {
        name: "Untitled website",
        slug: slugify("untitled-" + Math.random().toString(36).slice(2, 7)),
        content: starter,
        published: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      const ref = await addDoc(collection(db, "users", currentUser.uid, "sites"), data);
      const site = { id: ref.id, ...data };
      setUser(currentUser);
      setSites(s => [site, ...s]);
      setActiveSite(site);
      setView("editor");
      window.history.pushState({}, "", "/editor");
      window.scrollTo(0, 0);
    } catch (e) {
      console.error("Sitee create website failed:", e);
      setError(e.code === "permission-denied"
        ? "Sitee couldn't create this website because Firebase denied access. Check that the latest Firestore rules are published."
        : (e.message || "Couldn't create your website. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const saveSite = async (patch = {}) => {
    if (!user || !db || !activeSite) { setError("Sign in before saving this website."); return; }
    setBusy(true); setError("");
    try {
      const next = { ...activeSite, ...patch };
      await updateDoc(doc(db, "users", user.uid, "sites", activeSite.id), { ...patch, updatedAt: serverTimestamp() });
      setActiveSite(next);
      setSites(s => s.map(x => x.id === activeSite.id ? { ...x, ...patch } : x));
      setSaved(true); setTimeout(() => setSaved(false), 1800);
    } catch (e) { setError("Could not save your website: " + e.message); }
    finally { setBusy(false); }
  };

  const publishSite = async () => {
    if (!activeSite || !user || !db) return;
    setBusy(true); setError("");
    try {
      const slug = slugify(activeSite.slug || activeSite.name);
      const existing = await getDoc(doc(db, "publicSites", slug));
      if (existing.exists() && existing.data().ownerId !== user.uid) {
        throw new Error("That Sitee address is already in use. Choose another subdomain.");
      }
      const publicData = { ownerId: user.uid, name: activeSite.name, slug, customDomain: (activeSite.customDomain || "").trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/.*$/,""), content: activeSite.content || starter, domainSuffix: activeSite.domainSuffix || "my-sitee-site.cc.cd", published: true, updatedAt: serverTimestamp() };
      await setDoc(doc(db, "publicSites", slug), publicData);
      if (publicData.customDomain) {
        await setDoc(doc(db, "publicSites", "domain-" + publicData.customDomain), {
          ownerId: user.uid, slug, customDomain: publicData.customDomain,
          published: true, updatedAt: serverTimestamp()
        });
      }
      await updateDoc(doc(db, "users", user.uid, "sites", activeSite.id), {
        name: activeSite.name,
        slug,
        content: activeSite.content || starter,
        domainSuffix: activeSite.domainSuffix || "my-sitee-site.cc.cd",
        published: true,
        updatedAt: serverTimestamp()
      });
      setActiveSite(s => ({ ...s, slug, domainSuffix: activeSite.domainSuffix || "my-sitee-site.cc.cd", published: true }));
      setSites(s => s.map(x => x.id === activeSite.id ? { ...x, slug, published: true } : x));
    } catch (e) { setError("Publishing failed: " + e.message); }
    finally { setBusy(false); }
  };

  const removeSite = async (site) => {
    if (!user || !db || !confirm("Delete this website permanently?")) return;
    await deleteDoc(doc(db, "users", user.uid, "sites", site.id));
    if (site.slug) await deleteDoc(doc(db, "publicSites", site.slug)).catch(() => {});
    if (site.customDomain) await deleteDoc(doc(db, "publicSites", "domain-" + site.customDomain)).catch(() => {});
    setSites(s => s.filter(x => x.id !== site.id));
  };

  const editSite = (site) => { setActiveSite(site); go("editor"); };
  const openPublished = async () => {
    const parts=window.location.pathname.split("/").filter(Boolean);
    const pathSlug=parts[0]==="s"?parts[1]:"";
    const pageSlug=parts[0]==="s"?(parts[2]||""):(parts[0]||"");
    const host=window.location.hostname.toLowerCase();
    const hostBase=["my-sitee-site.cc.cd","sitee-site.cc.cd"].find(base=>host.endsWith("."+base)&&host!=="www."+base);
    const hostSlug=hostBase?host.slice(0,-(hostBase.length+1)):"";
    if(!db)return;
    try{
      if(pathSlug||hostSlug){
        const slug=pathSlug||hostSlug;
        const snap=await getDoc(doc(db,"publicSites",slug));
        if(snap.exists())setActiveSite({id:slug,...snap.data(),publishedPageSlug:pageSlug});
        else setError("This website could not be found.");
        return;
      }
      if(!["my-sitee-site.cc.cd","sitee-site.cc.cd","www.my-sitee-site.cc.cd","www.sitee-site.cc.cd","sitee.cc.cd","www.sitee.cc.cd"].includes(host)&&!host.endsWith(".vercel.app")){
        const mapping=await getDoc(doc(db,"publicSites","domain-"+host));
        if(mapping.exists()){
          const mappedSlug=mapping.data().slug;
          const site=await getDoc(doc(db,"publicSites",mappedSlug));
          if(site.exists()){setActiveSite({id:site.id,...site.data(),publishedPageSlug:pageSlug});return;}
        }
      }
      setError("This website address is not configured yet.");
    }catch(e){setError(e.message);}
  };
  useEffect(() => { if (view === "published") openPublished(); }, [view]);

  if (view === "published") return <PublishedSite site={activeSite} error={error}/>;

  return (
    <div className="app-shell">
      <div className="ownership"><img className="ownership-convex-logo" src="/convex-logo.svg" alt="Convex"/> Sitee is owned and operated by <b>Convex, LLC</b></div>
      <header className="topbar">
        <button className="brand" onClick={() => go(user ? "dashboard" : "home")}><span className="brand-logo-wrap"><img src="/sitee-logo.svg" alt="" /></span><span>Sitee</span></button>
        {view === "home" ? <nav className="public-nav sitee-public-nav"><button className="sitee-nav-register" onClick={() => {setAuthMode("register");go("auth");}}>Register</button><button className="sitee-nav-signin" onClick={() => {setAuthMode("login");go("auth");}}>Sign in</button></nav> :
        user ? <div className="user-nav"><button className="settings-nav-button" onClick={()=>go("settings")}><Settings size={16}/> Settings</button>{profile.photoURL?<img className="avatar avatar-image" src={profile.photoURL} alt="Profile"/>:<span className="avatar">{(user.displayName || user.email || "S")[0].toUpperCase()}</span>}<span className="user-email">{user.displayName || user.email}</span><button className="icon-button" title="Sign out" onClick={() => signOut(auth)}><LogOut size={18}/></button></div> :
        <button className="text-button" onClick={() => go("home")}>Back to site</button>}
        <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu/></button>
      </header>

      {view === "home" && <Landing go={go} setAuthMode={setAuthMode}/>}
      {(view === "privacy" || view === "terms") && <LegalPage type={view} go={go}/>}
      {view === "auth" && <main className="auth-wrap"><div className="auth-card">
        <button className="back-link" onClick={() => go("home")}><ArrowLeft size={16}/> Back to Sitee</button>
        <div className="auth-symbol"><img src="/sitee-logo.svg" alt="Sitee"/></div><p className="eyebrow">{authMode === "register" ? "YOUR NEXT CHAPTER" : "WELCOME BACK"}</p>
        <h1>{authMode === "register" ? "Make something brilliant." : "Good to have you back."}</h1>
        <p className="muted">{authMode === "register" ? "Create your free account and start building." : "Sign in to pick up where you left off."}</p>
        {authMode === "register" && <input className="field" placeholder="Your name" value={displayName} onChange={e=>setDisplayName(e.target.value)}/>}
        <input className="field" type="email" placeholder="Email address" value={email} onChange={e=>setEmail(e.target.value)}/>
        <input className="field" type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)}/>
        {error && <p className="error">{error}</p>}
        <button className="button button-dark full" disabled={busy} onClick={()=>authenticate("email")}>{busy ? "Please wait…" : authMode === "register" ? "Create account" : "Sign in"} <ArrowRight size={16}/></button>
        <div className="or"><span/>or continue with<span/></div>
        <div className="socials"><button onClick={()=>authenticate(googleProvider)}>Google</button><button onClick={()=>authenticate(githubProvider)}>GitHub</button><button onClick={()=>authenticate(microsoftProvider)}>Microsoft</button></div>
        <p className="switch-auth">{authMode === "register" ? "Already have an account?" : "New to Sitee?"} <button onClick={()=>{setAuthMode(authMode === "register" ? "login" : "register");setError("");}}>{authMode === "register" ? "Sign in" : "Create an account"}</button></p>
        {!firebaseConfigured && <p className="setup-note">Firebase connection needs the web API key in your deployment environment.</p>}
      </div></main>}
      {view === "dashboard" && <main className="dashboard">
        <div className="dash-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1>Good things start here.</h1><p className="muted">Your ideas, your websites, all in one place.</p></div><button className="button button-dark" onClick={createSite} disabled={busy}><Plus size={18}/> Create a website</button></div>
        <div className="dash-tools"><div className="searchbox"><Search size={17}/><input placeholder="Find a website…" value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="muted small-text">{sites.length} {sites.length === 1 ? "website" : "websites"}</span></div>
        {error && <p className="error">{error}</p>}
        {sites.filter(s=>s.name?.toLowerCase().includes(search.toLowerCase())).length ? <div className="site-grid">{sites.filter(s=>s.name?.toLowerCase().includes(search.toLowerCase())).map(site=><article className="site-card" key={site.id}><button className="site-thumb" onClick={()=>editSite(site)}><div className="thumb-browser"><i/><i/><i/></div><div className="thumb-content"><b>{site.content?.title || "Your next big idea starts here."}</b><span>{site.content?.subtitle || "A beautiful website, made entirely yours."}</span><em/></div></button><div className="site-card-meta"><div><b>{site.name}</b><span>{site.published ? "Published" : "Draft"} · Edited recently</span></div><button className="icon-button" onClick={()=>removeSite(site)} title="Delete website"><MoreHorizontal/></button></div></article>)}</div> :
        <div className="empty-state"><div className="empty-illustration"><LayoutTemplate size={36}/><Sparkles size={20}/></div><h2>Your first website is waiting.</h2><p>Start with a blank canvas and make it yours.</p><button className="button button-dark" onClick={createSite}><Plus size={18}/> Create your first website</button></div>}
      </main>}
      {view === "settings" && <main className="settings-page">
        <div className="settings-heading"><div><p className="eyebrow">ACCOUNT</p><h1>Settings</h1><p className="muted">Manage your Sitee profile and account details.</p></div><button className="button button-light" onClick={()=>go("dashboard")}><ArrowLeft size={15}/> Dashboard</button></div>
        <div className="settings-layout">
          <aside className="settings-nav"><div className="settings-nav-item active"><UserRound size={17}/> Profile</div><div className="settings-nav-item"><Settings size={17}/> Account</div></aside>
          <section className="settings-card">
            <div className="settings-card-heading"><div><h2>Public profile</h2><p>Choose how people see you across Sitee.</p></div></div>
            <div className="profile-picture-row"><div className="profile-picture">{profile.photoURL?<img src={profile.photoURL} alt="Profile preview"/>:<span>{(profile.displayName||user?.email||"S").slice(0,1).toUpperCase()}</span>}</div><div><b>Profile picture</b><p>JPG, PNG, GIF or WebP. Maximum 5 MB.</p><label className="button button-light upload-avatar-button"><Camera size={15}/> Upload photo<input type="file" accept="image/*" onChange={e=>uploadAvatar(e.target.files?.[0])} disabled={busy}/></label></div></div>
            <div className="settings-fields">
              <label>Display name<input value={profile.displayName} onChange={e=>setProfile(p=>({...p,displayName:e.target.value}))} placeholder="Your name"/></label>
              <label>Username<div className="settings-input-icon"><AtSign size={15}/><input value={profile.username} onChange={e=>setProfile(p=>({...p,username:e.target.value.replace(/[^a-zA-Z0-9_]/g,"")}))} placeholder="yourusername"/></div><small>Letters, numbers and underscores. Stored on your profile.</small></label>
              <label>Bio<textarea value={profile.bio} onChange={e=>setProfile(p=>({...p,bio:e.target.value}))} placeholder="A little about you…" maxLength={160}/><small>{profile.bio.length}/160</small></label>
              <label>Website<div className="settings-input-icon"><LinkIcon size={15}/><input value={profile.website} onChange={e=>setProfile(p=>({...p,website:e.target.value}))} placeholder="https://yourwebsite.com"/></div></label>
              <label>Profile image URL<input value={profile.photoURL} onChange={e=>setProfile(p=>({...p,photoURL:e.target.value}))} placeholder="https://…"/></label>
            </div>
            <div className="settings-save-row">{profileMessage&&<span className="settings-success"><Check size={14}/>{profileMessage}</span>}<button className="button button-dark" onClick={saveProfile} disabled={busy}>{busy?"Saving…":"Save profile"} <ArrowRight size={15}/></button></div>
          </section>
          <section className="settings-card account-details-card"><div className="settings-card-heading"><div><h2>Account details</h2><p>Your sign-in information.</p></div></div><label>Email address<input value={user?.email||""} readOnly/></label><p className="settings-note">To change your sign-in email, use your authentication provider's account settings.</p><button className="settings-signout" onClick={()=>signOut(auth)}><LogOut size={15}/> Sign out of Sitee</button></section>
        </div>
        {error&&<p className="error">{error}</p>}
      </main>}
      {view === "editor" && activeSite && <Editor site={activeSite} setSite={setActiveSite} saveSite={saveSite} publishSite={publishSite} busy={busy} saved={saved} error={error} preview={preview} setPreview={setPreview} go={go}/>}
      {view === "editor" && !activeSite && <div className="empty-state"><h2>Choose a website to edit</h2><button className="button button-dark" onClick={()=>go("dashboard")}>Back to dashboard</button></div>}
      <footer className="footer"><span>© {new Date().getFullYear()} Sitee</span><span>Made for ideas that deserve a home.</span><nav className="legal-footer-links"><button onClick={()=>go("privacy")}>Privacy policy</button><button onClick={()=>go("terms")}>Terms of service</button></nav><b className="footer-convex"><img src="/convex-logo.svg" alt="Convex"/> by Convex</b></footer>
    </div>
  );
}


function LegalPage({type,go}) {
  const privacy = type === "privacy";
  return <main className="legal-page">
    <button className="back-link" onClick={()=>go("home")}><ArrowLeft size={16}/> Back to Sitee</button>
    <p className="eyebrow">SITEE · LEGAL</p>
    <h1>{privacy ? "Privacy policy" : "Terms of service"}</h1>
    <p className="legal-updated">Last updated: 13 December 2026</p>
    {privacy ? <>
      <p>This policy explains how Sitee, operated by Convex, LLC ("we", "us" or "our"), handles information when you use Sitee.</p>
      <h2>Information we collect</h2><p>We may process information you provide when creating an account, such as your name and email address; authentication information provided by your chosen sign-in provider; and the website content, settings and files you choose to create or store using Sitee.</p>
      <h2>How we use information</h2><p>We use this information to provide and maintain Sitee, authenticate users, save and publish websites, provide support, protect the service from misuse and communicate important service or account updates.</p>
      <h2>Storage and service providers</h2><p>Sitee uses third-party infrastructure providers, including Firebase for authentication and data storage and Vercel for hosting. Those providers process information as needed to deliver their services and under their own terms and privacy policies. Data may be processed in countries outside the United Kingdom.</p>
      <h2>Published websites</h2><p>When you publish a website, its published content and public address can be viewed by anyone with access to the internet. Do not publish information you intend to keep private.</p>
      <h2>Cookies and local storage</h2><p>Sitee and its authentication services may use cookies, browser storage or similar technologies to maintain sessions, remember settings and keep the service secure.</p>
      <h2>Retention and security</h2><p>We retain account and website information while needed to provide the service or meet legal obligations. We use reasonable technical and organisational measures, but no online service can guarantee absolute security.</p>
      <h2>Your choices and rights</h2><p>Depending on your location, you may have rights to request access to, correction or deletion of your personal information, or to object to or restrict certain processing. You may also have the right to complain to the UK Information Commissioner's Office. Contact us to make a privacy request.</p>
      <h2>Children</h2><p>Sitee is not intended for children under 13, and we do not knowingly collect personal information from children under 13.</p>
      <h2>Changes and contact</h2><p>We may update this policy as Sitee changes. For privacy questions or requests, contact the Sitee operator, Convex, LLC, through the contact channel published on the Sitee website.</p>
    </> : <>
      <p>These terms govern your use of Sitee, operated by Convex, LLC ("we", "us" or "our"). By creating an account or using Sitee, you agree to these terms.</p>
      <h2>Using Sitee</h2><p>You must provide accurate account information, keep your sign-in credentials secure and use the service lawfully. You are responsible for activity carried out through your account.</p>
      <h2>Your content</h2><p>You retain ownership of the content you create and upload. You give us permission to host, store, reproduce and display that content only as reasonably necessary to operate, secure and provide Sitee, including publishing a website when you choose to publish it.</p>
      <h2>Acceptable use</h2><p>You must not use Sitee to break the law, infringe another person's rights, distribute malware, threaten or harass others, mislead people, or publish content that you do not have the right to use. You must not attempt to disrupt, exploit or gain unauthorised access to the service.</p>
      <h2>Published websites</h2><p>You are responsible for your websites, including their content, accuracy, permissions, privacy notices, cookies, accessibility and compliance with laws that apply to you. You must have the necessary rights and permissions for everything you publish.</p>
      <h2>Availability and changes</h2><p>We aim to keep Sitee available but do not promise uninterrupted or error-free service. Features may change, be suspended or be withdrawn. You should keep your own copies of important content.</p>
      <h2>Suspension and termination</h2><p>We may restrict or suspend access where reasonably necessary to protect Sitee, its users or others, address a breach of these terms, or comply with law. You may stop using Sitee at any time.</p>
      <h2>Disclaimers and liability</h2><p>Sitee is provided on an "as available" basis. To the extent permitted by law, we exclude implied warranties and liability for indirect or consequential loss. Nothing in these terms excludes liability that cannot legally be excluded, including liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation, or your statutory consumer rights.</p>
      <h2>Changes to these terms</h2><p>We may update these terms from time to time. We will update the date above when changes are made. Continued use after an update means you accept the revised terms.</p>
      <h2>Contact</h2><p>For questions about these terms, contact the Sitee operator, Convex, LLC, through the contact channel published on the Sitee website.</p>
      <p>If you are a UK consumer, nothing in these terms affects rights you have under applicable consumer protection law.</p>
    </>}
  </main>;
}

function SiteeGlyph({className=""}) {
  return <span className={`sitee-glyph ${className}`} aria-hidden="true">
    <i/><i/><i/><i/>
  </span>;
}

function Landing({go,setAuthMode}) {
  return <main className="landing-page">
    <section className="sitee-hero">
      <div className="hero-decoration hero-decoration-a"><SiteeGlyph/></div><div className="hero-decoration hero-decoration-b"><SiteeGlyph/></div><div className="hero-decoration hero-decoration-c"><SiteeGlyph/></div>
      <div className="sitee-hero-copy">
        <p className="sitee-kicker">YOUR IDEAS, BEAUTIFULLY BUILT</p>
        <h1>The last website builder you’ll ever need.</h1>
        <p className="sitee-hero-lede">Turn the idea in your head into a website you’re proud to share. Design your pages, make them yours, and publish when you’re ready.</p>
        <div className="sitee-hero-actions"><button className="sitee-register" onClick={()=>{setAuthMode("register");go("auth");}}>Start building <ArrowRight size={16}/></button><button className="sitee-signin" onClick={()=>{setAuthMode("login");go("auth");}}>Sign in <ArrowRight size={16}/></button></div>
        <p className="sitee-free-note"><span/> Free to get started · No code required</p>
      </div>
      <div className="sitee-builder-preview" aria-label="Sitee website editor preview">
        <div className="builder-preview-top"><div className="builder-preview-brand"><img src="/sitee-logo.svg" alt=""/> Sitee</div><span>Desktop</span><span>Tablet</span><span>Mobile</span><b>Publish ↗</b></div>
        <div className="builder-preview-workspace"><div className="builder-preview-sidebar"><i/><i/><i/><i/><hr/><i/><i/><i/></div><div className="builder-preview-canvas"><div className="builder-preview-site-nav"><b>Studio North</b><span>About&nbsp;&nbsp; Work&nbsp;&nbsp; Contact</span></div><div className="builder-preview-site-hero"><small>INDEPENDENT CREATIVE STUDIO</small><strong>Ideas made<br/>to move you.</strong><p>Thoughtful design for ambitious people.</p><em>Explore our work ↗</em></div><div className="builder-preview-site-image"><span/><i/></div></div></div>
      </div>
      <a className="sitee-down" href="#why-sitee" aria-label="Explore Sitee"><span>↓</span></a>
    </section>
    <section className="sitee-intro-section" id="why-sitee"><div className="sitee-section-label">A BETTER WAY TO BUILD</div><div className="sitee-intro-grid"><h2>Your corner<br/>of the internet.</h2><p>Whether you’re sharing your work, growing a business or starting something completely new, Sitee gives you the tools to bring it to life — without getting in your way.</p></div></section>
    <section className="sitee-features-section"><div className="sitee-section-heading"><div><div className="sitee-section-label">MADE FOR MAKING</div><h2>Everything you need.<br/><span>Nothing you don’t.</span></h2></div><p>A clear, creative space to make a website that looks and feels like yours.</p></div><div className="sitee-feature-grid">
      <article className="sitee-feature-card feature-green"><div className="feature-symbol">✳</div><h3>Design your way</h3><p>Shape your page with flexible sections, your own words and colours that fit your idea.</p><span className="feature-index">01 / DESIGN</span></article>
      <article className="sitee-feature-card feature-lilac"><div className="feature-symbol">▤</div><h3>See it as you build</h3><p>Switch between desktop, tablet and mobile previews as your website takes shape.</p><span className="feature-index">02 / PREVIEW</span></article>
      <article className="sitee-feature-card feature-yellow"><div className="feature-symbol">↗</div><h3>Publish with confidence</h3><p>Save your work to your account and share your published website with the world.</p><span className="feature-index">03 / PUBLISH</span></article>
    </div></section>
    <section className="sitee-steps-section"><div className="sitee-steps-copy"><div className="sitee-section-label">FROM IDEA TO ONLINE</div><h2>Simple to start.<br/><span>Yours to shape.</span></h2><p>Start with a page, make it yours, and keep improving it whenever inspiration strikes.</p><button className="sitee-register" onClick={()=>{setAuthMode("register");go("auth");}}>Create your free account <ArrowRight size={16}/></button></div><div className="sitee-steps-list"><div><b>01</b><span><strong>Create your space</strong><small>Start a new website from your workspace.</small></span></div><div><b>02</b><span><strong>Make it yours</strong><small>Add sections, write your content and choose your style.</small></span></div><div><b>03</b><span><strong>Share it with everyone</strong><small>Publish your work and send people your link.</small></span></div></div></section>
    <section className="sitee-final-cta"><div className="sitee-section-label">YOUR NEXT CHAPTER STARTS HERE</div><h2>Have an idea?<br/>Give it a home.</h2><button onClick={()=>{setAuthMode("register");go("auth");}}>Start building with Sitee <ArrowRight size={17}/></button></section>
  </main>;
}

function Editor({site,setSite,saveSite,publishSite,busy,saved,error,preview,setPreview,go}) {
  const [panelMode,setPanelMode]=useState("visual");
  const [activeCodeFile,setActiveCodeFile]=useState("index.html");
  const [terminalOpen,setTerminalOpen]=useState(true);
  const [customDomain,setCustomDomain]=useState(site.customDomain||"");
  const [domainSuffix,setDomainSuffix]=useState(site.domainSuffix||"my-sitee-site.cc.cd");
  const [selectedSectionId,setSelectedSectionId]=useState("hero");
  const [activePageId,setActivePageId]=useState("home");
  const [draggedSectionId,setDraggedSectionId]=useState(null);
  const rootContent=site.content||starter;
  const legacyHome={id:"home",name:"Home",slug:"",title:rootContent.title,subtitle:rootContent.subtitle,button:rootContent.button,background:rootContent.background,accent:rootContent.accent,text:rootContent.text,sections:rootContent.sections||starter.sections,code:rootContent.code,renderMode:rootContent.renderMode};
  const pageList=rootContent.pages?.length?rootContent.pages:[legacyHome];
  const activePage=pageList.find(page=>page.id===activePageId)||pageList[0];
  const content=activePage||legacyHome;
  const sections=content.sections||starter.sections;
  const patch=(key,value)=>setSite(s=>{const root=s.content||starter;const legacy={...legacyHome,...root};const pages=root.pages?.length?root.pages:[legacy];const updated=pages.map(page=>page.id===activePageId?{...page,[key]:value}:page);const current=updated.find(page=>page.id===activePageId)||updated[0];return {...s,content:{...root,pages:updated,title:current.title,subtitle:current.subtitle,button:current.button,background:current.background,accent:current.accent,text:current.text,sections:current.sections}};});
  const addPage=()=>{const page={id:crypto.randomUUID(),name:"New page",slug:"page-"+(pageList.length+1),title:"A page of its own.",subtitle:"Add a little something wonderful.",button:"Get in touch",background:content.background||starter.background,accent:content.accent||starter.accent,text:content.text||starter.text,sections:[]};const next=[...pageList,page];setSite(s=>({...s,content:{...(s.content||starter),pages:next}}));setActivePageId(page.id);setSelectedSectionId("hero");};
  const renamePage=(id,name)=>{const next=pageList.map(page=>page.id===id?{...page,name,slug:id==="home"?"":slugify(name)}:page);setSite(s=>({...s,content:{...(s.content||starter),pages:next}}));};
  const deletePage=(id)=>{if(pageList.length===1)return;const next=pageList.filter(page=>page.id!==id);setSite(s=>({...s,content:{...(s.content||starter),pages:next}}));if(activePageId===id)setActivePageId(next[0].id);};
  const patchSection=(id,key,value)=>patch("sections",sections.map(section=>section.id===id?{...section,[key]:value}:section));
  const addSection=(type)=>{
    const defaults={
      text:["A little more about us","Add your own words here."],
      features:["What makes us different","A few reasons to choose us."],
      image:["A closer look","Add a short caption to your image."],
      cta:["Ready to get started?","Tell visitors what to do next."],
      contact:["Let's talk","We'd love to hear from you."],
      stats:["The numbers speak","A few numbers worth sharing."],
      testimonial:["Kind words","A note from someone you've worked with."],
      faq:["Frequently asked questions","Answers to the things people ask most."]
    };
    const [heading,body]=defaults[type]||defaults.text;
    const section={id:crypto.randomUUID(),type,heading,body,imageUrl:"",items:type==="features"?["Thoughtful approach","Made around you","Here when you need us"]:type==="stats"?[{value:"10+",label:"Years of experience"},{value:"120",label:"Projects delivered"},{value:"98%",label:"Happy clients"}]:type==="faq"?[{question:"How does it work?",answer:"Tell visitors what they need to know."},{question:"How can I get in touch?",answer:"Add your preferred contact details."}]:[],button:"Get in touch",link:"#",background:"",textAlign:"left"};
    patch("sections",[...sections,section]);setSelectedSectionId(section.id);
  };
  const moveSection=(index,direction)=>{const next=[...sections],target=index+direction;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target],next[index]];patch("sections",next);};
  const reorderSection=(targetId)=>{if(!draggedSectionId||draggedSectionId===targetId)return;const next=[...sections];const from=next.findIndex(x=>x.id===draggedSectionId),to=next.findIndex(x=>x.id===targetId);if(from<0||to<0)return;const [item]=next.splice(from,1);next.splice(to,0,item);patch("sections",next);setDraggedSectionId(null);};
  const save=()=>saveSite({name:site.name,slug:site.slug,domainSuffix,customDomain:customDomain.trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/.*/,""),content:{...rootContent,pages:pageList,title:content.title,subtitle:content.subtitle,button:content.button,sections}});
  const renderSection=(section,index)=> <section
    className={"builder-page-section builder-"+section.type+(selectedSectionId===section.id?" is-selected":"")}
    key={section.id}
    draggable
    onDragStart={()=>setDraggedSectionId(section.id)}
    onDragOver={e=>e.preventDefault()}
    onDrop={e=>{e.preventDefault();reorderSection(section.id);}}
    onClick={()=>setSelectedSectionId(section.id)}
    style={{borderColor:content.accent,background:section.background||"transparent",textAlign:section.textAlign||"left"}}
  >
    <div className="canvas-element-tools"><span>{section.type}</span><button onClick={e=>{e.stopPropagation();moveSection(index,-1);}} disabled={index===0}>↑</button><button onClick={e=>{e.stopPropagation();moveSection(index,1);}} disabled={index===sections.length-1}>↓</button></div>
    {section.type==="image"&&section.imageUrl&&<img className="builder-section-image" src={section.imageUrl} alt={section.heading||"Website image"}/>}
    <div className="builder-section-inner">
      <p className="eyebrow">{section.type==="contact"?"GET IN TOUCH":section.type==="features"?"WHY CHOOSE US":section.type==="cta"?"NEXT STEP":section.type==="stats"?"BY THE NUMBERS":section.type==="testimonial"?"A KIND WORD":section.type==="faq"?"GOOD TO KNOW":"A LITTLE MORE"}</p>
      <h2>{section.heading}</h2><p>{section.body}</p>
      {section.type==="features"&&<div className="builder-feature-items">{(section.items||[]).map((item,i)=><div key={i}><span>0{i+1}</span><b>{item}</b></div>)}</div>}
      {section.type==="stats"&&<div className="builder-feature-items">{(section.items||[]).map((item,i)=><div key={i}><b className="stat-value">{item.value}</b><span>{item.label}</span></div>)}</div>}
      {section.type==="testimonial"&&<blockquote className="builder-testimonial">“{section.quote||section.body}”<b>{section.author||"Your client"}</b></blockquote>}
      {section.type==="faq"&&(section.items||[]).map((item,i)=><details className="builder-faq" key={i}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
      {(section.type==="cta"||section.type==="contact")&&<a className="builder-action" href={section.type==="contact"?"mailto:hello@example.com":section.link||"#"} onClick={e=>e.preventDefault()}>{section.button||"Get in touch"} <ArrowRight size={15}/></a>}
    </div>
  </section>;
  const selectedSection=sections.find(x=>x.id===selectedSectionId);
  return <div className="editor">
    <div className="editor-bar">
      <button className="back-link" onClick={()=>go("dashboard")}><ArrowLeft size={16}/> Dashboard</button>
      <input className="site-name-input" aria-label="Website name" value={site.name} onChange={e=>setSite(s=>({...s,name:e.target.value}))}/>
      <div className="editor-actions"><span className="save-state">{saved?<><Check size={14}/> Saved</>:"Unsaved changes"}</span><button className="button button-light small" onClick={save} disabled={busy}><Save size={15}/> Save</button><button className="button button-dark small" onClick={publishSite} disabled={busy}>{busy?"Publishing…":"Publish"} <ArrowRight size={15}/></button></div>
    </div>
    <div className="editor-workspace">
      <aside className="editor-sidebar">
        {panelMode==="code" ? <>
          <div className="code-project-head"><div><p className="eyebrow">SITE CODE</p><h2>{site.name||"Untitled project"}</h2></div><span className="builder-live-dot">Workspace</span></div>
          <p className="builder-help">A multi-file website workspace. Edit files, switch tabs and see the live browser preview update as you type.</p>
          <div className="code-file-heading"><span>EXPLORER</span><button onClick={()=>{const name=window.prompt("New file name","about.html");if(!name)return;const path=name.includes(".")?name:name+".html";const files={...codeFilesFor(content.code||{})};if(files[path]!==undefined){setActiveCodeFile(path);return;}files[path]=path.endsWith(".css")?"/* Your styles */\n":path.endsWith(".js")?"// Your JavaScript\n":"<main>\n  <h1>New page</h1>\n</main>\n";patch("code",{...(content.code||{}),files});setActiveCodeFile(path);}}>＋ New file</button></div>
          <div className="code-file-tree">{Object.keys(codeFilesFor(content.code||{})).map(path=><button key={path} className={activeCodeFile===path?"active":""} onClick={()=>setActiveCodeFile(path)}><span>{path.endsWith(".html")?"◇":path.endsWith(".css")?"#":"JS"}</span>{path}</button>)}</div>
          <div className="code-workspace-actions"><button onClick={()=>setTerminalOpen(v=>!v)}>{terminalOpen?"Hide":"Show"} output</button><button onClick={()=>patch("renderMode","code")}>Use code when publishing</button></div>
          <div className="code-file-editor"><div className="code-tab">{activeCodeFile}<span>●</span></div><textarea className="code-input code-input-main" spellCheck="false" value={codeFilesFor(content.code||{})[activeCodeFile]??""} onChange={e=>patch("code",{...(content.code||{}),files:{...codeFilesFor(content.code||{}),[activeCodeFile]:e.target.value}})} /></div>
          {terminalOpen&&<div className="code-output"><div><span/> OUTPUT <button onClick={()=>setTerminalOpen(false)}>×</button></div><p>Sitee preview server · Static website</p><p className="code-output-ok">✓ Files loaded. Live preview is running.</p><p>Supported: HTML · CSS · JavaScript</p></div>}
          <button className="button button-light full" onClick={()=>patch("renderMode","visual")}>Switch to visual builder</button>
        </> : <>
          <div className="builder-panel-heading"><div><p className="eyebrow">SITE BUILDER</p><h2>Build your page</h2></div><span className="builder-live-dot">Live</span></div>
          <div className="builder-panel-tabs"><button className="active">Design</button><button onClick={()=>setPanelMode("code")}>Code</button></div>
          <div className="builder-panel-section"><div className="section-heading-row"><p className="eyebrow">PAGES</p><button className="builder-add-page" onClick={addPage}><Plus size={13}/> Add page</button></div>
            {pageList.map(page=><div className={"builder-layer-row "+(activePageId===page.id?"active":"")} key={page.id}><button onClick={()=>{setActivePageId(page.id);setSelectedSectionId("hero");}}><span>▤</span><b>{page.name}</b><small>/{page.slug||""}</small></button>{pageList.length>1&&page.id!=="home"&&<button title="Delete page" onClick={()=>deletePage(page.id)}><Trash2 size={13}/></button>}</div>)}
            <label>Current page name</label><input value={content.name||"Home"} onChange={e=>renamePage(activePageId,e.target.value)}/>
          </div>
          <div className="builder-panel-section"><p className="eyebrow">ADD TO PAGE</p><div className="add-block-grid">
            <button onClick={()=>addSection("text")}><Type size={15}/> Text</button><button onClick={()=>addSection("image")}><ImageIcon size={15}/> Image</button>
            <button onClick={()=>addSection("features")}><LayoutTemplate size={15}/> Features</button><button onClick={()=>addSection("stats")}><Sparkles size={15}/> Statistics</button>
            <button onClick={()=>addSection("testimonial")}><Menu size={15}/> Testimonial</button><button onClick={()=>addSection("faq")}><ChevronDown size={15}/> FAQ</button>
            <button onClick={()=>addSection("cta")}><MousePointer2 size={15}/> Call to action</button><button onClick={()=>addSection("contact")}><Globe2 size={15}/> Contact</button>
          </div></div>
          <div className="builder-panel-section"><p className="eyebrow">PAGE CONTENT</p>
            <button className={"builder-layer-row "+(selectedSectionId==="hero"?"active":"")} onClick={()=>setSelectedSectionId("hero")}><span>◫</span><b>Hero section</b><small>Top of page</small></button>
            {sections.map((section,index)=><div className={"builder-layer-row "+(selectedSectionId===section.id?"active":"")} key={section.id} draggable onDragStart={()=>setDraggedSectionId(section.id)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorderSection(section.id);}}><button onClick={()=>setSelectedSectionId(section.id)}><span>⠿</span><b>{section.heading||section.type}</b><small>{section.type}</small></button><button title="Delete section" onClick={()=>{patch("sections",sections.filter(x=>x.id!==section.id));if(selectedSectionId===section.id)setSelectedSectionId("hero");}}><Trash2 size={14}/></button></div>)}
          </div>
          <div className="builder-panel-section">
            {selectedSectionId==="hero" ? <>
              <p className="eyebrow">HERO SETTINGS</p><label>Headline</label><textarea value={content.title||""} onChange={e=>patch("title",e.target.value)}/><label>Supporting text</label><textarea value={content.subtitle||""} onChange={e=>patch("subtitle",e.target.value)}/><label>Button label</label><input value={content.button||""} onChange={e=>patch("button",e.target.value)}/>
            </> : selectedSection ? <>
              <div className="section-heading-row"><p className="eyebrow">ELEMENT SETTINGS</p><button className="icon-button" title="Delete element" onClick={()=>{patch("sections",sections.filter(x=>x.id!==selectedSection.id));setSelectedSectionId("hero");}}><Trash2 size={15}/></button></div>
              <label>Heading</label><input value={selectedSection.heading||""} onChange={e=>patchSection(selectedSection.id,"heading",e.target.value)}/>
              <label>Body text</label><textarea value={selectedSection.body||""} onChange={e=>patchSection(selectedSection.id,"body",e.target.value)}/>
              {selectedSection.type==="image"&&<><label>Image URL</label><input value={selectedSection.imageUrl||""} placeholder="https://…" onChange={e=>patchSection(selectedSection.id,"imageUrl",e.target.value)}/></>}
              {selectedSection.type==="features"&&(selectedSection.items||[]).map((item,i)=><div key={i}><label>Feature {i+1}</label><input value={item} onChange={e=>patchSection(selectedSection.id,"items",selectedSection.items.map((x,n)=>n===i?e.target.value:x))}/></div>)}
              {selectedSection.type==="stats"&&(selectedSection.items||[]).map((item,i)=><div className="builder-pair-fields" key={i}><div><label>Value</label><input value={item.value} onChange={e=>patchSection(selectedSection.id,"items",selectedSection.items.map((x,n)=>n===i?{...x,value:e.target.value}:x))}/></div><div><label>Label</label><input value={item.label} onChange={e=>patchSection(selectedSection.id,"items",selectedSection.items.map((x,n)=>n===i?{...x,label:e.target.value}:x))}/></div></div>)}
              {selectedSection.type==="testimonial"&&<><label>Quote</label><textarea value={selectedSection.quote||""} onChange={e=>patchSection(selectedSection.id,"quote",e.target.value)}/><label>Attribution</label><input value={selectedSection.author||""} onChange={e=>patchSection(selectedSection.id,"author",e.target.value)}/></>}
              {selectedSection.type==="faq"&&(selectedSection.items||[]).map((item,i)=><div key={i}><label>Question</label><input value={item.question} onChange={e=>patchSection(selectedSection.id,"items",selectedSection.items.map((x,n)=>n===i?{...x,question:e.target.value}:x))}/><label>Answer</label><textarea value={item.answer} onChange={e=>patchSection(selectedSection.id,"items",selectedSection.items.map((x,n)=>n===i?{...x,answer:e.target.value}:x))}/></div>)}
              {(selectedSection.type==="cta"||selectedSection.type==="contact")&&<><label>Button label</label><input value={selectedSection.button||""} onChange={e=>patchSection(selectedSection.id,"button",e.target.value)}/>{selectedSection.type==="cta"&&<><label>Button destination</label><input value={selectedSection.link||""} onChange={e=>patchSection(selectedSection.id,"link",e.target.value)}/></>}</>}
              <label>Section background</label><div className="colour-field"><input type="color" value={selectedSection.background||content.background||"#ffffff"} onChange={e=>patchSection(selectedSection.id,"background",e.target.value)}/><span>{selectedSection.background||"Inherit page colour"}</span></div>
              <label>Text alignment</label><select value={selectedSection.textAlign||"left"} onChange={e=>patchSection(selectedSection.id,"textAlign",e.target.value)}><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select>
            </> : null}
          </div>
          <div className="builder-panel-section"><p className="eyebrow">SITE STYLE</p>
            <label>Page background</label><div className="colour-field"><input type="color" value={content.background||"#ffffff"} onChange={e=>patch("background",e.target.value)}/><span>{content.background}</span></div>
            <label>Accent colour</label><div className="colour-field"><input type="color" value={content.accent||"#b9e5a5"} onChange={e=>patch("accent",e.target.value)}/><span>{content.accent}</span></div>
            <label>Text colour</label><div className="colour-field"><input type="color" value={content.text||"#20231f"} onChange={e=>patch("text",e.target.value)}/><span>{content.text}</span></div>
          </div>
          <div className="builder-panel-section"><p className="eyebrow">PUBLISHING</p><label>Website address</label><div className="slug-field"><span>/s/</span><input value={site.slug||""} onChange={e=>setSite(s=>({...s,slug:slugify(e.target.value)}))}/></div><label>Subdomain ending</label><select value={domainSuffix} onChange={e=>{setDomainSuffix(e.target.value);setSite(s=>({...s,domainSuffix:e.target.value}));}}><option value="my-sitee-site.cc.cd">.my-sitee-site.cc.cd</option><option value="sitee-site.cc.cd">.sitee-site.cc.cd</option></select><p className="hint">https://{site.slug||"yourname"}.{domainSuffix}</p><label>Custom domain</label><input value={customDomain} onChange={e=>setCustomDomain(e.target.value)} placeholder="www.example.com"/><p className="hint">Point your domain's DNS to Vercel and add it to the Sitee project.</p>{error&&<p className="error">{error}</p>}</div>
        </>}
      </aside>
      <section className="canvas-area"><div className="canvas-toolbar"><div className="builder-mode-switch"><button className={panelMode==="visual"?"active":""} onClick={()=>setPanelMode("visual")}>Visual builder</button><button className={panelMode==="code"?"active":""} onClick={()=>setPanelMode("code")}>Code</button></div><div className="device-switch"><button className={preview==="desktop"?"active":""} onClick={()=>setPreview("desktop")} title="Desktop"><Monitor size={16}/></button><button className={preview==="tablet"?"active":""} onClick={()=>setPreview("tablet")} title="Tablet"><Tablet size={16}/></button><button className={preview==="mobile"?"active":""} onClick={()=>setPreview("mobile")} title="Mobile"><Smartphone size={16}/></button></div><span>Live preview</span><span className="preview-note">Select or drag elements to edit</span></div>
        <div className="canvas-scroll">{panelMode==="code" ? <iframe className="code-preview-frame" title="Code preview" sandbox="allow-scripts allow-forms allow-popups" srcDoc={buildCodeDocument(content.code||{html:"",css:"",js:""},activeCodeFile.endsWith(".html")?activeCodeFile:"index.html")}/> : <div className={"site-canvas "+preview} style={{background:content.background||"#fff",color:content.text||"#20231f","--site-accent":content.accent||"#b9e5a5"}}>
          <nav onClick={()=>setSelectedSectionId("hero")}><b>{site.name||"Your website"}</b><div>{pageList.map(page=><a key={page.id} className={page.id===activePageId?"active-page-link":""} href="#" onClick={e=>{e.preventDefault();setActivePageId(page.id);setSelectedSectionId("hero");}}>{page.name}</a>)}<button style={{background:content.accent,color:content.text}} onClick={e=>{e.stopPropagation();setSelectedSectionId("hero");}}>{content.button||"Get started"}</button></div></nav>
          <div className={"canvas-hero "+(selectedSectionId==="hero"?"is-selected":"")} onClick={()=>setSelectedSectionId("hero")}><p className="eyebrow">WELCOME</p><h1>{content.title}</h1><p>{content.subtitle}</p><button style={{background:content.accent,color:content.text}}>{content.button||"Get started"} <ArrowRight size={16}/></button><span className="canvas-element-tag">Hero</span></div>
          {sections.map(renderSection)}
          <button className="canvas-add-section" onClick={()=>addSection("text")}><Plus size={16}/> Add section</button>
        </div>}</div>
      </section>
    </div>
  </div>;
}

function defaultSiteFiles(code={}) {
  return {
    "index.html": code.html || "<main>\n  <h1>Your website starts here.</h1>\n  <p>Edit this page in Sitee.</p>\n</main>",
    "styles.css": code.css || "body { font-family: Inter, Arial, sans-serif; margin: 0; padding: 48px; }",
    "script.js": code.js || "console.log('Sitee website ready');"
  };
}
function codeFilesFor(code={}) {
  return code.files && Object.keys(code.files).length ? code.files : defaultSiteFiles(code);
}
function buildCodeDocument(code={},previewFile="index.html") {
  const files=codeFilesFor(code);
  const html=String(files[previewFile] ?? files["index.html"] ?? code.html ?? Object.entries(files).find(([name])=>name.endsWith(".html"))?.[1] ?? "");
  const css=String(Object.entries(files).filter(([name])=>name.endsWith(".css")).map(([,value])=>value).join("\n") || code.css || "");
  const js=String(Object.entries(files).filter(([name])=>name.endsWith(".js")).map(([,value])=>value).join("\n") || code.js || "");
  const style=css ? "<style>\n"+css+"\n</style>" : "";
  const script=js ? "<scr"+"ipt>\n"+js+"\n</scr"+"ipt>" : "";
  if(/<html[\s>]/i.test(html)) {
    let document=html;
    if(style) document=document.includes("</head>") ? document.replace("</head>",style+"</head>") : style+document;
    if(script) document=document.includes("</body>") ? document.replace("</body>",script+"</body>") : document+script;
    return document;
  }
  return "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"+style+"</head><body>"+html+script+"</body></html>";
}

function PublishedSite({site,error}) {
  if(!site)return <div className="loading-screen"><LoaderCircle className="spin"/><p>{error||"Loading website…"}</p></div>;
  const root=site.content||starter;
  const pages=root.pages||[];
  const c=pages.find(page=>page.slug===site.publishedPageSlug)||pages[0]||root;
  const sections=c.sections||starter.sections;
  const pathMode=window.location.pathname.startsWith("/s/");
  const pageHref=page=>page.slug?(pathMode?"/s/"+(site.slug||site.id)+"/"+page.slug:"/"+page.slug):(pathMode?"/s/"+(site.slug||site.id):"/");
  if(c.renderMode==="code")return <iframe className="published-code-frame" title={site.name||"Published website"} sandbox="allow-scripts allow-forms allow-popups" srcDoc={buildCodeDocument(c.code||{html:"",css:"",js:""})}/>;
  return <main className="published" style={{background:c.background||"#fff",color:c.text||"#20231f","--site-accent":c.accent||"#b9e5a5"}}>
    <nav><b>{site.name}</b><div>{pages.length?pages.map(page=><a key={page.id} href={pageHref(page)}>{page.name}</a>):<><a href="#about">About</a><a href="#contact">Contact</a></>}</div></nav>
    <section className="published-hero"><p className="eyebrow">WELCOME</p><h1>{c.title}</h1><p>{c.subtitle}</p><a className="button" style={{background:c.accent,color:c.text}} href="#contact">{c.button||"Get started"} <ArrowRight size={16}/></a></section>
    {sections.map(section=><section className={"published-content-section published-"+section.type} id={section.id} key={section.id} style={{background:section.background||"transparent",textAlign:section.textAlign||"left"}}>
      {section.type==="image"&&section.imageUrl&&<img className="published-section-image" src={section.imageUrl} alt={section.heading||"Website image"}/>}
      <p className="eyebrow">{section.type==="contact"?"GET IN TOUCH":section.type==="features"?"WHY CHOOSE US":section.type==="stats"?"BY THE NUMBERS":section.type==="testimonial"?"A KIND WORD":section.type==="faq"?"GOOD TO KNOW":"A LITTLE MORE"}</p><h2>{section.heading}</h2><p>{section.body}</p>
      {section.type==="features"&&<div className="published-feature-items">{(section.items||[]).map((item,i)=><div key={i}><span>0{i+1}</span><b>{item}</b></div>)}</div>}
      {section.type==="stats"&&<div className="published-feature-items">{(section.items||[]).map((item,i)=><div key={i}><b className="stat-value">{item.value}</b><span>{item.label}</span></div>)}</div>}
      {section.type==="testimonial"&&<blockquote className="published-testimonial">“{section.quote||section.body}”<b>{section.author||"A happy client"}</b></blockquote>}
      {section.type==="faq"&&(section.items||[]).map((item,i)=><details className="published-faq" key={i}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
      {(section.type==="cta"||section.type==="contact")&&<a className="button" style={{background:c.accent,color:c.text}} href={section.type==="contact"?"mailto:hello@example.com":section.link||"#"}>{section.button||"Get in touch"} <ArrowRight size={16}/></a>}
    </section>)}<footer>Made with Sitee <span>by Convex</span></footer>
  </main>;
}

export default App;