"use strict";
var http = require("http"),
    https = require("https"),
    urlmod = require("url"),
    dnsx = null;
try { dnsx = require("./dnsx") } catch(e) { dnsx = null }

var MAX_BODY = 4e6,
    REQUEST_TIMEOUT = 5000,
    FORCE_KEEP_MS = 6e5,
    // Lista de canales de La18HD
    CHANNELS = [
        {name:"ESPN", code:"espn"},
        {name:"ESPN 2", code:"espn2"},
        {name:"ESPN 3", code:"espn3"},
        {name:"ESPN 4", code:"espn4"},
        {name:"Fox Sports", code:"foxsports"},
        {name:"Fox Sports 2", code:"foxsports2"},
        {name:"TUDN", code:"tudn"},
        {name:"Azteca Deportes", code:"aztecadeportes"},
        {name:"TyC Sports", code:"tycsports"},
        {name:"DSports", code:"directvsports"}
    ],
    cache = {},
    deadUntil = {},
    hostDeadUntil = 0,
    lastError = "";

function now() { return Date.now() }

function decodeHtml(e) {
    return e ? String(e).replace(/\\x2F/g,"/").replace(/\\\//g,"/").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">") : "";
}

function requestOnce(e, t, r, s) {
    var o = urlmod.parse(e), n = "https:" === o.protocol, p = o.hostname || "", a = n ? https : http, i = o.port || (n ? 443 : 80), l = !1,
        c = function(e, t, r) { l || (l = !0, s(e, t, r)) },
        u = function(n) {
            var l = { hostname: n || p, port: i, path: o.path || "/", method: "GET", headers: {}, rejectUnauthorized: !1 };
            n && (l.servername = p);
            var u, v = {};
            for (u in t || {}) Object.prototype.hasOwnProperty.call(t, u) && (v[u] = t[u]);
            v.Host = o.host || p, l.headers = v;
            var g = a.request(l, function(o) {
                if (o.statusCode >= 300 && o.statusCode < 400 && o.headers.location) {
                    var n = urlmod.resolve(e, o.headers.location);
                    return o.resume(), httpGet(n, t, r, s);
                }
                var p = [], a = 0;
                o.on("data", function(e) { (a += e.length) <= MAX_BODY ? p.push(e) : o.destroy() }), 
                o.on("end", function() { c(null, Buffer.concat(p).toString("utf8"), o.statusCode) }), 
                o.on("error", function(e) { c(e) });
            });
            g.setTimeout(r || REQUEST_TIMEOUT, function() { try { g.abort() } catch(e) {} c(new Error("tiempo agotado en " + p)) }), 
            g.on("error", function(e) { c(e) }), 
            g.end();
        };
    if (n && dnsx && p && !dnsx.isIpv4(p)) return dnsx.resolve(p, function(e, t) {
        var r = t && t.ips && t.ips[0] || "";
        if (!e && r) return u(r);
        u("");
    });
    u("");
}

function httpGet(e, t, r, s) { requestOnce(e, t, r, s) }

// Función MODIFICADA para extraer la URL del m3u8 del HTML de La18HD
function findLa18Url(html) {
    // Expresión regular mejorada: busca cualquier URL que termine en .m3u8 (con o sin token)
    var match = /(https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*)/i.exec(html);
    return match ? match[1] : "";
}

function cacheGet(e) {
    var t = cache[e];
    return t && now() < t.expiresAt ? t : null;
}

function store(e, t, r) {
    // Como el token de La18HD puede expirar rápido, le damos un tiempo de caché corto (ej. 5 minutos)
    return cache[e] = { url: t, headers: { "User-Agent": "Mozilla/5.0", Referer: r || "" }, expiresAt: now() + 3e5, at: now() }, cache[e];
}

function resolve(e, t, r) {
    var s = String(e || "").replace(/^tvplus:/i, "").toLowerCase(), o = !(!r || !r.force), n = cacheGet(s);
    
    // Si está en caché y no se fuerza, devolvemos la URL
    if (n && (!o || now() - (n.at || 0) < FORCE_KEEP_MS)) return t(null, { url: n.url, headers: n.headers, isHls: !0 });
    if (!o && hostDeadUntil && now() < hostDeadUntil) return t(new Error("Fuente temporalmente fuera de línea"));

    // Construimos la URL de La18HD para este canal
    var la18Url = "https://la18hd.su/vivo/canales.php?stream=" + s;
    
    // Hacemos la petición a La18HD
    httpGet(la18Url, {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}, 7000, function(err, html, status) {
        if (err || status !== 200) {
            lastError = "Error conectando a La18HD: " + (err ? err.message : status);
            deadUntil[s] = now() + 6e4;
            return t(new Error(lastError));
        }

        // Extraemos la URL del m3u8
        var m3u8Url = findLa18Url(html);
        
        if (m3u8Url) {
            // La18HD protege el video, el Referer correcto es su propio sitio
            var referer = "https://la18hd.su/";
            var stored = store(s, m3u8Url, referer);
            return t(null, { url: stored.url, headers: stored.headers, isHls: !0 });
        } else {
            lastError = "No se encontró el enlace .m3u8 en La18HD";
            deadUntil[s] = now() + 6e4;
            return t(new Error(lastError));
        }
    });
}

function diag() {
    var e, t, r = [];
    for (e in cache) Object.prototype.hasOwnProperty.call(cache, e) && (t = cache[e], r.push({ code: e, url: String(t.url || "").slice(0, 60), leftMs: Math.max(0, t.expiresAt - now()) }));
    return { cached: r, lastError: lastError };
}

module.exports = { resolve: resolve, channels: CHANNELS, diag: diag };
