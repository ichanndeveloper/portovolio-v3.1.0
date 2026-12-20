/* ==========================================================================
   IChan.dev — interaksi utama (vanilla JS, tanpa dependensi CDN)
   ========================================================================== */
(() => {
  "use strict";

  /* ---------- Utilitas ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const pad = (n) => String(n).padStart(2, "0");
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* ---------- 0. Fallback gambar (jika file belum ada) ---------- */
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    img.src = `https://placehold.co/800x500/e5e7eb/111827?text=${encodeURIComponent(img.alt || "Image")}`;
  }, true);

  /* ---------- Tahun di footer ---------- */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- HUD samping (uptime, waktu WIB, latency semu) ---------- */
  const hud = { uptime: $("#hudUptime"), time: $("#hudTime"), latency: $("#hudLatency") };
  const bootTime = performance.now();
  const wibFormat = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
  function tickHud() {
    const s = Math.floor((performance.now() - bootTime) / 1000);
    if (hud.uptime) hud.uptime.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    if (hud.time) hud.time.textContent = `${wibFormat.format(new Date()).replace(/\./g, ":")} WIB`;
    if (hud.latency) hud.latency.textContent = `${18 + Math.floor(Math.random() * 12)}ms`;
  }
  tickHud();
  setInterval(tickHud, 1000);

  /* ==========================================================================
     1. LOADER — SYSTEM BOOT, progress, lalu tirai terbuka di 100%
     ========================================================================== */
  const loader = $("#loader");
  const loaderFill = $("#loaderFill");
  const loaderPct = $("#loaderPct");
  const bootLog = $("#bootLog");
  const bootLines = [
    "> INIT KERNEL ........ OK",
    "> MOUNT FONT MODULE .. OK",
    "> INDEX PROJECT DATA . OK",
    "> SYNC GALLERY ASSETS . OK",
    "> ENGINE READY"
  ];
  if (bootLog) {
    bootLines.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      bootLog.appendChild(li);
    });
  }
  const bootItems = bootLog ? $$("li", bootLog) : [];
  const MIN_BOOT_MS = reduceMotion.matches ? 600 : 2300;
  const bootStart = performance.now();
  let progress = 0;
  let loadDone = false;
  let bootFinished = false;

  function markLoaded() { loadDone = true; }
  if (document.readyState === "complete") markLoaded();
  else window.addEventListener("load", markLoaded, { once: true });
  window.setTimeout(markLoaded, 6000); // pengaman jika event load tertunda

  function bootFrame(now) {
    const elapsed = now - bootStart;
    let target = Math.min(100, (elapsed / MIN_BOOT_MS) * 100);
    if (!loadDone) target = Math.min(target, 92);
    if (progress < target) progress = Math.min(target, progress + (0.6 + Math.random() * 1.2));
    progress = clamp(progress, 0, 100);

    if (loaderFill) loaderFill.style.width = `${progress.toFixed(1)}%`;
    if (loaderPct) loaderPct.textContent = `${String(Math.floor(progress)).padStart(3, "0")}%`;
    bootItems.forEach((li, i) => { if (progress >= (i + 1) * 18) li.classList.add("show"); });

    if (progress >= 100 && loadDone) {
      finishBoot();
      return;
    }
    requestAnimationFrame(bootFrame);
  }

  function finishBoot() {
    if (bootFinished) return;
    bootFinished = true;
    if (loader) {
      loader.classList.add("is-open");
      window.setTimeout(() => loader.classList.add("is-done"), 1100);
    }
    startReveal();
  }

  setupStagger();
  if (loader) requestAnimationFrame(bootFrame);
  else startReveal();

  /* ==========================================================================
     2. REVEAL — staggered fade-up & scale (Intersection Observer)
     ========================================================================== */
  function setupStagger() {
    $$("[data-stagger]").forEach((group) => {
      Array.from(group.children).forEach((child, i) => {
        child.classList.add("reveal");
        child.style.setProperty("--d", `${Math.min(i * 90, 540)}ms`);
      });
    });
  }

  function startReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window) || reduceMotion.matches) {
      items.forEach((el) => el.classList.add("in", "done"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("in");
        window.setTimeout(() => el.classList.add("done"), 1200);
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ==========================================================================
     3. SCROLL — progress bar, scroll-spy navigasi, parallax dekoratif
     ========================================================================== */
  const navEl = $("#nav");
  const navFill = $("#navProgressFill");
  const navSection = $("#navSection");
  const spyLinks = $$('#mobileNav a[href^="#"]');
  const sectionLabels = {
    home: "00 · HOME",
    identitas: "01 · IDENTITAS",
    showcase: "02 · SHOWCASE",
    arsenal: "03 · ARSENAL",
    prestasi: "04 · PRESTASI",
    tentang: "05 · TENTANG",
    kontak: "06 · KONTAK"
  };
  const spyTargets = Object.keys(sectionLabels).map((id) => document.getElementById(id)).filter(Boolean);
  const parallaxEls = $$("[data-speed]");
  let frameQueued = false;

  function renderFrame() {
    frameQueued = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;

    // Progress bar scroll (di bawah navigasi)
    if (navFill) navFill.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;

    // Scroll-spy: bagian aktif = yang terakhir melewati garis aktivasi
    const line = (navEl ? navEl.offsetHeight : 0) + vh * 0.3;
    let active = "home";
    spyTargets.forEach((sec) => { if (sec.getBoundingClientRect().top <= line) active = sec.id; });
    if (navSection) navSection.textContent = sectionLabels[active] || "";
    spyLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${active}`));

    // Parallax ringan untuk elemen dekoratif
    if (!reduceMotion.matches) {
      parallaxEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) return;
        const center = r.top + r.height / 2 - vh / 2;
        const speed = parseFloat(el.dataset.speed) || 0;
        el.style.setProperty("--py", `${(-center * speed).toFixed(1)}px`);
      });
    }
  }

  function requestRender() {
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(renderFrame);
  }
  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", requestRender);
  requestRender();

  /* ---------- Menu mobile ---------- */
  const menuBtn = $("#menuToggle");
  const mobileNav = $("#mobileNav");
  function setMenu(open) {
    if (!mobileNav || !menuBtn) return;
    mobileNav.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Tutup navigasi" : "Buka navigasi");
    menuBtn.textContent = open ? "✕" : "☰";
  }
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", () => setMenu(!mobileNav.classList.contains("open")));
    mobileNav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", (e) => { if (navEl && !navEl.contains(e.target)) setMenu(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  }

  /* ==========================================================================
     4. MICRO-INTERACTIONS
  ========================================================================== */

  /* 4a. Magnetic buttons — tombol tertarik lembut ke kursor (desktop) */
  function setupMagnetic() {
    if (!finePointer || reduceMotion.matches) return;
    $$(".magnetic").forEach((el) => {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const step = () => {
        cx += (tx - cx) * 0.18;
        cy += (ty - cy) * 0.18;
        el.style.translate = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
        if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
          raf = requestAnimationFrame(step);
        } else {
          raf = 0;
          if (!tx && !ty) el.style.translate = "";
        }
      };
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        tx = (e.clientX - (r.left + r.width / 2)) * 0.28;
        ty = (e.clientY - (r.top + r.height / 2)) * 0.36;
        if (!raf) raf = requestAnimationFrame(step);
      });
      el.addEventListener("pointerleave", () => {
        tx = 0; ty = 0;
        if (!raf) raf = requestAnimationFrame(step);
      });
    });
  }

  /* 4b. 3D tilt + glare — kursor (desktop) atau sentuhan jari (HP/iPad) */
  function setupTilt() {
    if (reduceMotion.matches) return;
    $$(".tilt").forEach((el) => {
      const base = el.dataset.base || "0deg";
      const max = parseFloat(el.dataset.max) || 8;
      let tx = 0, ty = 0, x = 0, y = 0, gx = 50, gy = 50, active = false, raf = 0;

      const paint = () => {
        x += (tx - x) * 0.14;
        y += (ty - y) * 0.14;
        el.style.transform = `perspective(900px) rotate(${base}) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`;
        el.style.setProperty("--gx", `${gx}%`);
        el.style.setProperty("--gy", `${gy}%`);
        el.style.setProperty("--ga", active ? "1" : "0");
        const settled = Math.abs(tx - x) < 0.001 && Math.abs(ty - y) < 0.001;
        if (!active && settled) {
          el.style.transform = base === "0deg" ? "" : `rotate(${base})`;
          raf = 0;
          return;
        }
        raf = requestAnimationFrame(paint);
      };
      const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
      const onMove = (e) => {
        const r = el.getBoundingClientRect();
        const px = clamp((e.clientX - r.left) / r.width, 0, 1);
        const py = clamp((e.clientY - r.top) / r.height, 0, 1);
        tx = px - 0.5; ty = py - 0.5;
        gx = px * 100; gy = py * 100;
        active = true;
        queue();
      };
      const onLeave = () => { active = false; tx = 0; ty = 0; queue(); };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("pointercancel", onLeave);
      el.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") onLeave(); });
    });
  }

  /* 4c. Cursor kustom + spotlight cahaya (desktop) */
  function setupCursor() {
    if (!finePointer || reduceMotion.matches) return;
    const ring = $("#cursorRing");
    const dot = $("#cursorDot");
    const spot = $("#spotlight");
    if (!ring || !dot) return;

    root.classList.add("has-cursor");
    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let rx = mx, ry = my, shown = false;

    window.addEventListener("pointermove", (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (!shown) {
        shown = true;
        ring.style.opacity = "1";
        dot.style.opacity = "1";
      }
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      if (spot) {
        spot.style.setProperty("--sx", `${mx}px`);
        spot.style.setProperty("--sy", `${my}px`);
        spot.style.opacity = "1";
      }
      ring.classList.toggle("is-hover", Boolean(e.target.closest("a, button, .tilt, .cert-card")));
    }, { passive: true });

    root.addEventListener("mouseleave", () => {
      shown = false;
      ring.style.opacity = "0";
      dot.style.opacity = "0";
      if (spot) spot.style.opacity = "0";
    });

    (function follow() {
      rx += (mx - rx) * 0.2;
      ry += (my - ry) * 0.2;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(follow);
    })();
  }

  /* ==========================================================================
     5. GALERI SERTIFIKAT — carousel (swipe/drag/panah/dot) + lightbox zoom
     ========================================================================== */
  function setupCarousel() {
    const viewport = $("#certViewport");
    if (!viewport) return;
    const slides = $$(".cert-slide", viewport);
    const cards = $$(".cert-card", viewport);
    const prev = $("#certPrev");
    const next = $("#certNext");
    const current = $("#certCurrent");
    const dotsWrap = $("#certDots");
    const certs = cards.map((card) => ({
      src: card.querySelector("img").getAttribute("src"),
      title: card.dataset.title,
      date: card.dataset.date
    }));

    let index = 0;
    let dragging = false, moved = false, dragStartX = 0, dragStartLeft = 0;

    const dots = slides.map((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cert-dot";
      b.setAttribute("aria-label", `Tampilkan sertifikat ${i + 1}`);
      b.addEventListener("click", () => goTo(i));
      dotsWrap.appendChild(b);
      return b;
    });

    function setIndex(i) {
      index = clamp(i, 0, slides.length - 1);
      if (current) current.textContent = pad(index + 1);
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === slides.length - 1;
      dots.forEach((d, k) => {
        if (k === index) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    }

    function goTo(i) {
      const target = clamp(i, 0, slides.length - 1);
      viewport.scrollTo({
        left: target * viewport.clientWidth,
        behavior: reduceMotion.matches ? "auto" : "smooth"
      });
      setIndex(target);
    }

    prev && prev.addEventListener("click", () => goTo(index - 1));
    next && next.addEventListener("click", () => goTo(index + 1));

    viewport.addEventListener("scroll", () => {
      if (dragging) return;
      setIndex(Math.round(viewport.scrollLeft / viewport.clientWidth));
    }, { passive: true });

    viewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
    });

    // Drag dengan mouse (desktop). Sentuhan memakai swipe native.
    viewport.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      dragging = true;
      moved = false;
      dragStartX = e.clientX;
      dragStartLeft = viewport.scrollLeft;
      viewport.classList.add("is-dragging");
    });
    viewport.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 5) moved = true;
      viewport.scrollLeft = dragStartLeft - dx;
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove("is-dragging");
      goTo(Math.round(viewport.scrollLeft / viewport.clientWidth));
    };
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointerleave", endDrag);

    /* Lightbox */
    const lightbox = $("#lightbox");
    const lbImg = $("#lbImg");
    const lbStage = $("#lbStage");
    const lbTitle = $("#lbTitle");
    const lbDate = $("#lbDate");
    const lbCount = $("#lbCount");
    let lbIndex = 0;

    function renderLb() {
      const c = certs[lbIndex];
      lbImg.src = c.src;
      lbImg.alt = c.title;
      lbTitle.textContent = c.title;
      lbDate.textContent = `${c.date} · Dicoding Academy`;
      lbCount.textContent = `CERTIFICATE ${pad(lbIndex + 1)} / ${pad(certs.length)}`;
      lbStage.classList.remove("zoomed");
      lbImg.style.transformOrigin = "50% 50%";
    }
    function openLightbox(i) {
      lbIndex = i;
      renderLb();
      openDialog(lightbox);
    }
    function stepLb(d) {
      lbIndex = (lbIndex + d + certs.length) % certs.length;
      renderLb();
    }
    function setOrigin(e) {
      const r = lbStage.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100;
      const y = ((e.clientY - r.top) / r.height) * 100;
      lbImg.style.transformOrigin = `${clamp(x, 0, 100)}% ${clamp(y, 0, 100)}%`;
    }

    cards.forEach((card, i) => card.addEventListener("click", () => {
      if (moved) { moved = false; return; } // klik setelah drag diabaikan
      openLightbox(i);
    }));
    $("#lbPrev") && $("#lbPrev").addEventListener("click", () => stepLb(-1));
    $("#lbNext") && $("#lbNext").addEventListener("click", () => stepLb(1));
    lbStage.addEventListener("click", (e) => {
      const zoomed = lbStage.classList.toggle("zoomed");
      if (zoomed) setOrigin(e);
    });
    lbStage.addEventListener("pointermove", (e) => {
      if (lbStage.classList.contains("zoomed")) setOrigin(e);
    });
    lightbox.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") stepLb(-1);
      if (e.key === "ArrowRight") stepLb(1);
    });

    setIndex(0);
  }

  /* ==========================================================================
     6. DIALOG — detail proyek & lightbox (scroll lock saat terbuka)
     ========================================================================== */
  function openDialog(d) {
    if (d.open) return;
    d.showModal();
    root.classList.add("modal-open");
  }

  function setupDialogs() {
    const dialogs = $$("dialog.dlg");
    $$("[data-dlg-close]").forEach((btn) => {
      btn.addEventListener("click", () => btn.closest("dialog").close());
    });
    dialogs.forEach((d) => {
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      d.addEventListener("close", () => {
        if (!dialogs.some((x) => x.open)) root.classList.remove("modal-open");
      });
    });

    const projectData = {
      comic: {
        title: "Portofolio Komik Style",
        image: "portovkomik.jpg",
        description: "Konsep unik dengan gaya visual komik. Portofolio ini menonjolkan karakter visual yang ekspresif dan berbeda.",
        tags: ["HTML", "CSS", "JavaScript"]
      },
      games: {
        title: "Game Collection",
        image: "game.jpg",
        description: "Katalog game interaktif dengan fitur filter agar pengunjung dapat menjelajahi koleksi game dengan lebih mudah.",
        tags: ["HTML", "CSS", "JavaScript"]
      },
      payment: {
        title: "All Payment",
        image: "payment.jpg",
        description: "Pembayaran modern dan responsif. Memudahkan pembayaran lewat aplikasi uang digital dengan pilihan payment yang lengkap.",
        tags: ["Frontend", "UI/UX"]
      },
      birthday: {
        title: "Birthday Event",
        image: "hbd.jpg",
        description: "Halaman ucapan berbentuk website dan bisa di-custom sendiri untuk kata-kata / kalimat. Praktis, mudah disampaikan, dan effort.",
        tags: ["Animation", "Frontend & Backend"]
      },
      coffee: {
        title: "Website Coffee Shop",
        image: "coffe.jpg",
        description: "Pemesanan online yang diteruskan ke nomor WhatsApp. Praktis, cepat, dan memudahkan pelanggan mengetahui menu.",
        tags: ["HTML", "CSS", "JavaScript", "Frontend"]
      }
    };

    const projectDialog = $("#projectDialog");
    const projectBody = $("#projectBody");
    $$(".detail-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = projectData[btn.dataset.project];
        if (!p || !projectDialog || !projectBody) return;
        projectBody.innerHTML = `
          <div class="dlg-media"><img src="${p.image}" alt="${p.title}"></div>
          <div class="dlg-text">
            <span class="eyebrow">PROJECT PREVIEW / ICHANNDEV</span>
            <h3 id="projectTitle">${p.title}</h3>
            <p>${p.description}</p>
            <div class="tags">${p.tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
          </div>`;
        openDialog(projectDialog);
      });
    });
  }

  /* ==========================================================================
     7. TOMBOL PLAY MUSIC — lagu.mp3 + animasi indikator audio
     ========================================================================== */
  function setupAudio() {
    const audio = $("#bgAudio");
    const musicBtn = $("#musicToggle");
    const musicIcon = $("#musicIcon");
    const musicLabel = $("#musicLabel");
    const eqBars = $$("#eq i");
    if (!audio || !musicBtn) return;

    // Analyser asli hanya dipakai saat dibuka lewat http(s) (file:// bisa membisukan audio).
    const useRealAnalyser = window.location.protocol === "http:" || window.location.protocol === "https:";
    let audioCtx = null, analyser = null, freqData = null, vizRaf = 0;

    function ensureAnalyser() {
      if (!useRealAnalyser || audioCtx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        audioCtx = new AC();
        const source = audioCtx.createMediaElementSource(audio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
      } catch (err) {
        audioCtx = null;
        analyser = null;
      }
    }

    function drawBars(now) {
      if (audio.paused) {
        eqBars.forEach((b) => { b.style.transform = "scaleY(.2)"; });
        vizRaf = 0;
        return;
      }
      if (analyser && freqData) analyser.getByteFrequencyData(freqData);
      eqBars.forEach((bar, i) => {
        let level;
        if (analyser && freqData) {
          level = freqData[i + 2] / 255;
        } else {
          // Animasi simulasi (gelombang sinus + jitter) saat analyser tidak tersedia
          level = ((Math.sin(now / 140 + i * 1.6) + 1) / 2) * 0.7 + Math.random() * 0.3;
        }
        bar.style.transform = `scaleY(${(0.2 + 0.8 * clamp(level, 0, 1)).toFixed(3)})`;
      });
      vizRaf = requestAnimationFrame(drawBars);
    }

    function setMusicUI(playing) {
      musicBtn.classList.toggle("is-playing", playing);
      musicBtn.setAttribute("aria-pressed", String(playing));
      if (musicIcon) musicIcon.textContent = playing ? "❚❚" : "▶";
      if (musicLabel) musicLabel.textContent = playing ? "Pause Music" : "Play Music";
    }

    musicBtn.addEventListener("click", async () => {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      try {
        ensureAnalyser();
        if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
        await audio.play();
      } catch (err) {
        if (musicLabel) musicLabel.textContent = "Audio tidak tersedia";
        window.setTimeout(() => setMusicUI(false), 2200);
      }
    });

    audio.addEventListener("play", () => {
      setMusicUI(true);
      if (!vizRaf && !reduceMotion.matches) vizRaf = requestAnimationFrame(drawBars);
    });
    audio.addEventListener("pause", () => setMusicUI(false));
    audio.addEventListener("error", () => {
      if (musicLabel) musicLabel.textContent = "Audio tidak tersedia";
    });
  }

  /* ==========================================================================
     8. MOCKUP PERANGKAT 3D — tilt, glare, ganti foto
     ========================================================================== */
  function setupDevice() {
    const stage = $("#deviceStage");
    const device = $("#device");
    const shadow = $("#deviceShadow");
    const resetBtn = $("#deviceReset");
    const uploadBtn = $("#deviceUploadBtn");
    const uploadInput = $("#deviceUploadInput");
    const screenImg = $("#deviceScreenImg");
    if (!stage || !device) return;

    let objectUrl = null;
    const REST = { rx: -5, ry: -13 };

    function apply(rx, ry, gx, gy) {
      device.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      device.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      device.style.setProperty("--gx", `${gx}%`);
      device.style.setProperty("--gy", `${gy}%`);
      if (shadow) {
        shadow.style.transform = `translateX(${(ry * 1.5).toFixed(2)}px) rotate(${(-8 + ry * 0.15).toFixed(2)}deg) scale(${(1 + Math.abs(ry) * 0.006).toFixed(3)})`;
      }
    }
    function rest() { apply(REST.rx, REST.ry, 30, 20); }
    function track(e) {
      const r = stage.getBoundingClientRect();
      const px = clamp((e.clientX - r.left) / r.width, 0, 1);
      const py = clamp((e.clientY - r.top) / r.height, 0, 1);
      apply((0.5 - py) * 13, (px - 0.5) * 25, Math.round(px * 100), Math.round(py * 100));
    }

    stage.addEventListener("pointermove", track);
    stage.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") track(e); });
    stage.addEventListener("pointerleave", rest);
    stage.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") rest(); });
    stage.addEventListener("pointercancel", rest);

    if (resetBtn) resetBtn.addEventListener("click", rest);
    if (uploadBtn && uploadInput) uploadBtn.addEventListener("click", () => uploadInput.click());
    if (uploadInput && screenImg) {
      uploadInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) { window.alert("Pilih file gambar yang valid."); return; }
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(file);
        screenImg.src = objectUrl;
        screenImg.alt = "Foto pilihan pengguna ditampilkan pada mockup perangkat";
      });
    }
    rest();
  }

  /* ==========================================================================
     9. DOCK PESAN CEPAT — kirim ke WhatsApp, lampiran, suara, bagikan
     ========================================================================== */
  function setupDock() {
    const input = $("#dockText");
    const send = $("#dockSend");
    const fileInput = $("#dockFile");
    const hint = $("#dockHint");
    if (!input || !send) return;

    const defaultHint = hint ? hint.textContent : "";
    let hintTimer = 0;
    const flash = (msg) => {
      if (!hint) return;
      hint.textContent = msg;
      window.clearTimeout(hintTimer);
      hintTimer = window.setTimeout(() => { hint.textContent = defaultHint; }, 2400);
    };
    const grow = () => {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    };

    function submit() {
      const msg = input.value.trim();
      if (!msg) return;
      const url = `https://wa.me/6282310339247?text=${encodeURIComponent(`Halo Ichanndev, ${msg}`)}`;
      window.open(url, "_blank", "noopener");
      input.value = "";
      grow();
      flash("Pesan dibuka di WhatsApp ✓");
    }

    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
    });
    send.addEventListener("click", submit);

    const plus = $("#dockPlus");
    const upload = $("#dockUpload");
    const mic = $("#dockMic");
    const share = $("#dockShare");

    if (plus) plus.addEventListener("click", () => input.focus());
    if (upload && fileInput) {
      upload.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (!f) return;
        input.value += `${input.value ? "\n" : ""}[File dipilih: ${f.name}]`;
        grow();
        input.focus();
      });
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (mic) {
      mic.addEventListener("click", () => {
        if (!SR) { flash("Input suara belum didukung browser ini."); return; }
        const rec = new SR();
        rec.lang = "id-ID";
        rec.onresult = (ev) => {
          input.value += `${input.value ? " " : ""}${ev.results[0][0].transcript}`;
          grow();
        };
        rec.onerror = () => flash("Input suara gagal, coba lagi.");
        rec.start();
      });
    }

    if (share) {
      share.addEventListener("click", async () => {
        const data = { title: document.title, text: "Lihat portofolio IChan.dev", url: window.location.href };
        try {
          if (navigator.share) {
            await navigator.share(data);
          } else {
            await navigator.clipboard.writeText(window.location.href);
            flash("Link portofolio disalin ✓");
          }
        } catch (err) {
          if (err.name !== "AbortError") flash("Gagal membagikan link.");
        }
      });
    }
  }

  /* ==========================================================================
     10. TRANSISI PERGANTIAN BAGIAN — cyber shutter saat klik menu
     ========================================================================== */
  function setupShutter() {
    const sh = $("#shutter");
    if (!sh) return;
    const numEl = $("#shutterNum", sh);
    const labelEl = $("#shutterLabel", sh);
    let busy = false;

    function jumpTo(target, hash) {
      const navH = navEl ? navEl.offsetHeight : 0;
      const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - navH - 10);
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, y);
      root.style.scrollBehavior = "";
      if (window.location.hash !== hash) history.pushState(null, "", hash);
    }

    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const id = a.getAttribute("href").slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      setMenu(false);
      if (busy) return;
      const hash = `#${id}`;
      if (reduceMotion.matches) { jumpTo(target, hash); return; }

      busy = true;
      const label = sectionLabels[id];
      if (numEl) numEl.textContent = label ? label.slice(0, 2) : "··";
      if (labelEl) labelEl.textContent = label ? label.slice(5) : id.toUpperCase();
      sh.classList.remove("out");
      sh.classList.add("on");
      requestAnimationFrame(() => requestAnimationFrame(() => sh.classList.add("in")));

      window.setTimeout(() => {
        jumpTo(target, hash);
        sh.classList.remove("in");
        sh.classList.add("out");
        window.setTimeout(() => {
          sh.classList.remove("on", "out");
          busy = false;
        }, 800);
      }, 720);
    });
  }

  /* ==========================================================================
     Inisialisasi
     ========================================================================== */
  setupMagnetic();
  setupTilt();
  setupCursor();
  setupCarousel();
  setupDialogs();
  setupAudio();
  setupDevice();
  setupDock();
  setupShutter();
})();
