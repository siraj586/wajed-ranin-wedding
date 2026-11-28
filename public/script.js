// ===== إعدادات العرس (غيّرها هون) =====
const WEDDING = {
  // بتوقيت السويد: +02:00 بالصيف (آخر آذار لآخر تشرين الأول)، +01:00 بالشتي
  date: "2027-07-10T19:00:00+02:00",
  // الموسيقى: إذا في ملف music.mp3 جنب index.html بينشغل هوّي (الأضمن).
  // إذا ما في، منشغّل الأغنية من يوتيوب كاحتياط.
  musicFiles: ["music/song.m4a", "music.mp3", "music.m4a"], // الأغنية بمجلد music
  youtubeId: "ykuVC2_p4Bg",
  // روابط تأكيد الحضور صارت بـ config.js
};

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");

// ===== العدّاد =====
const target = new Date(WEDDING.date).getTime();

function tick() {
  const diff = target - Date.now();
  if (diff <= 0) {
    $("timer").hidden = true;
    $("timer-done").hidden = false;
    clearInterval(timer);
    return;
  }
  const s = Math.floor(diff / 1000);
  $("t-days").textContent = pad(Math.floor(s / 86400));
  $("t-hours").textContent = pad(Math.floor((s % 86400) / 3600));
  $("t-min").textContent = pad(Math.floor((s % 3600) / 60));
  $("t-sec").textContent = pad(s % 60);
}
const timer = setInterval(tick, 1000);
tick();

// ===== الظهور مع السكرول =====
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }),
  { threshold: 0.25 }
);
document.querySelectorAll("[data-animate]").forEach((el) => io.observe(el));

// ===== الموسيقى =====
// مصدرين: ملف mp3 محلي (الأضمن، بيشتغل عالآيفون)، أو يوتيوب كاحتياط.
const btn = $("music-btn");
const audio = $("music");
let source = "pending"; // "mp3" | "youtube" | "pending"
let ytPlayer = null;
let wantPlay = false;

function setPlaying(on) {
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "Pause music" : "Play music");
}

// منشوف إذا في ملف أغنية (mp3 أو m4a)، وإلا منرجع ليوتيوب
(async () => {
  for (const file of WEDDING.musicFiles) {
    const ok = await fetch(file, { method: "HEAD" }).then((r) => r.ok).catch(() => false);
    if (ok) return useMp3(file);
  }
  useYouTube();
})();

function useMp3(file) {
  source = "mp3";
  audio.src = file;
  audio.addEventListener("play", () => setPlaying(true));
  audio.addEventListener("pause", () => setPlaying(false));
  if (wantPlay) play();
}

function useYouTube() {
  source = "youtube";
  window.onYouTubeIframeAPIReady = () => {
    ytPlayer = new YT.Player("yt-player", {
      width: 200,
      height: 200,
      videoId: WEDDING.youtubeId,
      playerVars: { loop: 1, playlist: WEDDING.youtubeId, controls: 0, playsinline: 1 },
      events: {
        onReady: () => { if (wantPlay) play(); },
        onStateChange: (e) => setPlaying(e.data === YT.PlayerState.PLAYING),
        onError: (e) => console.warn("YouTube music error", e.data),
      },
    });
  };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(s);
}

function isPlaying() {
  if (source === "mp3") return !audio.paused;
  if (source === "youtube" && ytPlayer?.getPlayerState) return ytPlayer.getPlayerState() === 1;
  return false;
}

function play() {
  if (source === "mp3") audio.play().catch(() => setPlaying(false));
  else if (ytPlayer?.playVideo) ytPlayer.playVideo();
  else wantPlay = true; // لسا عم يحمّل، بيشتغل أول ما يجهز
}

function pause() {
  wantPlay = false;
  if (source === "mp3") audio.pause();
  else ytPlayer?.pauseVideo?.();
}

btn.addEventListener("click", () => (isPlaying() ? pause() : play()));

// ===== فتح الدعوة: بيشغّل الموسيقى والأنيميشن =====
$("open-btn").addEventListener("click", () => {
  document.body.classList.add("opened");
  window.scrollTo(0, 0);
  play();
  setTimeout(() => $("intro").remove(), 1100);
});

// ===== تأكيد الحضور =====
const form = $("rsvp-form");
const err = $("form-error");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const name = (data.get("name") || "").trim();

  if (!name) return showError("Please write your name.");
  if (!data.get("attending")) return showError("Please choose Accept or Decline.");
  err.hidden = true;

  const submit = form.querySelector(".submit");
  submit.disabled = true;
  submit.textContent = "Sending…";

  try {
    const cfg = window.WEDDING_CONFIG;
    if (cfg.sheetUrl) {
      // Google Sheet (الأساسي)
      await window.sendToSheet({
        type: "rsvp",
        name,
        attending: data.get("attending"),
        website: data.get("website") || "",
      });
    } else {
      // Formspree (احتياط لحد ما يجهز الـ Sheet)
      data.delete("website");
      const res = await fetch(cfg.formspreeUrl, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error();
    }
    form.querySelectorAll(".field, .choice, .submit").forEach((el) => (el.hidden = true));
    $("thanks").hidden = false;
  } catch {
    submit.disabled = false;
    submit.textContent = "Send reply";
    showError("Your reply didn't go through. Please try again in a moment.");
  }
});

form.addEventListener("input", () => (err.hidden = true));

function showError(msg) {
  err.textContent = msg;
  err.hidden = false;
}
