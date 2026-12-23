import {Chess} from 'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm';
import G from './pieces.js';

// Koneksi Supabase Chess Habit Coach
const SUPABASE_URL = 'https://zexgkyyeqkflcoxtilys.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3cEyGdgKffjkCvZRBziklg_4xQaMd9y';

const db = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

const $=id=>document.getElementById(id);
const TAG={
 gantung:[0,'Membiarkan buah bisa dimakan','Sebelum melangkah, cek apakah petak tujuan aman.'],
 makan:[0,'Melewatkan makan menguntungkan','Cari buah lawan yang tidak terjaga.'],
 mat:[0,'Melewatkan skakmat','Periksa semua skak lebih dulu.'],
 menteri:[0,'Menteri keluar terlalu dini','Kembangkan kuda dan gajah dulu.'],
 rokade:[1,'Melakukan rokade','Raja Anda lebih aman.'],
 kembang:[1,'Mengembangkan perwira','Pertahankan.'],
 pusat:[1,'Menguasai pusat','Pertahankan.']};
let game=new Chess(),saya='w',tab='main',pilih=null,sibuk=false,nomor=0,tersimpan=false,soal=null,chart;
let data=[];
try{data=JSON.parse(localStorage.getItem('games'))||[]}catch{}
const simpanLokal=()=>localStorage.setItem('games',JSON.stringify(data));

// Stockfish berjalan di Web Worker; perintah diantrekan satu per satu
const URL_SF='https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js';
const sf=new Worker(URL.createObjectURL(new Blob([`importScripts('${URL_SF}')`],{type:'text/javascript'})));
let antre=Promise.resolve();
function mesin(fen,depth=12,skill=20){
 const tugas=()=>new Promise((ok,gagal)=>{
  let skor=0;
  const batas=setTimeout(()=>gagal(Error('Stockfish tidak merespons')),30000);
  sf.onmessage=({data:t})=>{
   const m=String(t).match(/score (cp|mate) (-?\d+)/);
   if(m)skor=m[1]=='cp'?Math.max(-1000,Math.min(1000,+m[2])):+m[2]>0?1000:-1000;
   if(String(t).startsWith('bestmove')){clearTimeout(batas);ok({best:t.split(' ')[1],skor})}
  };
  sf.postMessage('setoption name Skill Level value '+skill);
  sf.postMessage('position fen '+fen);
  sf.postMessage('go depth '+depth);
 });
 return antre=antre.then(tugas,tugas);
}
const uci=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});

function gambar(){
 const f=[...'abcdefgh'],n=[...'87654321'];
 if(saya=='b'){f.reverse();n.reverse()}
 const bisa=pilih?game.moves({square:pilih,verbose:true}).map(m=>m.to):[];
 const akhir=game.history({verbose:true}).at(-1),jejak=akhir&&akhir.color!=saya?akhir:null;
 $('papan').replaceChildren(...n.flatMap((r,i)=>f.map((k,j)=>{
  const sq=k+r,x=game.get(sq),b=document.createElement('button');
  b.className=[(i+j)%2?'g':'',x?x.color:'',sq==pilih?'pilih':'',bisa.includes(sq)?'bisa':'',sq==jejak?.from?'asal':'',sq==jejak?.to?'tujuan':''].join(' ');
  b.innerHTML=(x?`<svg viewBox="0 0 45 45">${G[x.type]}</svg>`:'')+(j?'':`<em>${r}</em>`)+(i==7?`<em class="h">${k}</em>`:'');
  b.setAttribute('aria-label',sq);
  b.onclick=()=>klik(sq);
  return b;
 })));
}
const status=t=>$('status').textContent=t;

