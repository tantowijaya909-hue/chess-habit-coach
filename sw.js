// Naikkan VERSI setiap kali ada file aplikasi yang berubah
const VERSI='v2.0.0';
const PREFIX='chess-habit-coach-';
const APP_CACHE=PREFIX+'app-'+VERSI;
const CDN_CACHE=PREFIX+'cdn-'+VERSI;

const WAJIB=['./','index.html','style.css','app.js','pieces.js','manifest.json'];
const IKON=['icon-192.png','icon-512.webp'];
const EKSTERNAL=[
 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm',
 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js',
 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js',
 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js'
];
const url=p=>new URL(p,self.registration.scope).href;
const MILIK=new Set([...WAJIB,...IKON].map(url));

// Ambil dengan CORS agar status bisa diperiksa; respons gagal tidak disimpan
async function ambilCdn(alamat){
 const cache=await caches.open(CDN_CACHE);
 const ada=await cache.match(alamat);
 if(ada)return ada;
 const res=await fetch(alamat,{mode:'cors',credentials:'omit'});
 if(res.ok)await cache.put(alamat,res.clone()).catch(()=>{});
 return res;
}

self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(APP_CACHE);
 const segar=p=>new Request(url(p),{cache:'reload'});
 await cache.addAll(WAJIB.map(segar));
 // Ikon dan CDN bersifat opsional: kegagalannya tidak membatalkan instalasi
 await Promise.allSettled([...IKON.map(p=>cache.add(segar(p))),...EKSTERNAL.map(ambilCdn)]);
 await self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())
  if(k.startsWith(PREFIX)&&k!==APP_CACHE&&k!==CDN_CACHE)await caches.delete(k);
 await self.clients.claim();
})()));

// Pengganti saat pustaka tidak bisa dimuat
const PENGGANTI={
 [EKSTERNAL[0]]:"document.getElementById('status').textContent='Mesin aturan catur gagal dimuat. Sambungkan internet lalu muat ulang.';export const Chess=null;throw new Error('chess.js tidak tersedia');",
 [EKSTERNAL[1]]:"window.Chart=class{destroy(){}};console.warn('Chart.js tidak tersedia');"
};

// Aplikasi: network-first, cache hanya sebagai cadangan offline
async function ambilApp(req,kunci){
 const cache=await caches.open(APP_CACHE);
 try{
  const res=await fetch(req,{cache:'no-cache'});
  if(res.ok){await cache.put(kunci,res.clone()).catch(()=>{});return res}
  return (await cache.match(kunci))||res;
 }catch{
  return (await cache.match(kunci))||new Response('Anda sedang offline dan halaman ini belum tersimpan.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 }
}

self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 if(EKSTERNAL.includes(req.url)){
  e.respondWith(ambilCdn(req.url).catch(()=>PENGGANTI[req.url]
   ?new Response(PENGGANTI[req.url],{headers:{'Content-Type':'text/javascript; charset=utf-8','Access-Control-Allow-Origin':'*'}})
   :Response.error()));
  return;
 }
 const u=new URL(req.url);
 // Supabase, API, dan domain lain tidak pernah disentuh
 if(u.origin!==location.origin)return;
 u.search='';u.hash='';
 if(req.mode==='navigate'&&(u.href===url('./')||u.href===url('index.html')))e.respondWith(ambilApp(req,url('index.html')));
 else if(MILIK.has(u.href))e.respondWith(ambilApp(req,u.href));
});
