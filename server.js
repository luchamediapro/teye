
"use strict";

const express = require("express");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable("x-powered-by");

app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: "1h"
}));

function loadChannels() {
  const raw = process.env.CHANNELS_JSON || "[]";
  const channels = JSON.parse(raw);

  if (!Array.isArray(channels)) {
    throw new Error("CHANNELS_JSON debe ser un arreglo");
  }

  return channels.map(channel => {
    const code = String(channel.code || "").trim().toLowerCase();
    const name = String(channel.name || "").trim();
    const url = new URL(channel.url);

    if (!/^[a-z0-9_-]{1,40}$/.test(code)) {
      throw new Error("Código de canal inválido");
    }

    if (!name || url.protocol !== "https:") {
      throw new Error("Configuración de canal inválida");
    }

    return {
      code,
      name,
      url: url.toString()
    };
  });
}

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "luchamedia-direct-hls"
  });
});

app.get("/api/channels", (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    res.json({
      channels: loadChannels()
    });
  } catch (error) {
    console.error("Error de canales:", error.message);
    res.status(500).json({
      error: "Configuración de canales inválida"
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(
    path.join(__dirname, "public", "index.html")
  );
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log("================================");
  console.log("LUCHAMEDIA INICIADO");
  console.log("Puerto:", PORT);
  console.log("Estado: FUNCIONANDO");
  console.log("================================");
});

server.on("error", error => {
  console.error("Error del servidor:", error);
  process.exit(1);
});