async function klik(sq){
 if(sibuk||game.isGameOver()||(tab!='main'&&!soal))return;
 const m=pilih&&game.moves({square:pilih,verbose:true}).find(x=>x.to==sq);
 if(!m){pilih=game.get(sq)?.color==game.turn()&&game.turn()==saya?sq:null;return gambar()}
 pilih=null;
 if(soal){
  if(m.from+m.to==soal.best.slice(0,4)){game.move(m);status('Benar! Itu langkah terbaik.');soal=null}
  else status('Belum tepat, coba lagi.');
  return gambar();
 }
 game.move({from:m.from,to:m.to,promotion:'q'});gambar();
 balas();
}
async function balas(){
 if(sibuk)return;
 if(game.isGameOver())return analisis();
 if(game.turn()==saya)return status(game.inCheck()?'Skak! Giliran Anda.':'Giliran Anda.');
 const id=nomor;sibuk=true;status('Stockfish berpikir…');
 try{
  const {best}=await mesin(game.fen(),8,+$('level').value);
  if(id!=nomor)return;
  game.move(uci(best));sibuk=false;gambar();balas();
 }catch(e){sibuk=false;status(e.message+'. Periksa koneksi lalu muat ulang.')}
}

async function analisis(){
 const h=game.history({verbose:true});
 if(sibuk||tersimpan||!h.some(m=>m.color==saya))return status('Belum ada yang bisa dianalisis.');
 const id=nomor;sibuk=true;
 const pos=[h[0].before,...h.map(m=>m.after)],ev=[];
 try{
  for(const [i,fen] of pos.entries()){
   status(`Menganalisis posisi ${i+1} dari ${pos.length}…`);
   const c=new Chess(fen);
   ev.push(c.isGameOver()?{skor:c.isCheckmate()?-1000:0}:await mesin(fen,11));
   if(id!=nomor)return;
  }
 }catch(e){sibuk=false;return status(e.message)}
 const moves=[];
 h.forEach((m,i)=>{
  if(m.color!=saya)return;
  const best=ev[i].best,rugi=m.from+m.to==best.slice(0,4)?0:Math.max(0,ev[i].skor+ev[i+1].skor);
  const tags=[],ke=+m.before.split(' ')[5],balasan=ev[i+1].best,c=new Chess(m.before);
  const saran=c.move(uci(best));
  if(rugi>=150){
   if(balasan&&balasan.slice(2,4)==m.to)tags.push('gantung');
   if(saran.captured)tags.push('makan');
  }
  if(ev[i].skor>=1000&&ev[i+1].skor>-1000)tags.push('mat');
  if(ke<=6&&m.piece=='q'&&!m.captured)tags.push('menteri');
  if(/[kq]/.test(m.flags))tags.push('rokade');
  if(ke<=10&&rugi<50&&'nb'.includes(m.piece)&&'18'.includes(m.from[1]))tags.push('kembang');
  if(ke<=10&&rugi<50&&m.piece=='p'&&/[de][45]/.test(m.to))tags.push('pusat');
  const label=rugi<20?'Terbaik':rugi<50?'Bagus':rugi<100?'Kurang akurat':rugi<250?'Kesalahan':'Blunder';
  moves.push({no:ke,san:m.san,rugi,label,tags,fen:m.before,best,saran:saran.san});
 });
 const akurasi=Math.round(moves.reduce((a,m)=>a+100*Math.exp(-m.rugi/200),0)/moves.length);
 const g={id:crypto.randomUUID(),tanggal:new Date().toISOString(),pgn:game.pgn(),warna:saya,akurasi,moves};
 data.push(g);simpanLokal();tersimpan=true;sibuk=false;
 sinkron();buka('analisis');
}

