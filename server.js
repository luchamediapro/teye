export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const targetUrl = url.searchParams.get('url');
    const referer = url.searchParams.get('ref') || 'https://www.tvplusgratis.org/';

    if (!targetUrl) {
      return new Response('Falta el parámetro url', { status: 400 });
    }

    const originHeaders = new Headers();
    originHeaders.set('Referer', referer);
    originHeaders.set('Origin', 'https://www.tvplusgratis.org');
    originHeaders.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    originHeaders.set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8');
    originHeaders.set('Accept-Language', 'es-ES,es;q=0.9,en;q=0.8');

    try {
      const response = await fetch(targetUrl, {
        headers: originHeaders,
        cf: { cacheTtl: 0, cacheEverything: false }
      });

      if (!response.ok) {
        return new Response(`Error del origen: ${response.status} ${response.statusText}`, { status: response.status });
      }

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('video') || targetUrl.includes('.ts')) {
        const newHeaders = new Headers(response.headers);
        newHeaders.set('Access-Control-Allow-Origin', '*');
        return new Response(response.body, { headers: newHeaders });
      }

      let body = await response.text();
      if (!body.includes('#EXTM3U')) {
          return new Response(`Error: El origen no devolvió un M3U8 válido.`, { status: 500 });
      }

      const baseUrl = new URL(targetUrl).href.substring(0, new URL(targetUrl).href.lastIndexOf('/') + 1);
      
      body = body.replace(/^(?!#)(.+)$/gm, (match) => {
        const trimmed = match.trim();
        if (!trimmed) return match;
        
        let absoluteUrl = trimmed;
        if (!trimmed.startsWith('http')) {
          absoluteUrl = new URL(trimmed, baseUrl).href;
        }
        
        return `${url.origin}${url.pathname}?url=${encodeURIComponent(absoluteUrl)}&ref=${encodeURIComponent(referer)}`;
      });

      return new Response(body, {
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } catch (error) {
      return new Response(`Error en el Worker: ${error.message}`, { status: 500 });
    }
  }
};
