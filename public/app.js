 "use strict";

const video = document.getElementById("video");
const list = document.getElementById("channel-list");
const search = document.getElementById("search");
const title = document.getElementById("channel-title");
const status = document.getElementById("status");
const placeholder = document.getElementById("placeholder");
const count = document.getElementById("channel-count");
const reloadButton = document.getElementById("reload");

let channels = [];
let hls = null;

function setStatus(message, type = "") {
  status.textContent = message;
  status.className = `status ${type}`.trim();
}

function stopCurrent() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
  video.pause();
  video.removeAttribute("src");
  video.load();
}

function playChannel(channel) {
  stopCurrent();
  title.textContent = channel.name;
  placeholder.classList.add("hidden");
  setStatus("CONECTANDO", "loading");

  const source = channel.url;

  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = source;
    video.play().catch(() => setStatus("PULSA PLAY", "warning"));
    return;
  }

  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({
      enableWorker: true,
      lowLatencyMode: true,
      backBufferLength: 30
    });

    hls.loadSource(source);
    hls.attachMedia(video);

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      video.play().catch(() => setStatus("PULSA PLAY", "warning"));
    });

    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data.fatal) {
        setStatus("ERROR DE SEÑAL", "error");
      }
    });
    return;
  }

  setStatus("NAVEGADOR NO COMPATIBLE", "error");
}

video.addEventListener("playing", () => setStatus("EN VIVO", "success"));
video.addEventListener("waiting", () => setStatus("CARGANDO", "loading"));
video.addEventListener("error", () => {
  if (video.error) setStatus("NO DISPONIBLE", "error");
});

function renderChannels(filter = "") {
  const term = filter.trim().toLowerCase();
  const visible = channels.filter(channel =>
    channel.name.toLowerCase().includes(term) ||
    channel.code.toLowerCase().includes(term)
  );

  count.textContent = String(channels.length);
  list.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = channels.length
      ? "No hay coincidencias."
      : "No hay canales configurados todavía.";
    list.appendChild(empty);
    return;
  }

  visible.forEach(channel => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "channel";
    button.innerHTML = '<span class="channel-icon">▶</span><span class="channel-name"></span>';
    button.querySelector(".channel-name").textContent = channel.name;
    button.addEventListener("click", () => playChannel(channel));
    list.appendChild(button);
  });
}

async function loadChannels() {
  reloadButton.disabled = true;
  setStatus("ACTUALIZANDO", "loading");

  try {
    const response = await fetch("/api/channels", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo cargar la lista.");

    const data = await response.json();
    channels = Array.isArray(data.channels) ? data.channels : [];
    renderChannels(search.value);
    setStatus("LISTO");
  } catch (error) {
    list.innerHTML = "";
    const message = document.createElement("div");
    message.className = "empty";
    message.textContent = error.message;
    list.appendChild(message);
    setStatus("ERROR", "error");
  } finally {
    reloadButton.disabled = false;
  }
}

search.addEventListener("input", () => renderChannels(search.value));
reloadButton.addEventListener("click", loadChannels);
loadChannels();