const hitung=()=>{const n={};data.forEach(g=>g.moves.forEach(m=>m.tags.forEach(t=>n[t]=(n[t]||0)+1)));return Object.entries(n).sort((a,b)=>b[1]-a[1])};
const kartu=h=>`<div class="kartu">${h}</div>`;
function buka(t){
 if(sibuk&&t!='main')return;
 if(tab=='main'&&t!='main')buka.simpan=game;
 if(t=='main'&&tab!='main'){game=buka.simpan;saya=buka.sisi}
 if(tab=='main')buka.sisi=saya;
 tab=t;soal=null;pilih=null;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('aktif',b.dataset.t==t));
 $('kontrol').hidden=t!='main';
 $('papan').hidden=!['main','analisis','latihan'].includes(t);
 $('grafik').hidden=t!='progres';
 const isi=$('isi'),g=data.at(-1),kosong=kartu('Selesaikan satu permainan untuk mengisi bagian ini.');
 let html='';status('');
 if(t=='analisis'){
  if(g){
   status(`Permainan terakhir, akurasi ${g.akurasi}% (perkiraan)`);
   html=g.moves.map((m,i)=>kartu(`<b class="${m.rugi<50?'baik':'buruk'}">${m.no}. ${m.san}: ${m.label}</b>${m.rugi>=50?`<br>Lebih baik ${m.saran}`:''} <button data-i="${i}">Lihat</button>`)).join('');
  }else html=kosong;
 }
 if(t=='latihan'){
  const s=data.flatMap(g=>g.moves.filter(m=>m.rugi>=100).map(m=>({...m,warna:g.warna})));
  if(s.length){html=kartu(`${s.length} soal dari kesalahan Anda. <button id="soal">Soal berikutnya</button>`);buka.soal=s}
  else html=kartu('Belum ada soal. Soal dibuat otomatis dari kesalahan Anda.');
 }
 if(t=='kebiasaan')html=hitung().map(([k,n])=>kartu(`<b class="${TAG[k][0]?'baik':'buruk'}">${TAG[k][1]}: ${n} kali</b>`)).join('')||kosong;
 if(t=='pelatih'){
  const lemah=hitung().filter(([k])=>!TAG[k][0]).slice(0,3);
  const baru=data.slice(-5),rata=a=>Math.round(a.reduce((s,g)=>s+g.akurasi,0)/a.length);
  html=g?kartu(`Rata-rata akurasi ${baru.length} permainan terakhir: <b>${rata(baru)}%</b>`)+(lemah.map(([k],i)=>kartu(`<b>Prioritas ${i+1}: ${TAG[k][1]}</b><br>${TAG[k][2]}`)).join('')||kartu('Belum terlihat kelemahan berulang. Coba tingkat lawan yang lebih tinggi.')):kosong;
 }
 if(t=='progres'){
  html=data.length?kartu(`${data.length} permainan tersimpan`):kosong;
  chart?.destroy();
  chart=new Chart($('grafik'),{type:'line',data:{labels:data.map((g,i)=>i+1),datasets:[{label:'Akurasi (%)',data:data.map(g=>g.akurasi),borderColor:'#96c24e'},{label:'Blunder',data:data.map(g=>g.moves.filter(m=>m.label=='Blunder').length),borderColor:'#f0932f'}]},options:{scales:{y:{beginAtZero:true}}}});
 }
 isi.innerHTML=html;
 if(t=='main'){gambar();balas()}else{game=new Chess();saya='w';gambar()}
}
$('isi').onclick=e=>{
 const {i,}=e.target.dataset;
 if(i!==undefined){const g=data.at(-1),m=g.moves[i];game=new Chess(m.fen);saya=g.warna;gambar();status(`Sebelum ${m.san}. Saran: ${m.saran}`)}
 if(e.target.id=='soal'){soal=buka.soal[Math.floor(Math.random()*buka.soal.length)];game=new Chess(soal.fen);saya=soal.warna;gambar();status('Cari langkah terbaik.')}
};
function baru(){nomor++;game=new Chess();saya='w';sibuk=false;tersimpan=false;pilih=null;gambar();status('Giliran Anda.')}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>buka(b.dataset.t));
$('baru').onclick=baru;
$('tukar').onclick=()=>{if(sibuk)return;saya=saya=='w'?'b':'w';pilih=null;gambar();balas()};
$('selesai').onclick=analisis;


