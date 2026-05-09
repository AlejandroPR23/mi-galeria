import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";

// ── Config ───────────────────────────────────────────────────────────────────
const CFG = {
  ps1w: 320, galW: 8, galH: 4.2,
  sec: 10, playerH: 1.65,
  speed: 5.5, sens: 0.0025, dist: 3.5,
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function mkPlane(scene, mat, w, h, x, y, z, rx = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m);
}
function mkBox(scene, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); scene.add(m);
}
function titleCanvas(text) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1a0e2e"; ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = "#c8a44a"; ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  const words = text.split(" ");
  let line = "", y = 34;
  for (const w of words) {
    if ((line + w).length > 13) { ctx.fillText(line.trim(), 64, y); line = ""; y += 15; }
    line += w + " ";
  }
  if (line.trim()) ctx.fillText(line.trim(), 64, y);
  ctx.fillStyle = "rgba(200,164,74,0.4)"; ctx.font = "7px monospace";
  ctx.fillText("[ clic para leer ]", 64, 85);
  return c;
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function PS1Gallery() {
  const mountRef    = useRef(null);
  const posRef      = useRef(new THREE.Vector3(0, CFG.playerH, 0.5));
  const yawRef      = useRef(0);
  const pitchRef    = useRef(0);
  const playingRef  = useRef(false);
  const frameHitRef = useRef(null);

  const [artworks, setArtworks] = useState([]);
  const [ui,       setUi]       = useState("start");
  const [viewing,  setViewing]  = useState(null);
  const [nearFrame,setNearFrame]= useState(false);
  const [form,     setForm]     = useState({ title: "", message: "", img: "" });
  const [ready,    setReady]    = useState(false);

  // ── Load ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const r = localStorage.getItem("ps1gallery-v1");
        if (r) setArtworks(JSON.parse(r));
      } catch {}
      setReady(true);
    })();
  }, []);

  const persist = async (arts) => {
    try { localStorage.setItem("ps1gallery-v1", JSON.stringify(arts)); } catch {}
  };

  const enterPlay = useCallback(() => {
    playingRef.current = true;
    if (mountRef.current) mountRef.current.style.cursor = "none";
    setUi("play");
  }, []);

  const exitPlay = useCallback(() => {
    playingRef.current = false;
    if (mountRef.current) mountRef.current.style.cursor = "";
    setUi("start");
  }, []);

  // ── Three.js ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ready) return;
    const el = mountRef.current;
    if (!el) return;
    const W = el.clientWidth || 800, H = el.clientHeight || 600;
    const ps1H = Math.round(CFG.ps1w * H / W);

    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(W, H); renderer.setPixelRatio(1);
    el.appendChild(renderer.domElement);

    const rt = new THREE.WebGLRenderTarget(CFG.ps1w, ps1H, {
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    });
    const postScene = new THREE.Scene();
    postScene.add(new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: rt.texture })
    ));
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0e0916, 4, 28);
    scene.background = new THREE.Color(0x0e0916);

    const cam = new THREE.PerspectiveCamera(72, W / H, 0.05, 60);
    cam.rotation.order = "YXZ";
    cam.position.copy(posRef.current);

    // ── Gallery geometry ──────────────────────────────────────────────────
    const n   = Math.max(3, Math.ceil(artworks.length / 2) + 1);
    const len = n * CFG.sec;
    const cz  = -len / 2;

    const mWall  = new THREE.MeshLambertMaterial({ color: 0x2c1c3e });
    const mFloor = new THREE.MeshLambertMaterial({ color: 0x150d20 });
    const mCeil  = new THREE.MeshLambertMaterial({ color: 0x1d1130 });
    const mArch  = new THREE.MeshLambertMaterial({ color: 0x3d2055 });
    const mGold  = new THREE.MeshLambertMaterial({ color: 0xc8a44a });
    const mDark  = new THREE.MeshLambertMaterial({ color: 0x100820 });

    mkPlane(scene, mFloor, CFG.galW, len,      0, 0,          cz, -Math.PI/2, 0);
    mkPlane(scene, mCeil,  CFG.galW, len,      0, CFG.galH,   cz,  Math.PI/2, 0);
    mkPlane(scene, mWall,  len, CFG.galH,     -CFG.galW/2, CFG.galH/2, cz, 0,  Math.PI/2);
    mkPlane(scene, mWall,  len, CFG.galH,      CFG.galW/2, CFG.galH/2, cz, 0, -Math.PI/2);
    mkPlane(scene, mWall,  CFG.galW, CFG.galH, 0, CFG.galH/2, -len);
    mkPlane(scene, mDark,  CFG.galW, 2,         0, 1, 1, 0, Math.PI);

    mkBox(scene, mArch, len, 0.12, 0.12, -CFG.galW/2+0.06, 0.06, cz);
    mkBox(scene, mArch, len, 0.12, 0.12,  CFG.galW/2-0.06, 0.06, cz);
    mkBox(scene, mArch, len, 0.1,  0.1,  -CFG.galW/2+0.05, CFG.galH-0.05, cz);
    mkBox(scene, mArch, len, 0.1,  0.1,   CFG.galW/2-0.05, CFG.galH-0.05, cz);

    for (let i = 1; i < n; i++) {
      const az = -i * CFG.sec;
      mkBox(scene, mArch, CFG.galW+0.01, 0.5,  0.3,  0, CFG.galH-0.25, az);
      mkBox(scene, mArch, 0.36, CFG.galH, 0.3, -CFG.galW/2+0.18, CFG.galH/2, az);
      mkBox(scene, mArch, 0.36, CFG.galH, 0.3,  CFG.galW/2-0.18, CFG.galH/2, az);
      mkBox(scene, mGold, CFG.galW-0.72, 0.04, 0.04, 0, CFG.galH-0.5, az);
    }

    scene.add(new THREE.AmbientLight(0xffffff, 0.18));
    for (let i = 0; i < n; i++) {
      const lz = -(i + 0.5) * CFG.sec;
      const l = new THREE.PointLight(0xffddb0, 1.8, 14);
      l.position.set(0, CFG.galH - 0.3, lz); scene.add(l);
      mkBox(scene, mGold, 0.55, 0.06, 0.55, 0, CFG.galH - 0.03, lz);
    }

    // ── Artwork frames ────────────────────────────────────────────────────
    const frames = [];

    artworks.forEach((art, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const sec  = Math.floor(idx / 2);
      const fz   = -(sec * CFG.sec + CFG.sec * 0.5);
      const fx   = side * (CFG.galW / 2);
      const ry   = side < 0 ? Math.PI/2 : -Math.PI/2;

      const g = new THREE.Group();
      g.position.set(fx, CFG.playerH + 0.32, fz);
      g.rotation.y = ry;

      const border = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.5, 0.09), mGold);
      border.position.z = -0.055; g.add(border);

      const mat2 = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 1.28),
        new THREE.MeshLambertMaterial({ color: 0x1a0e2e })
      );
      mat2.position.z = 0.005; g.add(mat2);

      let picMat;
      if (art.img) {
        const tex = new THREE.TextureLoader().load(art.img);
        tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
        picMat = new THREE.MeshBasicMaterial({ map: tex });
      } else {
        const tc = titleCanvas(art.title || "Sin título");
        const tex = new THREE.CanvasTexture(tc);
        tex.minFilter = THREE.NearestFilter;
        picMat = new THREE.MeshBasicMaterial({ map: tex });
      }
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.22), picMat);
      pic.position.z = 0.01; pic.userData.artwork = art;
      g.add(pic); frames.push(pic);

      [-1, 1].forEach(s => {
        const sconce = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6),
          new THREE.MeshLambertMaterial({ color: 0xb89040 })
        );
        sconce.position.set(s * 1.12, 0.5, -0.05);
        sconce.rotation.z = Math.PI / 2; g.add(sconce);
        const sl = new THREE.PointLight(0xfff0c0, 0.7, 3);
        sl.position.set(s * 1.12 + s * 0.15, 0.5, 0.1); g.add(sl);
      });

      scene.add(g);

      const lc = document.createElement("canvas");
      lc.width = 192; lc.height = 28;
      const lctx = lc.getContext("2d");
      lctx.fillStyle = "#1a0e2e"; lctx.fillRect(0, 0, 192, 28);
      lctx.fillStyle = "#c8a44a88"; lctx.font = "8px monospace";
      lctx.textAlign = "center";
      lctx.fillText(art.title.slice(0, 22), 96, 18);
      const lg = new THREE.Group();
      lg.position.set(fx, CFG.playerH + 0.32 - 0.82, fz);
      lg.rotation.y = ry;
      lg.add(new THREE.Mesh(
        new THREE.PlaneGeometry(1.62, 0.28),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc) })
      ));
      scene.add(lg);
    });

    if (artworks.length === 0) {
      const hc = document.createElement("canvas");
      hc.width = 256; hc.height = 64;
      const hctx = hc.getContext("2d");
      hctx.fillStyle = "#0e0916"; hctx.fillRect(0, 0, 256, 64);
      hctx.fillStyle = "#3d2055"; hctx.font = "10px monospace";
      hctx.textAlign = "center";
      hctx.fillText("[ galería vacía ]", 128, 28);
      hctx.fillText("agrega obras desde el menú", 128, 46);
      const hm = new THREE.Mesh(
        new THREE.PlaneGeometry(4, 1),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc) })
      );
      hm.position.set(0, CFG.playerH, -CFG.sec * 0.5);
      scene.add(hm);
    }

    // ── Player state ──────────────────────────────────────────────────────
    let yaw = yawRef.current, pitch = pitchRef.current;
    const mouse = { dx: 0, dy: 0 }, keys = {};
    const pos = posRef.current.clone();
    const maxX = CFG.galW/2 - 0.4;
    const minZ = -len + 0.4, maxZ = 0.6;
    const ray = new THREE.Raycaster();

    // ── Mouse tracking (iframe-compatible, no pointer lock) ───────────────
    let lastMX = null, lastMY = null;
    let mouseDownTime = 0, mouseDownX = 0, mouseDownY = 0;

    const onMM = (e) => {
      if (!playingRef.current) return;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (lastMX !== null) {
        mouse.dx += mx - lastMX;
        mouse.dy += my - lastMY;
      }
      lastMX = mx; lastMY = my;
    };
    const onML = () => { lastMX = null; lastMY = null; };
    const onMD = (e) => {
      if (!playingRef.current) return;
      mouseDownTime = Date.now();
      mouseDownX = e.clientX; mouseDownY = e.clientY;
      lastMX = null; lastMY = null;
    };
    const onMU = (e) => {
      if (!playingRef.current) return;
      const elapsed = Date.now() - mouseDownTime;
      const moved = Math.hypot(e.clientX - mouseDownX, e.clientY - mouseDownY);
      // Short tap without drag → interact
      if (elapsed < 300 && moved < 8 && frameHitRef.current) {
        const art = frameHitRef.current;
        playingRef.current = false;
        el.style.cursor = "";
        setViewing(art);
        setUi("view");
      }
    };
    const onKD = (e) => {
      keys[e.code] = true;
      if (e.code === "Escape" && playingRef.current) {
        playingRef.current = false;
        el.style.cursor = "";
        setUi("start");
      }
    };
    const onKU = (e) => { keys[e.code] = false; };

    el.addEventListener("mousemove",  onMM);
    el.addEventListener("mouseleave", onML);
    el.addEventListener("mousedown",  onMD);
    el.addEventListener("mouseup",    onMU);
    document.addEventListener("keydown", onKD);
    document.addEventListener("keyup",   onKU);

    // ── Render loop ───────────────────────────────────────────────────────
    let fid, prev = performance.now(), prevNear = false;

    const tick = () => {
      fid = requestAnimationFrame(tick);
      const now = performance.now(), dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      if (playingRef.current) {
        yaw -= mouse.dx * CFG.sens;
        pitch = Math.max(-1.1, Math.min(1.1, pitch - mouse.dy * CFG.sens));
        mouse.dx = mouse.dy = 0;
        yawRef.current = yaw; pitchRef.current = pitch;

        const s = Math.sin(yaw), c = Math.cos(yaw);
        const fwd   = new THREE.Vector3(-s, 0, -c);
        const right = new THREE.Vector3( c, 0, -s);
        const mv    = new THREE.Vector3();

        if (keys["KeyW"] || keys["ArrowUp"])    mv.addScaledVector(fwd,    1);
        if (keys["KeyS"] || keys["ArrowDown"])  mv.addScaledVector(fwd,   -1);
        if (keys["KeyA"] || keys["ArrowLeft"])  mv.addScaledVector(right, -1);
        if (keys["KeyD"] || keys["ArrowRight"]) mv.addScaledVector(right,  1);

        if (mv.lengthSq() > 0) {
          mv.normalize().multiplyScalar(CFG.speed * dt);
          pos.x = Math.max(-maxX, Math.min(maxX, pos.x + mv.x));
          pos.z = Math.max(minZ,  Math.min(maxZ,  pos.z + mv.z));
          posRef.current.copy(pos);
        }

        const bob = mv.lengthSq() > 0 ? Math.sin(now * 0.009) * 0.022 : 0;
        cam.position.set(pos.x, pos.y + bob, pos.z);
        cam.rotation.y = yaw; cam.rotation.x = pitch;

        ray.setFromCamera(new THREE.Vector2(0, 0), cam);
        const ph = ray.intersectObjects(frames);
        const near = ph.length > 0 && ph[0].distance < CFG.dist;
        frameHitRef.current = near ? ph[0].object.userData.artwork : null;
        if (near !== prevNear) { prevNear = near; setNearFrame(near); }
      }

      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    };
    tick();

    return () => {
      cancelAnimationFrame(fid);
      el.removeEventListener("mousemove",  onMM);
      el.removeEventListener("mouseleave", onML);
      el.removeEventListener("mousedown",  onMD);
      el.removeEventListener("mouseup",    onMU);
      document.removeEventListener("keydown", onKD);
      document.removeEventListener("keyup",   onKU);
      rt.dispose(); renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [ready, artworks]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const addArt = async () => {
    if (!form.title.trim()) return;
    const a = {
      id: Date.now(),
      title: form.title.trim(),
      message: form.message.trim(),
      img: form.img,
      date: new Date().toLocaleDateString("es-CO", { day:"numeric", month:"long", year:"numeric" }),
    };
    const next = [...artworks, a];
    setArtworks(next); await persist(next);
    setForm({ title: "", message: "", img: "" }); setUi("start");
  };

  const delArt = async (id) => {
    const next = artworks.filter(a => a.id !== id);
    setArtworks(next); await persist(next);
  };

  const handleImg = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas");
        const MAX = 320, r = Math.min(MAX/img.width, MAX/img.height, 1);
        cv.width = Math.round(img.width*r); cv.height = Math.round(img.height*r);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        setForm(f => ({ ...f, img: cv.toDataURL("image/jpeg", 0.75) }));
      };
      img.src = ev.target.result;
    };
    rd.readAsDataURL(f);
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const OVL = {
    position:"absolute", inset:0, zIndex:20,
    display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
    background:"rgba(8,4,16,0.93)", padding:24, boxSizing:"border-box",
  };
  const BTN = (col, sm) => ({
    background:"transparent", border:`1px solid ${col}`, color:col,
    padding: sm ? "7px 18px" : "10px 26px",
    fontFamily:"'Courier New',monospace", fontSize: sm ? 11 : 13,
    cursor:"pointer", letterSpacing:2, transition:"opacity .15s",
  });
  const INP = {
    background:"#110820", border:"1px solid #3d2055", color:"#ddd",
    padding:"10px 14px", fontFamily:"'Courier New',monospace", fontSize:13,
    width:"min(360px,88vw)", outline:"none", boxSizing:"border-box",
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ width:"100vw", height:"100vh", position:"relative",
      background:"#0e0916", fontFamily:"'Courier New',monospace",
      color:"#ddd", overflow:"hidden", userSelect:"none" }}>

      <div ref={mountRef} style={{ width:"100%", height:"100%" }} />

      {/* CRT scanlines */}
      <div style={{ position:"absolute", inset:0, pointerEvents:"none", zIndex:5,
        backgroundImage:"repeating-linear-gradient(0deg,transparent,transparent 1px,rgba(0,0,0,0.09) 1px,rgba(0,0,0,0.09) 2px)" }} />

      {/* Vignette */}
      <div style={{ position:"absolute", inset:0, pointerEvents:"none", zIndex:6,
        background:"radial-gradient(ellipse at center,transparent 48%,rgba(4,2,10,0.78) 100%)" }} />

      {/* Crosshair */}
      {ui === "play" && (
        <div style={{ position:"absolute", top:"50%", left:"50%",
          transform:"translate(-50%,-50%)", zIndex:10, pointerEvents:"none", textAlign:"center" }}>
          <svg width="22" height="22" viewBox="0 0 22 22">
            {([[11,0,11,8],[11,14,11,22],[0,11,8,11],[14,11,22,11]]).map(([x1,y1,x2,y2],i) => (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={nearFrame ? "#c8a44a" : "rgba(255,255,255,0.55)"} strokeWidth="1.5" />
            ))}
            {nearFrame && <circle cx="11" cy="11" r="2" fill="#c8a44a" />}
          </svg>
          {nearFrame && (
            <div style={{ fontSize:9, color:"#c8a44a", marginTop:4,
              letterSpacing:2, textShadow:"0 0 8px #c8a44a88" }}>
              [ CLICK PARA VER ]
            </div>
          )}
        </div>
      )}

      {/* HUD while playing */}
      {ui === "play" && (
        <>
          <div style={{ position:"absolute", bottom:12, left:"50%",
            transform:"translateX(-50%)", fontSize:9, opacity:0.35,
            zIndex:10, whiteSpace:"nowrap", letterSpacing:1, pointerEvents:"none" }}>
            WASD · ARRASTRAR RATÓN → MIRAR · ESC → MENÚ
          </div>
          <button
            style={{ position:"absolute", top:12, left:16, zIndex:30,
              background:"transparent", border:"1px solid rgba(200,164,74,0.4)",
              color:"rgba(200,164,74,0.55)", padding:"5px 12px",
              fontFamily:"'Courier New',monospace", fontSize:10,
              cursor:"pointer", letterSpacing:1 }}
            onClick={exitPlay}>
            ← MENÚ
          </button>
          {artworks.length > 0 && (
            <div style={{ position:"absolute", top:14, right:16, fontSize:9,
              opacity:0.35, zIndex:10, letterSpacing:2, pointerEvents:"none" }}>
              {artworks.length} OBRA{artworks.length !== 1 ? "S" : ""}
            </div>
          )}
        </>
      )}

      {/* ── START ── */}
      {ui === "start" && (
        <div style={OVL}>
          <div style={{ fontSize:9, letterSpacing:8, color:"#c8a44a", opacity:0.5, marginBottom:8 }}>
            PERSONAL GALLERY v1.0
          </div>
          <div style={{ fontSize:38, letterSpacing:6, color:"#c8a44a",
            textShadow:"0 0 50px #c8a44a44", marginBottom:8 }}>
            ✦ GALERÍA ✦
          </div>
          <div style={{ fontSize:9, opacity:0.3, marginBottom:34, letterSpacing:3 }}>
            UN ESPACIO PARA TUS RECUERDOS
          </div>
          <button style={BTN("#c8a44a")} onClick={enterPlay}>▶  ENTRAR A LA GALERÍA</button>
          <div style={{ height:12 }} />
          <button style={BTN("#9a7dd4")} onClick={() => setUi("add")}>+  AGREGAR NUEVA OBRA</button>
          {artworks.length > 0 && (
            <>
              <div style={{ height:12 }} />
              <button style={BTN("#556", true)} onClick={() => setUi("manage")}>
                ⊞  COLECCIÓN ({artworks.length} obra{artworks.length !== 1 ? "s" : ""})
              </button>
            </>
          )}
          {artworks.length === 0 && (
            <div style={{ fontSize:9, opacity:0.25, textAlign:"center",
              marginTop:22, lineHeight:1.9, maxWidth:260 }}>
              La galería está vacía.<br/>Agrega tu primera obra para comenzar.
            </div>
          )}
          <div style={{ fontSize:8, opacity:0.18, marginTop:28, textAlign:"center", lineHeight:2 }}>
            CONTROLES: WASD para caminar · arrastrar ratón para girar<br/>
            Acércate a un cuadro y haz clic corto para leerlo
          </div>
        </div>
      )}

      {/* ── ADD ── */}
      {ui === "add" && (
        <div style={OVL}>
          <div style={{ fontSize:9, letterSpacing:6, color:"#9a7dd4", marginBottom:4 }}>NUEVA OBRA</div>
          <div style={{ fontSize:22, color:"#c8a44a", letterSpacing:4, marginBottom:22 }}>
            ✦ AGREGAR CUADRO ✦
          </div>
          <input style={INP} placeholder="Título de la obra *"
            value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))} />
          <div style={{ height:10 }} />
          <textarea style={{ ...INP, resize:"vertical", minHeight:110 }}
            placeholder={"¿Qué pasaba en tu mente en ese momento?\nEscribe tu reflexión, recuerdo o pensamiento..."}
            value={form.message} rows={5}
            onChange={e => setForm(f => ({...f, message: e.target.value}))} />
          <div style={{ height:14 }} />
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <label style={{ ...BTN("#8a6fd4"), cursor:"pointer" }}>
              📷 SUBIR IMAGEN
              <input type="file" accept="image/*" onChange={handleImg} style={{ display:"none" }} />
            </label>
            {form.img
              ? <div style={{ position:"relative" }}>
                  <img src={form.img} alt="" style={{ height:58, border:"2px solid #c8a44a" }} />
                  <button onClick={() => setForm(f => ({...f, img:""}))}
                    style={{ position:"absolute", top:-8, right:-8, background:"#3d2055",
                      border:"1px solid #c8a44a", color:"#c8a44a", width:18, height:18,
                      fontSize:10, cursor:"pointer", padding:0, lineHeight:1 }}>✕</button>
                </div>
              : <span style={{ fontSize:9, opacity:0.35 }}>opcional</span>}
          </div>
          <div style={{ height:22 }} />
          <div style={{ display:"flex", gap:14 }}>
            <button style={{ ...BTN("#c8a44a"), opacity: form.title.trim() ? 1 : 0.35 }}
              onClick={addArt} disabled={!form.title.trim()}>✓ GUARDAR OBRA</button>
            <button style={{ ...BTN("#555"), opacity:0.7 }}
              onClick={() => { setUi("start"); setForm({title:"",message:"",img:""}); }}>
              ✗ CANCELAR
            </button>
          </div>
        </div>
      )}

      {/* ── VIEW ── */}
      {ui === "view" && viewing && (
        <div style={OVL}>
          {viewing.img && (
            <img src={viewing.img} alt=""
              style={{ maxWidth:"min(340px,82vw)", maxHeight:"36vh",
                border:"2px solid #c8a44a", boxShadow:"0 0 50px #c8a44a22",
                marginBottom:18, display:"block" }} />
          )}
          <div style={{ fontSize:22, color:"#c8a44a", letterSpacing:3, marginBottom:6 }}>
            {viewing.title}
          </div>
          {viewing.date && (
            <div style={{ fontSize:9, opacity:0.3, marginBottom:18, letterSpacing:2 }}>
              {viewing.date}
            </div>
          )}
          {viewing.message && (
            <div style={{ fontSize:13, maxWidth:440, opacity:0.88, lineHeight:1.9,
              whiteSpace:"pre-wrap", borderLeft:"2px solid #3d2055",
              paddingLeft:16, marginBottom:24, textAlign:"left" }}>
              {viewing.message}
            </div>
          )}
          <button style={BTN("#c8a44a")}
            onClick={() => { setViewing(null); setUi("start"); }}>← REGRESAR</button>
        </div>
      )}

      {/* ── MANAGE ── */}
      {ui === "manage" && (
        <div style={{ ...OVL, justifyContent:"flex-start", paddingTop:36, overflowY:"auto" }}>
          <div style={{ fontSize:20, color:"#c8a44a", letterSpacing:4, marginBottom:22 }}>
            ✦ COLECCIÓN ✦
          </div>
          <div style={{ width:"min(460px,92vw)", display:"flex", flexDirection:"column",
            gap:10, marginBottom:22 }}>
            {artworks.length === 0 && (
              <div style={{ fontSize:11, opacity:0.35, textAlign:"center", padding:"20px 0" }}>
                No hay obras todavía.
              </div>
            )}
            {artworks.map((a, i) => (
              <div key={a.id} style={{ display:"flex", alignItems:"center", gap:12,
                background:"rgba(255,255,255,0.03)", border:"1px solid #2a1a3a", padding:"10px 14px" }}>
                {a.img && (
                  <img src={a.img} alt="" style={{ width:44, height:34, objectFit:"cover",
                    flexShrink:0, border:"1px solid #3d2055" }} />
                )}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:12, color:"#c8a44a", overflow:"hidden",
                    textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{a.title}</div>
                  <div style={{ fontSize:9, opacity:0.35 }}>
                    {a.date} · Sala {Math.floor(i/2)+1} · {i%2===0 ? "pared izquierda" : "pared derecha"}
                  </div>
                </div>
                <button onClick={() => delArt(a.id)}
                  style={{ background:"transparent", border:"1px solid #3d2055",
                    color:"#a06070", padding:"4px 10px",
                    fontFamily:"'Courier New',monospace", fontSize:11, cursor:"pointer" }}>
                  🗑
                </button>
              </div>
            ))}
          </div>
          <button style={BTN("#c8a44a")} onClick={() => setUi("start")}>← REGRESAR</button>
        </div>
      )}
    </div>
  );
}