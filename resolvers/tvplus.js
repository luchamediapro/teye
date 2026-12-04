 "use strict";
/*
 * Adaptador para fuentes HLS propias o autorizadas.
 * No extrae señales de páginas de terceros.
 * Render > Environment > CHANNELS_JSON:
 * [{"code":"demo","name":"Canal demo","url":"https://tu-dominio-autorizado.example/live/index.m3u8"}]
 */
let cache=new Map();
function readChannels(){
 let data;
 try{data=JSON.parse(process.env.CHANNELS_JSON||"[]");}catch{throw new Error("CHANNELS_JSON no contiene JSON válido");}
 if(!Array.isArray(data))throw new Error("CHANNELS_JSON debe ser un arreglo");
 return data.map(x=>{
  const code=String(x.code||"").trim().toLowerCase(),name=String(x.name||"").trim();
  let u;try{u=new URL(String(x.url||""));}catch{throw new Error(`URL inválida: ${code||"canal"}`);}
  if(!/^[a-z0-9_-]{1,40}$/.test(code)||!name||u.protocol!=="https:")throw new Error(`Configuración inválida: ${code}`);
  return {code,name,url:u.toString()};
 });
}
function channels(){return readChannels().map(({code,name})=>({code,name}));}
async function resolve(code){
 const key=String(code||"").toLowerCase(),c=readChannels().find(x=>x.code===key);
 if(!c)throw new Error(`Canal no configurado: ${key}`);
 const old=cache.get(key);
 if(old&&old.url===c.url)return {url:old.url,headers:{},isHls:true,cached:true};
 cache.set(key,{url:c.url,at:Date.now()});
 return {url:c.url,headers:{},isHls:true,cached:false};
}
function diag(){return {cached:[...cache.entries()].map(([code,v])=>({code,at:v.at}))};}
module.exports={resolve,channels,diag};