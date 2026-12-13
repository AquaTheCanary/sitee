import { useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup,
  signOut, onAuthStateChanged, updateProfile
} from "firebase/auth";
import {
  addDoc, collection, deleteDoc, doc, getDocs, setDoc, updateDoc,
  serverTimestamp, query, orderBy
} from "firebase/firestore";
import {
  ArrowRight, ArrowLeft, Plus, Globe2, LayoutTemplate, Search, Settings,
  LogOut, MoreHorizontal, Monitor, Smartphone, Tablet, Eye, ExternalLink,
  Save, Check, X, Type, Image as ImageIcon, Square, MousePointer2,
  Palette, Trash2, Copy, ChevronDown, Sparkles, Menu, LoaderCircle
} from "lucide-react";
import {
  auth, db, firebaseConfigured, googleProvider, githubProvider, microsoftProvider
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

  useEffect(() => {
    if (!auth) { setAuthReady(true); return; }
    return onAuthStateChanged(auth, (u) => { setUser(u); setAuthReady(true); });
  }, []);

  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith("/s/")) setView("published");
    else if (path === "/login") { setAuthMode("login"); setView("auth"); }
    else if (path === "/register") { setAuthMode("register"); setView("auth"); }
    else if (path === "/dashboard") setView("dashboard");
    else if (path === "/editor") setView("editor");
  }, []);

  useEffect(() => {
    if (!user || !db) { setSites([]); return; }
    let live = true;
    getDocs(query(collection(db, "users", user.uid, "sites"), orderBy("updatedAt", "desc")))
      .then(s => { if (live) setSites(s.docs.map(d => ({ id: d.id, ...d.data() }))); })
      .catch(e => setError(e.message));
    return () => { live = false; };
  }, [user]);

  useEffect(() => {
    if (view === "dashboard" && !user && authReady && firebaseConfigured) setView("auth");
  }, [view, user, authReady]);

  const go = (next) => {
    setView(next);
    const paths = { home: "/", auth: authMode === "register" ? "/register" : "/login", dashboard: "/dashboard", editor: "/editor" };
    if (paths[next]) window.history.pushState({}, "", paths[next]);
    window.scrollTo(0, 0);
  };

  const authenticate = async (provider) => {
    if (!firebaseConfigured) { setError("Add your Firebase web API key to the environment variables to enable sign-in."); return; }
    setBusy(true); setError("");
    try {
      if (provider === "email") {
        if (authMode === "register") {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          if (displayName) await updateProfile(cred.user, { displayName });
          await setDoc(doc(db, "users", cred.user.uid), { displayName, email, createdAt: serverTimestamp() }, { merge: true });
        } else await signInWithEmailAndPassword(auth, email, password);
      } else await signInWithPopup(auth, provider);
      go("dashboard");
    } catch (e) { setError(e.code === "auth/invalid-credential" ? "Email or password is incorrect." : e.message); }
    finally { setBusy(false); }
  };

  const createSite = async () => {
    if (!user || !db) return;
    setBusy(true); setError("");
    try {
      const data = { name: "Untitled website", slug: slugify("untitled-" + Math.random().toString(36).slice(2, 7)), content: starter, published: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
      const ref = await addDoc(collection(db, "users", user.uid, "sites"), data);
      const site = { id: ref.id, ...data };
      setSites(s => [site, ...s]); setActiveSite(site); go("editor");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const saveSite = async (patch = {}) => {
    if (!user || !db || !activeSite) return;
    const next = { ...activeSite, ...patch, updatedAt: serverTimestamp() };
    setActiveSite(next);
    await updateDoc(doc(db, "users", user.uid, "sites", activeSite.id), { ...patch, updatedAt: serverTimestamp() });
    setSites(s => s.map(x => x.id === activeSite.id ? { ...x, ...patch } : x));
    setSaved(true); setTimeout(() => setSaved(false), 1800);
  };

  const publishSite = async () => {
    if (!activeSite || !user || !db) return;
    setBusy(true); setError("");
    try {
      const slug = slugify(activeSite.slug || activeSite.name);
      const publicData = { ownerId: user.uid, name: activeSite.name, slug, content: activeSite.content || starter, published: true, updatedAt: serverTimestamp() };
      await setDoc(doc(db, "publicSites", slug), publicData);
      await updateDoc(doc(db, "users", user.uid, "sites", activeSite.id), {
        name: activeSite.name,
        slug,
        content: activeSite.content || starter,
        published: true,
        updatedAt: serverTimestamp()
      });
      setActiveSite(s => ({ ...s, slug, published: true }));
      setSites(s => s.map(x => x.id === activeSite.id ? { ...x, slug, published: true } : x));
    } catch (e) { setError("Publishing failed: " + e.message); }
    finally { setBusy(false); }
  };

  const removeSite = async (site) => {
    if (!user || !db || !confirm("Delete this website permanently?")) return;
    await deleteDoc(doc(db, "users", user.uid, "sites", site.id));
    if (site.slug) await deleteDoc(doc(db, "publicSites", site.slug)).catch(() => {});
    setSites(s => s.filter(x => x.id !== site.id));
  };

  const editSite = (site) => { setActiveSite(site); go("editor"); };
  const openPublished = async () => {
    const slug = window.location.pathname.split("/")[2];
    if (!slug || !db) return;
    try {
      const { getDoc } = await import("firebase/firestore");
      const snap = await getDoc(doc(db, "publicSites", slug));
      if (snap.exists()) setActiveSite({ id: slug, ...snap.data() });
      else setError("This website could not be found.");
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { if (view === "published") openPublished(); }, [view]);

  if (!authReady) return <div className="loading-screen"><LoaderCircle className="spin" size={28}/></div>;
  if (view === "published") return <PublishedSite site={activeSite} error={error}/>;

  return (
    <div className="app-shell">
      <div className="ownership"><span className="mini-mark">s</span> Sitee is a product by <b>Convex</b><span className="ownership-dot">✳</span></div>
      <header className="topbar">
        <button className="brand" onClick={() => go(user ? "dashboard" : "home")}><span className="brand-mark">s</span><span>sitee</span></button>
        {view === "home" ? <nav className="public-nav"><a href="#features">Features</a><a href="#responsive">Responsive</a><button className="text-button" onClick={() => {setAuthMode("login");go("auth");}}>Sign in <ArrowRight size={15}/></button><button className="button button-dark small" onClick={() => {setAuthMode("register");go("auth");}}>Get started <ArrowRight size={15}/></button></nav> :
        user ? <div className="user-nav"><span className="avatar">{(user.displayName || user.email || "S")[0].toUpperCase()}</span><span className="user-email">{user.displayName || user.email}</span><button className="icon-button" title="Sign out" onClick={() => signOut(auth)}><LogOut size={18}/></button></div> :
        <button className="text-button" onClick={() => go("home")}>Back to site</button>}
        <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu/></button>
      </header>

      {view === "home" && <Landing go={go} setAuthMode={setAuthMode}/>}
      {view === "auth" && <main className="auth-wrap"><div className="auth-card">
        <button className="back-link" onClick={() => go("home")}><ArrowLeft size={16}/> Back to Sitee</button>
        <div className="auth-symbol">s</div><p className="eyebrow">{authMode === "register" ? "YOUR NEXT CHAPTER" : "WELCOME BACK"}</p>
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
      {view === "editor" && activeSite && <Editor site={activeSite} setSite={setActiveSite} saveSite={saveSite} publishSite={publishSite} busy={busy} saved={saved} error={error} preview={preview} setPreview={setPreview} go={go}/>}
      {view === "editor" && !activeSite && <div className="empty-state"><h2>Choose a website to edit</h2><button className="button button-dark" onClick={()=>go("dashboard")}>Back to dashboard</button></div>}
      <footer className="footer"><span>© {new Date().getFullYear()} Sitee</span><span>Made for ideas that deserve a home.</span><b>by Convex ✳</b></footer>
    </div>
  );
}

function Landing({go,setAuthMode}) {
  return <main>
    <section className="hero">
      <div className="float-mark mark-one">s</div><div className="float-mark mark-two">s</div><div className="float-mark mark-three">s</div><div className="float-mark mark-four">s</div>
      <div className="hero-copy"><p className="eyebrow">A LITTLE SPACE FOR BIG IDEAS</p><h1>The last website builder you’ll ever need.</h1><p className="hero-sub">From first thought to published website. Make something that feels unmistakably yours.</p><div className="hero-actions"><button className="button button-dark" onClick={()=>{setAuthMode("register");go("auth");}}>Register <ArrowRight size={17}/></button><button className="button button-light" onClick={()=>{setAuthMode("login");go("auth");}}>Sign in <ArrowRight size={17}/></button></div><div className="hero-foot"><span className="tiny-stars">✳ ✳ ✳</span> Your ideas look good here.</div></div>
      <div className="hero-art"><div className="preview-window"><div className="preview-nav"><b>your site.</b><span>About</span><span>Work</span><span>Contact</span><button>Let’s talk</button></div><div className="preview-page"><div className="preview-copy"><small>HELLO, WORLD.</small><h2>Make room for<br/><i>something good.</i></h2><p>A little bit of you, out there in the world.</p><button>Explore <ArrowRight size={13}/></button></div><div className="preview-image"><div className="sun"/><div className="hill hill-a"/><div className="hill hill-b"/></div></div></div><div className="art-caption"><span/> A site that feels like yours</div></div>
      <a className="scroll-cue" href="#responsive"><span/> Scroll to explore</a>
    </section>
    <section className="responsive-section" id="responsive"><div className="section-copy"><p className="eyebrow">MADE TO MOVE WITH YOU</p><h2>Any device,<br/>same site.</h2><p>Sitee keeps your website looking its best, whether someone visits on a phone, tablet or computer. One design, thoughtfully adapted to every screen.</p><div className="device-list"><span><Smartphone/> Phone</span><span><Tablet/> Tablet</span><span><Monitor/> Desktop</span></div></div><div className="device-stage"><div className="device-card desktop-device"><div className="device-top"><i/><i/><i/></div><div className="device-inner"><div/><b>Made to feel<br/>like you.</b><span/></div></div><div className="device-card tablet-device"><div className="device-top"><i/><i/><i/></div><div className="device-inner"><div/><b>Made to feel<br/>like you.</b><span/></div></div><div className="device-card phone-device"><div className="phone-notch"/><div className="device-inner"><div/><b>Made to<br/>feel like you.</b><span/></div></div></div></section>
    <section className="features-section" id="features"><p className="eyebrow">LESS FUSS. MORE MAKING.</p><h2>Everything you need.<br/><i>Nothing in your way.</i></h2><div className="feature-grid"><article><span className="feature-icon green"><MousePointer2/></span><h3>Make it yours</h3><p>Shape every detail with an intuitive visual editor.</p></article><article><span className="feature-icon lilac"><Palette/></span><h3>Find your feel</h3><p>Colours, type and layouts that make it unmistakably yours.</p></article><article><span className="feature-icon yellow"><Globe2/></span><h3>Put it out there</h3><p>Publish your website and share it with the world.</p></article></div></section>
    <section className="closing-cta"><p className="eyebrow">READY WHEN YOU ARE</p><h2>Your next idea<br/>deserves a website.</h2><button className="button button-dark" onClick={()=>{setAuthMode("register");go("auth");}}>Let’s make it happen <ArrowRight size={17}/></button></section>
  </main>;
}

function Editor({site,setSite,saveSite,publishSite,busy,saved,error,preview,setPreview,go}) {
  const content = site.content || starter;
  const sections = content.sections || starter.sections;
  const patch = (key,value) => setSite(s=>({...s,content:{...(s.content||starter),[key]:value}}));
  const patchSection = (id,key,value) => patch("sections",sections.map(section=>section.id===id?{...section,[key]:value}:section));
  const addSection = () => patch("sections",[...sections,{id:crypto.randomUUID(),type:"text",heading:"A new section.",body:"Add your own words here."}]);
  const moveSection = (index,direction) => {
    const next=[...sections]; const target=index+direction;
    if(target<0||target>=next.length)return;
    [next[index],next[target]]=[next[target],next[index]]; patch("sections",next);
  };
  const save = () => saveSite({name:site.name,slug:site.slug,content:{...content,sections}});
  return <div className="editor">
    <div className="editor-bar"><button className="back-link" onClick={()=>go("dashboard")}><ArrowLeft size={16}/> Dashboard</button><input className="site-name-input" value={site.name} onChange={e=>setSite(s=>({...s,name:e.target.value}))}/><div className="editor-actions"><span className="save-state">{saved ? <><Check size={14}/> Saved</> : "Unsaved changes"}</span><button className="button button-light small" onClick={save} disabled={busy}><Save size={15}/> Save</button><button className="button button-dark small" onClick={publishSite} disabled={busy}>{busy?"Publishing…":"Publish"} <ArrowRight size={15}/></button></div></div>
    <div className="editor-workspace"><aside className="editor-sidebar"><p className="eyebrow">HERO SECTION</p><label>Headline</label><textarea value={content.title} onChange={e=>patch("title",e.target.value)}/><label>Supporting text</label><textarea value={content.subtitle} onChange={e=>patch("subtitle",e.target.value)}/><label>Button label</label><input value={content.button} onChange={e=>patch("button",e.target.value)}/><div className="panel-divider"/><p className="eyebrow">APPEARANCE</p><label>Background colour</label><div className="colour-field"><input type="color" value={content.background} onChange={e=>patch("background",e.target.value)}/><span>{content.background}</span></div><label>Accent colour</label><div className="colour-field"><input type="color" value={content.accent} onChange={e=>patch("accent",e.target.value)}/><span>{content.accent}</span></div><label>Text colour</label><div className="colour-field"><input type="color" value={content.text} onChange={e=>patch("text",e.target.value)}/><span>{content.text}</span></div>
      <div className="panel-divider"/><div className="section-heading-row"><p className="eyebrow">PAGE SECTIONS</p><button className="add-section" onClick={addSection}><Plus size={14}/> Add</button></div>
      {sections.map((section,index)=><div className="section-edit-card" key={section.id}><div className="section-edit-top"><b>{section.type==="contact"?"Contact section":"Text section"} {index+1}</b><div><button title="Move up" disabled={index===0} onClick={()=>moveSection(index,-1)}>↑</button><button title="Move down" disabled={index===sections.length-1} onClick={()=>moveSection(index,1)}>↓</button><button title="Remove section" onClick={()=>patch("sections",sections.filter(item=>item.id!==section.id))}>×</button></div></div><label>Heading</label><input value={section.heading} onChange={e=>patchSection(section.id,"heading",e.target.value)}/><label>Text</label><textarea value={section.body} onChange={e=>patchSection(section.id,"body",e.target.value)}/></div>)}
      <div className="panel-divider"/><label>Public address</label><input value={site.slug||""} onChange={e=>setSite(s=>({...s,slug:slugify(e.target.value)}))}/><p className="hint">Your published page will be at /s/{site.slug}</p>{error&&<p className="error">{error}</p>}
    </aside>
    <section className="canvas-area"><div className="canvas-toolbar"><div className="device-switch"><button className={preview==="desktop"?"active":""} onClick={()=>setPreview("desktop")}><Monitor size={16}/></button><button className={preview==="tablet"?"active":""} onClick={()=>setPreview("tablet")}><Tablet size={16}/></button><button className={preview==="mobile"?"active":""} onClick={()=>setPreview("mobile")}><Smartphone size={16}/></button></div><span>Live preview</span><span className="preview-note">Changes appear as you type</span></div><div className="canvas-scroll"><div className={"site-canvas "+preview} style={{background:content.background,color:content.text}}><nav><b>{site.name || "Your site"}</b><div><a href="#about">About</a><a href="#contact">Contact</a><button style={{background:content.accent,color:content.text}}>{content.button}</button></div></nav><div className="canvas-hero"><p className="eyebrow">WELCOME TO MY WEBSITE</p><h1>{content.title}</h1><p>{content.subtitle}</p><button style={{background:content.accent,color:content.text}}>{content.button} <ArrowRight size={16}/></button><div className="canvas-art" style={{background:content.accent}}><span>✳</span></div></div>{sections.map(section=><section className="canvas-content-section" id={section.id} key={section.id}><p className="eyebrow">{section.type==="contact"?"GET IN TOUCH":"A LITTLE MORE"}</p><h2>{section.heading}</h2><p>{section.body}</p>{section.type==="contact"&&<a href="mailto:hello@example.com">Get in touch <ArrowRight size={14}/></a>}</section>)}</div></div></section></div>
  </div>;
}

function PublishedSite({site,error}) {
  if (!site) return <div className="loading-screen"><LoaderCircle className="spin"/><p>{error||"Loading website…"}</p></div>;
  const c=site.content||starter;
  const sections=c.sections||starter.sections;
  return <main className="published" style={{background:c.background,color:c.text}}><nav><b>{site.name}</b><div><a href="#about">About</a><a href="#contact">Contact</a></div></nav><section className="published-hero"><p className="eyebrow">WELCOME TO MY WEBSITE</p><h1>{c.title}</h1><p>{c.subtitle}</p><a className="button" style={{background:c.accent,color:c.text}} href="#contact">{c.button} <ArrowRight size={16}/></a><div className="published-art" style={{background:c.accent}}>✳</div></section>{sections.map(section=><section className="published-content-section" id={section.id} key={section.id}><p className="eyebrow">{section.type==="contact"?"GET IN TOUCH":"A LITTLE MORE"}</p><h2>{section.heading}</h2><p>{section.body}</p>{section.type==="contact"&&<a className="button" style={{background:c.accent,color:c.text}} href="mailto:hello@example.com">Get in touch <ArrowRight size={16}/></a>}</section>)}<footer>Made with Sitee <span>by Convex</span></footer></main>;
}

export default App;