async function sinkron() {
  if (!db) return;

  const { data: { user }, error: authError } = await db.auth.getUser();

  if (authError || !user) return;

  $('login').textContent = 'Keluar';

  const { data: rows, error } = await db
    .from('games')
    .select('data')
    .eq('user_id', user.id);

  if (error) {
    status('Gagal mengambil data: ' + error.message);
    return;
  }

  const tersimpanOnline = (rows || [])
    .map(r => r.data)
    .filter(g => g && g.id);

  const semua = new Map(
    [...tersimpanOnline, ...baca(kunciAkun(user.id)), ...data].map(g => [g.id, g])
  );

  data = [...semua.values()].sort(
    (a, b) => a.tanggal.localeCompare(b.tanggal)
  );

  simpanLokal();

  const { error: simpanError } = await db
    .from('games')
    .upsert(
      data.map(g => ({
        id: g.id,
        user_id: user.id,
        data: g
      })),
      { onConflict: 'id' }
    );

  if (simpanError) {
    status('Gagal menyimpan: ' + simpanError.message);
  } else {
    status('Data berhasil disinkronkan ke Supabase.');
  }

}
// Masuk dan daftar (email + password)
const kunciAkun=id=>'games:'+id;
const baca=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch{return[]}};
let daftar=false,akun=null;
const pesan=t=>$('auth-pesan').textContent=t;
function mode(baruDaftar){
 daftar=baruDaftar;
 $('auth-judul').textContent=$('auth-kirim').textContent=daftar?'Daftar':'Masuk';
 $('auth-ganti').textContent=daftar?'Sudah punya akun? Masuk':'Belum punya akun? Daftar';
 $('sandi').autocomplete=daftar?'new-password':'current-password';
 pesan('');
}
function bukaAuth(){
 mode(false);
 $('auth-isian').disabled=!db;
 if(!db)pesan('Login belum aktif di pratinjau ini atau Supabase gagal dimuat.');
 $('auth').showModal();
}
const JELAS={'Invalid login credentials':'Email atau password salah.','Email not confirmed':'Email belum dikonfirmasi. Cek kotak masuk Anda.','User already registered':'Email sudah terdaftar. Silakan masuk.'};
$('auth-ganti').onclick=()=>mode(!daftar);
$('tamu').onclick=()=>$('auth').close();
$('auth-form').onsubmit=async e=>{
 e.preventDefault();
 const email=$('email').value.trim(),password=$('sandi').value;
 $('auth-kirim').disabled=true;pesan('Memproses…');
 try{
  const {data:hasil,error}=daftar
   ?await db.auth.signUp({email,password,options:{emailRedirectTo:location.href.split(/[?#]/)[0]}})
   :await db.auth.signInWithPassword({email,password});
  if(error)pesan(JELAS[error.message]||error.message);
  else if(!hasil.session)pesan('Cek email Anda untuk mengonfirmasi akun, lalu masuk.');
  else{$('sandi').value='';$('auth').close()}
 }catch{pesan('Tidak bisa terhubung. Periksa koneksi Anda.')}
 $('auth-kirim').disabled=false;
};
$('login').onclick=async()=>{
 if(!akun)return bukaAuth();
 await sinkron();
 // Simpan riwayat per akun agar tidak tercampur di perangkat bersama
 localStorage.setItem(kunciAkun(akun),JSON.stringify(data));
 localStorage.removeItem('games');
 await db.auth.signOut({scope:'local'});
 location.reload();
};
db?.auth.onAuthStateChange((peristiwa,sesi)=>{
 akun=sesi?.user.id||null;
 $('login').textContent=akun?'Keluar':'Masuk';
 if(akun)setTimeout(sinkron);
 else if(peristiwa=='INITIAL_SESSION')bukaAuth();
});
if(!db)bukaAuth();
buka('main');
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
