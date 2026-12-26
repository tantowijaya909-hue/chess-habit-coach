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
let data=[],petunjuk=[];
const SOLUSI={
 gantung:['Sebelum melepas buah, lihat siapa saja yang menyerang petak tujuan.','Hitung penyerang dan pelindungnya.','Jika ragu, pilih petak yang dilindungi.'],
 makan:['Cek setiap giliran: buah lawan mana yang tidak terjaga?','Bandingkan nilai buah: bidak 1, kuda/gajah 3, benteng 5, menteri 9.','Makan hanya jika balasan lawan tidak merugikan Anda.'],
 mat:['Periksa semua skak yang tersedia lebih dulu.','Lihat petak pelarian raja lawan.','Latih pola mat dasar: baris belakang, menteri dan raja.'],
 menteri:['Kembangkan kuda dan gajah sebelum menteri.','Lakukan rokade lebih awal.','Keluarkan menteri jika ada tujuan yang jelas.']};
const UMUM=['Tanyakan: apa ancaman dari langkah terakhir lawan?','Urutkan pemeriksaan: skak, makan, lalu ancaman.','Sebelum melangkah, bayangkan balasan terbaik lawan.'];
const NAMA={p:'bidak',n:'kuda',b:'gajah',r:'benteng',q:'menteri',k:'raja'};
const solusi=tags=>{const t=tags.find(x=>SOLUSI[x]);return t?SOLUSI[t]:UMUM};
const daftarHtml=l=>`<ul>${l.map(x=>`<li>${x}</li>`).join('')}</ul>`;
const salahSemua=()=>data.flatMap(g=>g.moves.filter(m=>m.rugi>=100).map(m=>({...m,warna:g.warna,gid:g.id}))).reverse();
// Semua langkah permainan (Anda dan lawan) dibaca dari PGN
const riwayat=g=>{const c=new Chess();c.loadPgn(g.pgn);return c.history({verbose:true})};
const HARGA={p:1,n:3,b:3,r:5,q:9,k:100};
// Petak berisi buah lawan yang diserang oleh buah di petak asal
function sasaran(c,asal){
 const x=c.get(asal),kol=asal.charCodeAt(0)-97,bar=+asal[1]-1,hasil=[];
 const L=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]],D=[[1,1],[1,-1],[-1,1],[-1,-1]],T=[[1,0],[-1,0],[0,1],[0,-1]];
 const arah={p:x.color=='w'?[[1,1],[-1,1]]:[[1,-1],[-1,-1]],n:L,b:D,r:T,q:[...D,...T],k:[...D,...T]}[x.type];
 for(const [dk,db] of arah)for(let i=1;i<8;i++){
  const k=kol+dk*i,b=bar+db*i;
  if(k<0||k>7||b<0||b>7)break;
  const sq='abcdefgh'[k]+(b+1),y=c.get(sq);
  if(y){if(y.color!=x.color)hasil.push({sq,type:y.type,color:y.color});break}
  if('pnk'.includes(x.type))break;
 }
 return hasil;
}
// Alasan langkah saran, dibaca dari apa yang berubah di papan
function alasan(fen,u){
 const awal=new Chess(fen),c=new Chess(fen),m=c.move(uci(u)),aku=m.color,lawan=aku=='w'?'b':'w',isi=[];
 if(c.isCheckmate())return'langsung skakmat.';
 const aman=!c.isAttacked(m.to,lawan);
 if(m.captured)isi.push(`memakan ${NAMA[m.captured]} lawan di ${m.to}${aman?' tanpa bisa dibalas':HARGA[m.captured]>HARGA[m.piece]?', yang nilainya lebih tinggi daripada buah Anda':''}`);
 if(m.promotion)isi.push(`mempromosikan bidak menjadi ${NAMA[m.promotion]}`);
 if(c.inCheck())isi.push('memberi skak sehingga lawan harus menjawabnya');
 if(/[kq]/.test(m.flags))isi.push('mengamankan raja lewat rokade dan mengaktifkan benteng');
 else if(awal.isAttacked(m.from,lawan)&&aman)isi.push(`menyelamatkan ${NAMA[m.piece]} Anda yang sedang diserang`);
 for(const x of awal.board().flat()){
  if(!x||x.color!=aku||x.type=='k'||x.square==m.from)continue;
  if(awal.isAttacked(x.square,lawan)&&!awal.isAttacked(x.square,aku)&&c.isAttacked(x.square,aku)){isi.push(`melindungi ${NAMA[x.type]} Anda di ${x.square}`);break}
 }
 const incar=sasaran(c,m.to).filter(t=>t.type!='k'&&(HARGA[t.type]>HARGA[m.promotion||m.piece]||!c.isAttacked(t.sq,lawan))).sort((x,y)=>HARGA[y.type]-HARGA[x.type]).slice(0,2);
 if(incar.length)isi.push(`mengancam ${incar.map(t=>`${NAMA[t.type]} lawan di ${t.sq}`).join(' dan ')}${incar.length>1?' sekaligus':''}`);
 if('nb'.includes(m.piece)&&m.from[1]==(aku=='w'?'1':'8'))isi.push(`mengembangkan ${NAMA[m.piece]} agar ikut bermain dan menguasai pusat`);
 else if(m.piece=='p'&&/[de][45]/.test(m.to))isi.push('merebut pusat dan membuka ruang bagi perwira');
 return isi.length?isi.slice(0,3).join(', ')+'.':'keunggulannya baru terlihat beberapa langkah ke depan menurut hitungan Stockfish.';
}
function ceritaLawan(m){
 const c=new Chess(m.after),aku=m.color=='w'?'b':'w',buah=NAMA[m.piece],isi=[];
 if(/[kq]/.test(m.flags))isi.push('Lawan melakukan rokade: rajanya lebih aman dan bentengnya aktif.');
 else isi.push(`Lawan memindahkan ${buah} dari ${m.from} ke ${m.to}.`);
 if(m.captured)isi.push(`Ia memakan ${NAMA[m.captured]} Anda.`);
 if(m.promotion)isi.push(`Bidaknya promosi menjadi ${NAMA[m.promotion]}.`);
 if(c.isCheckmate())return isi.concat('Skakmat.').join(' ');
 if(c.inCheck())isi.push('Raja Anda diskak, wajib dijawab.');
 const incar=sasaran(c,m.to).filter(t=>t.type!='k').sort((x,y)=>HARGA[y.type]-HARGA[x.type]).slice(0,2);
 if(incar.length)isi.push(`Sekarang ${m.promotion?NAMA[m.promotion]:buah} itu menyerang ${incar.map(t=>`${NAMA[t.type]} Anda di ${t.sq}${c.isAttacked(t.sq,aku)?'':' (tidak terlindungi)'}`).join(' dan ')}.`);
 if(c.isAttacked(m.to,aku))isi.push(`Buah di ${m.to} bisa Anda serang; hitung dulu pelindungnya.`);
 if(isi.length==1){
  if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))isi.push('Tujuannya mengembangkan perwira.');
  else if(m.piece=='p'&&/[cde][45]/.test(m.to))isi.push('Tujuannya berebut pusat papan.');
  else if(!/[kq]/.test(m.flags))isi.push('Belum ada ancaman langsung.');
 }
 return isi.join(' ');
}
// Pustaka: [kelompok, nama, garis utama, ide, cara memakai, cara melawan]
const P='Pembukaan Putih',H='Pertahanan Hitam lawan 1.e4',D='Pertahanan Hitam lawan 1.d4';
const PUSTAKA=[
[P,'Italian Game','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O','Gajah mengincar titik lemah f7.','Siapkan c3 dan d3, rokade, lalu dorong d4 saat sudah siap.','Hitam: kembangkan Bc5 dan Nf6, jaga f7, lalu rokade cepat.'],
[P,'Ruy Lopez','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O','Menekan kuda c6 yang menjaga e5.','Pertahankan gajah, perkuat e4, lalu bangun pusat dengan c3 dan d4.','Hitam: usir gajah dengan a6 dan b5, lalu pertahankan e5 dengan d6.'],
[P,'Scotch Game','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4','Membuka pusat sejak awal.','Manfaatkan ruang yang lebih luas dan kembangkan perwira dengan cepat.','Hitam: tukar di d4 dan serang e4 dengan Nf6.'],
[P,'Vienna Game','e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3','Menyiapkan f4 tanpa terburu-buru.','Dorong f4 untuk membuka lajur f ke arah raja lawan.','Hitam: jawab f4 dengan d5 di pusat, jangan langsung makan.'],
[P,"King's Gambit",'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5','Mengorbankan bidak demi pusat dan serangan.','Cocok untuk permainan tajam; kembangkan cepat dan incar f7.','Hitam: boleh ambil bidaknya, lalu kembangkan perwira dan amankan raja.'],
[P,"Queen's Gambit",'d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3','Menawarkan bidak sayap untuk menguasai pusat.','Tekan d5, kembangkan Nc3 dan Bg5, lalu gunakan lajur c.','Hitam: pertahankan d5 dengan e6, rokade, lalu cari c5.'],
[P,'London System','d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3','Susunan kokoh yang mudah diingat.','Bentuk piramida c3, d4, e3 dan keluarkan gajah sebelum e3.','Hitam: serang pusat dengan c5 dan tawarkan tukar gajah lewat Bd6.'],
[P,'English Opening','c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2','Mengontrol d5 dari sayap.','Gajah di g2 menekan diagonal panjang; main sabar di sayap menteri.','Hitam: rebut pusat dengan e5 dan d5.'],
[H,'Sicilian Najdorf','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Menukar bidak sayap dengan bidak pusat Putih.','a6 mencegah perwira Putih ke b5 dan menyiapkan b5 atau e5.','Putih: kembangkan Be3 atau Bg5 dan serang sebelum Hitam rapi.'],
[H,'Sicilian Dragon','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O','Gajah g7 menekan diagonal panjang.','Serang sayap menteri lewat lajur c.','Putih: Be3, Qd2, rokade panjang, lalu dorong h4.'],
[H,'French Defense','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6','Menyerang pusat Putih dari dasarnya.','Tekan d4 dengan c5, Nc6, dan Qb6.','Putih: pertahankan d4 dengan c3 dan manfaatkan ruang di sayap raja.'],
[H,'Caro-Kann','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6','Kokoh dan gajah c8 tidak terkurung.','Keluarkan gajah ke f5 sebelum memainkan e6.','Putih: kejar gajah dengan Ng3 dan h4 untuk merebut ruang.'],
[H,'Scandinavian','e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6','Langsung menantang e4.','Setelah menteri di a5, bentuk struktur c6 lalu keluarkan gajah.','Putih: Nc3 menyerang menteri dan memberi tempo pengembangan.'],
[H,'Pirc Defense','e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O','Membiarkan Putih di pusat lalu menyerangnya.','Rokade dulu, kemudian hantam pusat dengan e5 atau c5.','Putih: jaga pusat dan kembangkan perwira dengan tenang.'],
[H,'Petrov Defense','e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5','Membalas serangan dengan serangan.','Usir kuda dengan d6 sebelum memakan e4.','Putih: mundur ke f3, lalu tantang kuda e4.'],
[D,'Slav Defense','d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5','Menjaga d5 tanpa mengurung gajah c8.','Ambil c4 pada saat tepat, lalu keluarkan gajah ke f5.','Putih: a4 mencegah b5, lalu ambil kembali bidak c4.'],
[D,"King's Indian",'d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5','Fianchetto lalu serang balik pusat.','Setelah e5, cari serangan sayap raja dengan f5.','Putih: rebut ruang dan serang di sayap menteri.'],
[D,'Nimzo-Indian','d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5','Mengikat kuda c3 untuk mengontrol e4.','Siap menukar gajah agar bidak Putih rangkap.','Putih: jaga struktur dan manfaatkan pasangan gajah.'],
[D,'Grunfeld Defense','d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7','Membiarkan pusat besar lalu menyerangnya.','Tekan d4 dengan Bg7 dan c5.','Putih: dukung pusat dengan perwira dan majukan d5 pada waktunya.'],
[D,'Dutch Defense','d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O','Mengontrol e4 sejak awal.','Cari inisiatif di sayap raja, tetapi jaga diagonal raja.','Putih: g3 dan Bg2, lalu buka pusat.']];
// Variasi teori tambahan yang juga dihitung sebagai langkah buku
const VARIASI=[
'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O','e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5 c6','e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 Nc3 d6','e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 c3','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5',
'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6','e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3','e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O','e4 e5 Bc4 Nf6 d3 c6 Nf3 d5','e4 e5 Nc3 Nc6 Bc4 Nf6 d3',
'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5','e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6','e4 c5 Nf3 Nc6 Bb5 g6','e4 c5 c3 d5 exd5 Qxd5 d4 Nf6','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4','e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7',
'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7','e4 e6 d4 d5 Nc3 Bb4 e5 c5','e4 e6 d4 d5 Nd2 c5','e4 e6 d4 d5 exd5 exd5','e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5','e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3','e4 c6 Nc3 d5 Nf3 Bg4',
'e4 d5 exd5 Nf6 d4 Nxd5','e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6','d4 d5 c4 e6 Nf3 Nf6 Nc3 Be7','d4 d5 c4 c6 Nc3 Nf6 e3 e6 Nf3','d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5',
'd4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 Bg3 O-O','d4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2','d4 Nf6 Bf4 e6 e3 c5 c3','d4 Nf6 Bf4 g6 Nf3 Bg7 e3 O-O','d4 Nf6 c4 e6 Nf3 d5 Nc3',
'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7','c4 Nf6 Nc3 e6 e4 d5','Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7','Nf3 Nf6 c4 g6 g3 Bg7 Bg2 O-O'];
// Dicocokkan lewat posisi, sehingga urutan langkah yang berbeda tetap dikenali
const kunciPosisi=c=>c.fen().split(' ').slice(0,3).join(' ');
let posisiBuku;
function adalahBuku(fen,san){
 if(!posisiBuku){
  posisiBuku=new Set();
  for(const urut of [...PEMBUKAAN.map(x=>x[0]),...PUSTAKA.map(x=>x[2]),...VARIASI]){const c=new Chess();for(const s of urut.split(' ')){c.move(s);posisiBuku.add(kunciPosisi(c))}}
 }
 const c=new Chess(fen);c.move(san);
 return posisiBuku.has(kunciPosisi(c));
}
// Terapkan aturan buku ke riwayat, termasuk permainan yang sudah tersimpan
function rapikan(){
 for(const g of data){
  if(!g.moves?.length)continue;
  for(const m of g.moves){
   m.buku=adalahBuku(m.fen,m.san);
   if(m.buku){m.rugi=0;m.label='Buku';m.tags=m.tags.filter(t=>TAG[t][0])}
  }
  g.akurasi=Math.round(g.moves.reduce((s,m)=>s+100*Math.exp(-m.rugi/200),0)/g.moves.length);
 }
}
// My Habits: [judul, sisi papan, langkah atau FEN, disarankan, dihindari, ancaman]
const SKEMA={
 opening:[
  ['Italian Game','w','e4 e5 Nf3 Nc6 Bc4 Bc5','c2c3 d2d3 e1g1','','c4f7'],
  ['London System','w','d4 d5 Bf4 Nf6','e2e3 g1f3 c2c3','',''],
  ["Queen's Gambit",'w','d4 d5','c2c4 b1c3','',''],
  ['Caro-Kann','b','e4 c6 d4 d5 Nc3 dxe4 Nxe4','c8f5','',''],
  ['Slav Defense','b','d4 d5 c4','c7c6 g8f6','',''],
  ['Sicilian Defense','b','e4','c7c5','','']],
 gaya:[
  ['Menyerang','w','e4 e5 Nf3 Nc6 Bc4 Nf6','f3g5','','c4f7'],
  ['Kokoh','w','d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6','f1d3','','e3d4 c3d4'],
  ['Posisional','w','2r2rk1/pp3ppp/2n1pn2/8/8/2N1PN2/PP3PPP/R4RK1 w - - 0 1','f1c1 a1d1','',''],
  ['Taktis: garpu','w','r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1','d5c7','','c7e8 c7a8'],
  ['Kuasai pusat','w','e4 e6','d2d4','','']],
 buruk:[
  ['Menteri terlalu dini','w','e4 e5','g1f3','d1h5',''],
  ['Bidak pinggir','w','e4 e5','g1f3 f1c4','a2a3 h2h4',''],
  ['Kuda di pinggir','w','e4 e5','g1f3','g1h3',''],
  ['Buah sama dua kali','w','e4 e5 Nf3 Nc6','f1c4','f3g5',''],
  ['Abai ancaman f7','b','e4 e5 Bc4 Nc6 Qh5','g7g6','g8f6','h5f7'],
  ['Melemahkan raja','w','f3 e5','e2e4','g2g4','d8h4'],
  ['Menunda rokade','w','e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6','e1g1','h2h4',''],
  ['Raja terkurung','w','3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1','h2h3','','d8d1']]};
let jenis='opening',kartuKe=0;
const panahDari=(t,k)=>t?t.split(' ').map(x=>({from:x.slice(0,2),to:x.slice(2,4),k})):[];
// Data pribadi: dibaca dari 20 permainan terakhir yang sudah dianalisis
const terakhir=()=>data.filter(g=>g.moves?.length).slice(-20);
const GAYA={serang:'Menyerang',tahan:'Bertahan',bangun:'Membangun'};
const cacheGaya=new Map();
// Menyerang: makan, skak, atau mengancam. Bertahan: lolos dari skak/serangan, melindungi, rokade.
function gayaLangkah(fen,san){
 const kunci=fen+san;
 if(cacheGaya.has(kunci))return cacheGaya.get(kunci);
 const awal=new Chess(fen),c=new Chess(fen),m=c.move(san),aku=m.color,lawan=aku=='w'?'b':'w';
 const ancam=()=>sasaran(c,m.to).some(t=>t.type!='k'&&(HARGA[t.type]>HARGA[m.promotion||m.piece]||!c.isAttacked(t.sq,lawan)));
 const lindung=()=>awal.board().flat().some(x=>x&&x.color==aku&&x.type!='k'&&x.square!=m.from&&awal.isAttacked(x.square,lawan)&&!awal.isAttacked(x.square,aku)&&c.isAttacked(x.square,aku));
 const hasil=awal.inCheck()?'tahan':m.captured||c.inCheck()||ancam()?'serang'
  :/[kq]/.test(m.flags)||(awal.isAttacked(m.from,lawan)&&!c.isAttacked(m.to,lawan))||lindung()?'tahan':'bangun';
 cacheGaya.set(kunci,hasil);return hasil;
}
const semuaLangkah=()=>terakhir().flatMap(g=>g.moves.map(m=>({...m,warna:g.warna,gid:g.id,gaya:gayaLangkah(m.fen,m.san)})));
const rataAkurasi=l=>l.length?Math.round(l.reduce((s,m)=>s+100*Math.exp(-m.rugi/200),0)/l.length):0;
// Papan dari langkah Anda sendiri: merah langkah Anda, hijau saran, kuning ancaman lawan
function kartuLangkah(nama,info,m,hindari){
 const c=new Chess(m.fen),j=c.move(m.san),baik=m.rugi<50;
 const panah=[{from:j.from,to:j.to,k:baik&&!hindari?'terbaik':'blunder'}];
 if(!baik){
  const makan=c.moves({verbose:true}).filter(x=>x.to==j.to&&x.captured).sort((x,y)=>HARGA[x.piece]-HARGA[y.piece])[0];
  if(makan&&m.tags.includes('gantung'))panah.unshift({from:makan.from,to:makan.to,k:'akurat'});
  panah.push(...panahDari(m.best.slice(0,4),'terbaik'));
 }
 const langkah=`${nomorLangkah(m.fen)} ${m.san}${baik?'':', lebih baik '+m.saran}`;
 return{nama,info:`${info}<br>${langkah}`,sisi:m.warna,fen:m.fen,panah,latih:baik?undefined:{gid:m.gid,fen:m.fen}};
}
function kartuOpening(){
 const kelompok={};
 for(const g of terakhir()){
  const h=riwayat(g),l=h.map(x=>x.san).join(' ')+' ';
  const cocok=PEMBUKAAN.filter(([u])=>l.startsWith(u+' ')).sort((x,y)=>y[0].length-x[0].length)[0];
  const nama=cocok?.[1]||'Di luar teori',k=nama+g.warna;
  (kelompok[k]||={nama,warna:g.warna,main:[]}).main.push({g,h,panjang:cocok?cocok[0].split(' ').length:6});
 }
 return Object.values(kelompok).sort((x,y)=>y.main.length-x.main.length).slice(0,3).map(o=>{
  const awal=o.main.flatMap(x=>x.g.moves.filter(m=>m.no<=10).map(m=>({...m,warna:o.warna,gid:x.g.id})));
  const info=`${o.main.length} kali · akurasi awal ${rataAkurasi(awal)}%`,nama=`Anda · ${o.nama}`;
  const lemah=awal.filter(m=>m.rugi>=50).sort((x,y)=>y.rugi-x.rugi)[0];
  if(lemah)return kartuLangkah(nama,info+' · titik lemah:',lemah);
  const x=o.main.at(-1),m=x.h[Math.min(x.panjang,x.h.length)-1];
  return{nama,info:info+'<br>Belum ada kesalahan berarti di awal.',sisi:o.warna,fen:m.after,panah:[]};
 });
}
function kartuGaya(semua){
 const hasil=[];
 const baik=(k)=>semua.filter(m=>m.gaya==k&&m.rugi<20&&!m.buku).sort((x,y)=>(y.brilian?1:0)-(x.brilian?1:0)).slice(0,30);
 // Peluang serang terlewat: saran mesin bersifat menyerang, tetapi Anda memilih yang lain
 const lewat=semua.filter(m=>m.rugi>=100&&gayaLangkah(m.fen,m.saran)=='serang');
 // Pertahanan bocor: sesudah langkah Anda, lawan bisa langsung makan atau skak
 const bocor=semua.filter(m=>m.rugi>=100&&(m.tags.includes('gantung')||gayaLangkah(m.fen,m.saran)=='tahan'));
 const tambah=(nama,info,m)=>m&&hasil.push(kartuLangkah(nama,info,m));
 tambah('Anda · Serangan yang berhasil','Pola serang yang layak diulang.',baik('serang').at(-1));
 tambah('Anda · Peluang serang terlewat',`Terjadi ${lewat.length} kali.`,lewat.at(-1));
 // Hanya langkah yang benar-benar bertahan, rokade didahulukan paling akhir
 const tahan=baik('tahan');
 tambah('Anda · Pertahanan yang berhasil','Cara bertahan yang layak diulang.',tahan.filter(m=>!m.san.startsWith('O-O')).at(-1)||tahan.at(-1));
 tambah('Anda · Pertahanan bocor',`Terjadi ${bocor.length} kali.`,bocor.at(-1));
 return hasil;
}
function kartuBuruk(semua){
 const main=terakhir(),hasil=[];
 const porsi=(list,t)=>{const l=list.flatMap(g=>g.moves);return l.length?l.filter(m=>m.tags.includes(t)).length/l.length:0};
 const jenisSalah=Object.keys(SOLUSI).map(t=>({t,l:semua.filter(m=>m.tags.includes(t))})).filter(x=>x.l.length).sort((x,y)=>y.l.length-x.l.length);
 for(const {t,l} of jenisSalah){
  let tren='';
  if(main.length>=6){
   const kini=porsi(main.slice(-5),t),dulu=porsi(main.slice(0,-5),t);
   tren=kini<dulu*.8?' · <span class="baik">membaik</span>':kini>dulu*1.2?' · <span class="buruk">makin sering</span>':' · masih sama';
  }
  hasil.push(kartuLangkah(`Anda · ${TAG[t][1]}`,`${l.length} kali di ${new Set(l.map(m=>m.gid)).size} dari ${main.length} permainan${tren}<br>${SOLUSI[t][0]}`,l.filter(m=>m.rugi>=50).at(-1)||l.at(-1),t=='menteri'));
 }
 semua.filter(m=>m.rugi>=100&&!m.tags.some(t=>SOLUSI[t])).slice(-3).reverse().forEach(m=>hasil.push(kartuLangkah('Anda · Kesalahan lain','Latih sampai menemukan langkah yang lebih kuat.',m)));
 return hasil;
}
function daftarSkema(){
 const umum=SKEMA[jenis].map(([nama,sisi,awal,baik,buruk,ancam])=>{
  const c=new Chess();
  if(awal.includes('/'))c.load(awal);else for(const s of awal.split(' '))c.move(s);
  return{nama:`Contoh · ${nama}`,info:'',sisi,fen:c.fen(),panah:[...panahDari(ancam,'akurat'),...panahDari(buruk,'blunder'),...panahDari(baik,'terbaik')]};
 });
 const semua=semuaLangkah();
 const pribadi=jenis=='opening'?kartuOpening():jenis=='gaya'?kartuGaya(semua):kartuBuruk(semua);
 return[...pribadi,...umum];
}
// Ringkasan gaya: seberapa sering menyerang atau bertahan, dan seakurat apa
function ringkasGaya(){
 const semua=semuaLangkah().filter(m=>!m.buku);
 if(semua.length<10)return `<div class="kartu">Profil gaya muncul setelah ada minimal 10 langkah di luar teori (sekarang ${semua.length}). Selesaikan permainan di menu Bermain.</div>`;
 const d=Object.keys(GAYA).map(k=>{const l=semua.filter(m=>m.gaya==k);return{k,n:l.length,p:Math.round(100*l.length/semua.length),a:rataAkurasi(l)}});
 const [s,t]=d,tipe=s.n>t.n*1.5?'Lebih sering menyerang':t.n>s.n*1.2?'Lebih sering bertahan':'Menyerang dan bertahan seimbang';
 const lemah=[s,t].filter(x=>x.n>=3).sort((x,y)=>x.a-y.a);
 const fokus=lemah.length==2&&lemah[1].a-lemah[0].a>=8?` Latih sisi <b>${GAYA[lemah[0].k].toLowerCase()}</b>: akurasinya paling rendah.`:'';
 return `<div class="kartu gaya"><b>${tipe}</b> · ${terakhir().length} permainan terakhir
<div class="porsi" aria-hidden="true">${d.map(x=>`<i class="${x.k}" style="width:${x.p}%"></i>`).join('')}</div>
<div class="tiga">${d.map(x=>`<span class="${x.k}">${GAYA[x.k]} <b>${x.p}%</b><br><small>${x.n?'akurasi '+x.a+'%':'belum ada'}</small></span>`).join('')}</div>${fokus}</div>`;
}
const skemaHtml=()=>`<div class="aksi tiga">${[['opening','Opening'],['gaya','Gaya main'],['buruk','Kebiasaan buruk']].map(([k,n])=>`<button data-jenis="${k}">${n}</button>`).join('')}</div>
<div class="baris"><button data-kartu="-1" aria-label="Skema sebelumnya">←</button><div id="nama" aria-live="polite"></div><button data-kartu="1" aria-label="Skema berikutnya">→</button></div>
<div id="info" class="kartu"></div>
<div class="legenda"><span class="k-terbaik">Lakukan</span><span class="k-blunder">Hindari</span><span class="k-akurat">Ancaman</span></div>
<button id="latihSkema" hidden>Latih posisi ini</button>
<div id="ringkas"></div>`;
function tampilSkema(){
 const d=daftarSkema();kartuKe=(kartuKe+d.length)%d.length;
 const s=d[kartuKe];
 game=new Chess(s.fen);saya=s.sisi;tanda=null;petunjuk=[];pilih=null;skema=s.panah;gambar();
 $('nama').innerHTML=`<b>${s.nama}</b><br>${kartuKe+1} dari ${d.length}`;
 $('info').innerHTML=s.info;$('info').hidden=!s.info;
 $('ringkas').innerHTML=jenis=='gaya'?ringkasGaya():terakhir().length?'':'<div class="kartu">Belum ada data Anda. Selesaikan permainan di menu Bermain, lalu kebiasaan Anda tampil di sini.</div>';
 document.querySelectorAll('[data-jenis]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.jenis==jenis));
 $('latihSkema').hidden=!s.latih;
 buka.latih=s.latih;
}
// Analisis & Latihan: telusuri permainan atau pembukaan, lalu coba langkah sendiri
let pilihan='',posisi=0,cabang=[],latih=null,versi=0,tingkat=0,menunggu=0,urutanNilai=0,catatan='';
const cacheNilai=new Map();
async function nilai(fen){
 const c=new Chess(fen);
 if(c.isGameOver())return{skor:c.isCheckmate()?-1000:0,best:null};
 if(!cacheNilai.has(fen))cacheNilai.set(fen,await mesin(fen,11));
 return cacheNilai.get(fen);
}
const sumberGame=()=>pilihan[0]=='g'?data.find(g=>g.id==pilihan.slice(2)):null;
function garisUtama(){
 const g=sumberGame();if(g)return riwayat(g);
 const c=new Chess();for(const s of PUSTAKA[+pilihan.slice(2)][2].split(' '))c.move(s);
 return c.history({verbose:true});
}
const langkahSaya=(g,h,i)=>h[i]?.color==g.warna?g.moves[h.slice(0,i).filter(x=>x.color==g.warna).length]:null;
const nomorLangkah=fen=>fen.split(' ')[5]+(fen.split(' ')[1]=='w'?'.':'...');
const netral=t=>t.replaceAll(' Anda','');
const LEMAH='keunggulannya baru terlihat';
const judul=(k,t)=>`<div class="judul">${KELAS[k]?lencana(k):''}<b>${t}</b></div>`;

function studioHtml(){
 if(!data.some(g=>'g:'+g.id==pilihan)&&pilihan[0]!='o'){pilihan=data.length?'g:'+data.at(-1).id:'o:0';posisi=data.length?1:0}
 const opsi=(v,n)=>`<option value="${v}"${v==pilihan?' selected':''}>${n}</option>`;
 const milik=data.map((g,i)=>opsi('g:'+g.id,`Permainan ${i+1} · ${new Date(g.tanggal).toLocaleDateString('id-ID',{day:'numeric',month:'short'})} · akurasi ${g.akurasi}%`)).slice(-10).reverse().join('');
 return `<select id="sumber" aria-label="Pilih permainan atau pembukaan">${milik?`<optgroup label="Permainan Anda">${milik}</optgroup>`:''}${[P,H,D].map(k=>`<optgroup label="${k}">${PUSTAKA.map((x,i)=>x[0]==k?opsi('o:'+i,x[1]):'').join('')}</optgroup>`).join('')}</select>
<div class="baris"><button data-geser="-1" aria-label="Langkah sebelumnya">←</button><div><div id="hitungan" aria-live="polite"></div><div class="timbang" title="Penilaian mesin: angka positif berarti Putih unggul"><div><i id="isiBar"></i></div><b id="angka">…</b></div></div><button data-geser="1" aria-label="Langkah selanjutnya">→</button></div>
<div class="aksi"><button id="hint">Petunjuk</button><button id="balasan">Balasan mesin</button><button id="batal">Batalkan</button><button id="khusus" class="utama"></button></div>
<div class="kartu" id="umpan" aria-live="polite"></div>`;
}
const orientasi=()=>sumberGame()?.warna||(PUSTAKA[+pilihan.slice(2)][0]==P?'w':'b');

// Penjelasan untuk posisi di garis utama
function teksUtama(h){
 const g=sumberGame(),j=h[posisi-1];
 if(!g){
  const [,nama,,ide,pakai,lawan]=PUSTAKA[+pilihan.slice(2)];
  if(!j)return `<b>${nama}</b><br>${ide} Tekan → untuk mulai.`;
  return `<b>${nomorLangkah(j.before)} ${j.san}</b><br>Langkah ini ${netral(alasan(j.before,j.from+j.to+(j.promotion||''))).replace(/keunggulannya baru.*$/,'menyiapkan langkah berikutnya.')}<br>${posisi==h.length?`<b>Cara memakai:</b> ${pakai}`:`<b>Ide:</b> ${ide}`}`;
 }
 if(!j)return '<b>Posisi awal</b><br>Tekan → untuk menelusuri, atau langsung coba langkah lain di papan.';
 const m=langkahSaya(g,h,posisi-1);
 if(!m)return `<b>Lawan: ${nomorLangkah(j.before)} ${j.san}</b><br>${ceritaLawan(j)}`;
 const k=kelas(m);
 return judul(k,`Anda: ${j.san}, ${KELAS[k][0]}`)+(m.rugi>=50
  ?`<b>Mengapa ${m.saran}?</b> Langkah ini ${alasan(m.fen,m.best)}<br><b>Kebiasaan:</b> ${solusi(m.tags)[0]}`
  :`${KELAS[k][2]} Pertahankan, lalu coba langkah lain untuk membandingkan.`);
}
function tampil(){
 const h=garisUtama();posisi=Math.max(0,Math.min(h.length,posisi));
 const cb=cabang.at(-1),j=cb||h[posisi-1],g=sumberGame(),m=g&&!cb&&!latih&&j?langkahSaya(g,h,posisi-1):null;
 game=new Chess(cb?cb.after:posisi?h[posisi-1].after:undefined);saya=orientasi();pilih=null;tingkat=0;
 tanda=j?{from:j.from,to:j.to,k:cb?cb.k:m?kelas(m):'lawan'}:null;skema=[];
 petunjuk=m?.rugi>=50?[m.best.slice(0,2),m.best.slice(2,4)]:[];gambar();
 $('hitungan').innerHTML=cb?`<b>${g?'Eksplorasi':'Lanjutan'}: ${cb.san}</b><br>${cabang.length} langkah dari ${g?'permainan':'garis teori'}`:`<b>${j?nomorLangkah(j.before)+' '+j.san:'Awal'}</b><br>${posisi} dari ${h.length}`;
 $('umpan').innerHTML=cb?cb.teks:latih?judul(kelas(latih),`Latihan: tadi Anda memainkan ${latih.san}`)+'Cari langkah yang lebih baik, lalu gerakkan di papan.':catatan||teksUtama(h);
 catatan='';
 if(!g&&!cb?.tunggu&&!game.isGameOver()&&game.turn()==saya){
  const t=!cb&&h[posisi];
  if(t)arahkan(t.san,game.fen(),t.from+t.to+(t.promotion||''),true);
 }
 if(!g&&game.isGameOver())$('umpan').insertAdjacentHTML('beforeend','<br><b>Permainan selesai.</b> Tekan Batalkan atau ← untuk mencoba lagi.');
 document.querySelector('[data-geser="-1"]').disabled=posisi==0&&!cb;
 document.querySelector('[data-geser="1"]').disabled=posisi==h.length;
 $('batal').disabled=!cb;$('balasan').disabled=$('hint').disabled=game.isGameOver();
 const salah=g?h.map((_,i)=>i+1).filter(i=>langkahSaya(g,h,i-1)?.rugi>=100):[];
 $('khusus').textContent=!g?'Teori':salah.includes(posisi)&&!cb&&!latih?'Latih ini':'Latih ▸';
 $('khusus').disabled=!!g&&!salah.length;
 ukurPosisi();
}
async function ukurPosisi(){
 const id=++versi,fen=game.fen(),giliran=game.turn();
 $('angka').textContent='…';
 try{
  const {skor}=await nilai(fen);
  if(id!=versi||tab!='analisis'||game.fen()!=fen)return;
  const putih=giliran=='w'?skor:-skor;
  $('isiBar').style.width=50+50*Math.tanh(putih/400)+'%';
  if(!sumberGame()&&!cabang.at(-1)?.tunggu&&!skema.length&&game.turn()==orientasi()&&!$('umpan').querySelector('.arahan')&&!game.isGameOver()){
   const {best}=await nilai(fen);
   if(id==versi&&game.fen()==fen&&best)arahkan(new Chess(fen).move(uci(best)).san,fen,best);
  }
  $('angka').textContent=Math.abs(putih)>=1000?(putih>0?'Putih menang':'Hitam menang'):(putih>0?'+':'')+(putih/100).toFixed(1);
 }catch{if(id==versi)$('angka').textContent='?'}
}
// Nilai langkah hasil eksplorasi dan beri masukan yang membangun
async function cobaLangkah(m){
 if(!sumberGame())return cobaBukaan(m);
 const sebelum=game.fen(),j=game.move({from:m.from,to:m.to,promotion:'q'}),drill=latih&&!cabang.length?latih:null;
 const c={from:j.from,to:j.to,san:j.san,after:game.fen(),k:'lawan',teks:`<b>${j.san}</b><br>Mesin sedang menilai…`};
 cabang.push(c);tampil();bunyi(j.san);
 try{
  const awal=await nilai(sebelum),akhir=await nilai(c.after);
  const saran=new Chess(sebelum).move(uci(awal.best));
  const rugi=j.san==saran.san?0:Math.max(0,awal.skor+akhir.skor);
  const k=kelas({fen:sebelum,san:j.san,saran:saran.san,tags:[],rugi});
  const isi=[],kuat=netral(alasan(sebelum,j.from+j.to+(j.promotion||'')));
  if(drill)isi.push(j.san==drill.saran?'<b>Tepat!</b> Anda menemukan langkah terbaik.':rugi<50?'<b>Perbaikan yang bagus.</b>':'<b>Belum pas.</b> Tekan Batalkan untuk mencoba lagi.');
  else if(rugi<50)isi.push('<b>Pilihan yang baik.</b>');
  if(!kuat.startsWith(LEMAH))isi.push(`<b>Kelebihan:</b> ${kuat}`);
  if(rugi>=50&&akhir.best){
   const balas=new Chess(c.after).move(uci(akhir.best)),mengapa=netral(alasan(c.after,akhir.best)).replaceAll(' lawan','');
   isi.push(`<b>Waspadai:</b> balasan ${balas.san}${mengapa.startsWith(LEMAH)?'.':', yang '+mengapa.replace(/\.$/,'').split(', ')[0]+'.'}`);
  }
  if(rugi>=20)isi.push(`<b>Bandingkan dengan ${saran.san}.</b>`);
  c.k=k;c.teks=judul(k,`${j.san}: ${KELAS[k][0]}`)+isi.join(' ');
 }catch(e){c.teks=`<b>${j.san}</b><br>${e.message}`}
 if(cabang.at(-1)===c&&tab=='analisis')tampil();
}
// Mode pembukaan: pemain terus bermain, mesin membalas dan mengarahkan
const singkat=(fen,u)=>{const t=netral(alasan(fen,u)).replace(/\.$/,'').split(', ')[0];return t.startsWith(LEMAH)?'melanjutkan rencana':t};
function arahkan(san,fen,u,teori){
 skema=[{...uci(u),k:'terbaik'}];gambar();
 $('umpan').insertAdjacentHTML('beforeend',`<div class="arahan"><b>Arahan${teori?' teori':''}: ${san}</b>, ${singkat(fen,u)}.</div>`);
}
async function cobaBukaan(m){
 const h=garisUtama(),sisi=orientasi(),sebelum=game.fen(),teori=cabang.length?null:h[posisi];
 const j=game.move({from:m.from,to:m.to,promotion:'q'}),sendiri=j.color==sisi;
 if(teori?.san==j.san){
  posisi++;
  const balas=sendiri&&h[posisi];if(balas)posisi++;
  bunyi(j.san,!sendiri);if(balas)setTimeout(()=>bunyi(balas.san,true),350);
  catatan=`<b>${j.san} sesuai teori.</b>${balas?` Lawan menjawab ${balas.san}.`:''}${posisi==h.length?' Garis teori selesai, lanjutkan permainan Anda.':''}`;
  return tampil();
 }
 const c={from:j.from,to:j.to,san:j.san,after:game.fen(),k:'lawan',teks:`<b>${j.san}</b><br>Mesin sedang menilai…`,tunggu:true};
 const id=++urutanNilai;menunggu=id;cabang.push(c);tampil();bunyi(j.san);
 try{
  const awal=await nilai(sebelum),akhir=await nilai(c.after);
  if(menunggu!=id)return;
  const saran=new Chess(sebelum).move(uci(awal.best));
  const k=kelas({fen:sebelum,san:j.san,saran:saran.san,tags:[],rugi:j.san==saran.san?0:Math.max(0,awal.skor+akhir.skor)});
  c.k=k;c.tunggu=false;
  c.teks=judul(k,`${j.san}: ${KELAS[k][0]}`)+(teori?`Keluar dari teori (teorinya ${teori.san}). Tidak apa, lanjutkan. `:'')+(k=='buku'||saran.san==j.san?'':`Lebih kuat tadi: ${saran.san}.`);
  if(sendiri&&akhir.best){
   const g=new Chess(c.after),b=g.move(uci(akhir.best));
   cabang.push({from:b.from,to:b.to,san:b.san,after:g.fen(),k:'lawan',teks:c.teks+`<br><b>Lawan membalas ${b.san}</b>.`});
   if(tab=='analisis')bunyi(b.san,true);
  }
 }catch(e){if(menunggu!=id)return;c.tunggu=false;c.teks=`<b>${j.san}</b><br>${e.message}`}
 menunggu=0;tampil();
}
function batalkan(){
 menunggu=0;cabang.pop();
 // Di mode pembukaan, batalkan sampai kembali ke giliran pemain
 if(!sumberGame())while(cabang.length&&cabang.at(-1).after.split(' ')[1]!=orientasi())cabang.pop();
 tampil();
}
async function mainkanBalasan(){
 const fen=game.fen(),id=versi;$('balasan').disabled=true;
 try{
  const {best}=await nilai(fen);
  if(id!=versi||tab!='analisis'||game.fen()!=fen||!best)return;
  const j=game.move(uci(best)),mengapa=netral(alasan(fen,best));
  cabang.push({from:j.from,to:j.to,san:j.san,after:game.fen(),k:'lawan',teks:`<b>Mesin memilih ${j.san}</b><br>${mengapa.startsWith(LEMAH)?'Keunggulannya baru terlihat beberapa langkah ke depan.':'Langkah ini '+mengapa} Sekarang giliran Anda mencoba jawabannya.`});
  tampil();bunyi(j.san,true);
 }catch(e){$('umpan').textContent=e.message}
}
async function beriPetunjuk(){
 const fen=game.fen();
 try{
  const {best}=await nilai(fen);
  if(tab!='analisis'||game.fen()!=fen||!best)return;
  const dari=best.slice(0,2),ke=best.slice(2,4),buah=NAMA[game.get(dari).type];
  petunjuk=++tingkat>1?[dari,ke]:[dari];pilih=null;gambar();
  $('umpan').innerHTML=tingkat>1?`<b>Petunjuk:</b> ${buah} ${dari} ke ${ke}. Langkah ini ${netral(alasan(fen,best))}`:`<b>Petunjuk:</b> perhatikan ${buah} di ${dari}. Tekan lagi untuk tujuannya.`;
 }catch(e){$('umpan').textContent=e.message}
}
function latihKe(k){
 const g=sumberGame(),h=riwayat(g);
 latih=langkahSaya(g,h,k-1);posisi=k-1;cabang=[];tampil();
}
function tombolKhusus(){
 const g=sumberGame();
 if(!g){
  const [,,,ide,pakai,lawan]=PUSTAKA[+pilihan.slice(2)];
  const isi=[['Ide',ide],['Cara memakai',pakai],['Cara melawan',lawan]][tingkat++%3];
  return $('umpan').innerHTML=`<b>${isi[0]}</b><br>${isi[1]}`;
 }
 const h=riwayat(g),salah=h.map((_,i)=>i+1).filter(i=>langkahSaya(g,h,i-1)?.rugi>=100);
 const k=$('khusus').textContent=='Latih ini'?posisi:salah.find(i=>i>(latih?posisi+1:posisi))||salah[0];
 if(k)latihKe(k);
}
function geser(d){
 menunggu=0;
 if(d<0&&cabang.length)cabang=[];else{cabang=[];posisi+=d}
 latih=null;tampil();
 const j=d>0&&garisUtama()[posisi-1];if(j)bunyi(j.san);
}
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

// Daftar pembukaan: [urutan langkah, nama, ide utama]; cocok terpanjang yang dipakai
const PEMBUKAAN=[
['e4','Pembukaan Bidak Raja','Rebut pusat dan buka jalan gajah serta menteri.'],
['d4','Pembukaan Bidak Menteri','Kuasai pusat dengan posisi yang kokoh.'],
['c4','English Opening','Kendalikan petak d5 dari sayap.'],
['Nf3','Reti / Zukertort','Kembangkan dulu, tentukan bidak pusat kemudian.'],
['e4 e5','Permainan Terbuka','Kembangkan perwira dengan cepat dan amankan raja.'],
['e4 e5 Nf3 Nc6 Bc4','Italian Game','Gajah mengincar f7. Siapkan rokade, lalu c3 dan d4.'],
['e4 e5 Nf3 Nc6 Bc4 Bc5','Giuoco Piano','Bangun pusat dengan c3 dan d3 atau d4.'],
['e4 e5 Nf3 Nc6 Bc4 Nf6','Two Knights Defense','Hitam menyerang e4. Putih bisa bertahan dengan d3.'],
['e4 e5 Nf3 Nc6 Bb5','Ruy Lopez','Tekan kuda penjaga pusat, lalu rokade.'],
['e4 e5 Nf3 Nc6 d4','Scotch Game','Buka pusat lebih awal.'],
['e4 e5 Nf3 Nc6 Nc3 Nf6','Four Knights Game','Pengembangan seimbang dan aman.'],
['e4 e5 Nf3 Nf6','Petrov Defense','Hitam membalas dengan menyerang e4.'],
['e4 e5 Nf3 d6','Philidor Defense','Kokoh tetapi agak sempit bagi Hitam.'],
['e4 e5 f4',"King's Gambit",'Putih mengorbankan bidak demi serangan; jaga raja Anda.'],
['e4 e5 Nc3','Vienna Game','Kembangkan kuda dan siapkan f4.'],
['e4 c5','Sicilian Defense','Hitam melawan d4 dari sayap; permainan tajam.'],
['e4 e6','French Defense','Hitam menyiapkan d5 dan menyerang pusat dengan c5.'],
['e4 c6','Caro-Kann Defense','Hitam menyiapkan d5 dengan struktur kuat.'],
['e4 d5','Scandinavian Defense','Hitam langsung menantang e4.'],
['e4 d6','Pirc Defense','Hitam membiarkan pusat Putih, lalu menyerangnya.'],
['e4 g6','Modern Defense','Gajah hitam ke g7 menekan diagonal panjang.'],
['e4 Nf6',"Alekhine's Defense",'Hitam memancing bidak pusat maju.'],
['d4 d5 c4',"Queen's Gambit",'Ajak Hitam melepas pusat demi c4.'],
['d4 d5 c4 e6',"Queen's Gambit Declined",'Hitam mempertahankan d5 dengan kokoh.'],
['d4 d5 c4 dxc4',"Queen's Gambit Accepted",'Putih merebut pusat dan mengambil kembali bidak.'],
['d4 d5 c4 c6','Slav Defense','Hitam menjaga d5 tanpa mengurung gajah c8.'],
['d4 d5 Bf4','London System','Susunan mudah: Bf4, e3, Nf3, c3.'],
['d4 Nf6 Bf4','London System','Susunan mudah: Bf4, e3, Nf3, c3.'],
['d4 d5 Nf3 Nf6 Bf4','London System','Susunan mudah: Bf4, e3, Nf3, c3.'],
['d4 Nf6 c4 g6',"King's Indian / Grunfeld",'Hitam menyerang pusat dengan gajah di g7.'],
['d4 Nf6 c4 g6 Nc3 Bg7',"King's Indian Defense",'Hitam rokade, lalu menyerang dengan e5 atau c5.'],
['d4 Nf6 c4 g6 Nc3 d5','Grunfeld Defense','Hitam langsung menghantam pusat.'],
['d4 Nf6 c4 e6 Nc3 Bb4','Nimzo-Indian Defense','Hitam mengikat kuda c3 untuk mengontrol e4.'],
['d4 Nf6 c4 e6 Nf3 b6',"Queen's Indian Defense",'Hitam mengontrol e4 lewat gajah di b7.'],
['d4 f5','Dutch Defense','Hitam merebut e4, tetapi hati-hati dengan raja.']];
const infoBuka=document.createElement('div');
infoBuka.id='pembukaan';infoBuka.className='kartu';$('status').after(infoBuka);
function tampilPembukaan(){
 infoBuka.hidden=tab!='main';
 const l=game.history().join(' ')+' ';
 const o=PEMBUKAAN.filter(([u])=>l.startsWith(u+' ')).sort((a,b)=>b[0].length-a[0].length)[0];
 infoBuka.innerHTML=o?`<b>Pembukaan: ${o[1]}</b><br>${o[2]}`:l.trim()?'<b>Pembukaan: di luar daftar</b><br>Kembangkan perwira, kuasai pusat, dan amankan raja.':'<b>Pembukaan</b><br>Namanya muncul setelah langkah pertama.';
}

// Penilaian langkah: [nama, simbol, penjelasan]
const KELAS={
 brilian:['Brilian','!!','Pengorbanan perwira yang tetap merupakan pilihan sangat kuat.'],
 buku:['Buku','B','Langkah teori pembukaan.'],
 terbaik:['Terbaik','★','Sama dengan pilihan utama Stockfish.'],
 sangat:['Sangat bagus','!','Hampir sebaik pilihan utama.'],
 bagus:['Bagus','✓','Langkah yang sehat.'],
 akurat:['Kurang akurat','?!','Ada langkah yang jelas lebih baik.'],
 terlewat:['Terlewat','✕','Ada peluang skakmat atau kemenangan besar yang terlewat.'],
 salah:['Kesalahan','?','Posisi Anda memburuk cukup banyak.'],
 blunder:['Blunder','??','Kerugian besar, misalnya kehilangan buah atau permainan.']};
const kelas=m=>{
 if(m.buku||(m.fen&&adalahBuku(m.fen,m.san)))return'buku';
 if(m.brilian)return'brilian';
 if(m.san==m.saran)return'terbaik';
 if(m.tags.includes('mat')&&m.rugi<250)return'terlewat';
 return m.rugi<20?'sangat':m.rugi<50?'bagus':m.rugi<100?'akurat':m.rugi<250?'salah':'blunder';
};
const lencana=k=>`<i class="lencana k-${k}" aria-hidden="true">${KELAS[k][1]}</i>`;
let tanda=null,skema=[];

// Efek suara dibuat langsung dengan Web Audio, tanpa file tambahan
let audio,bisu=false;
try{bisu=localStorage.getItem('bisu')=='1'}catch{}
function siapkanAudio(){
 const A=window.AudioContext||window.webkitAudioContext;
 if(!A)return;
 audio||=new A();
 if(audio.state=='suspended')audio.resume();
}
for(const e of ['pointerdown','pointerup','click'])document.addEventListener(e,siapkanAudio);
document.addEventListener('keydown',siapkanAudio);
// Ketukan kayu: desis pendek yang disaring, ditambah badan nada rendah
function ketuk(t,nada=1,keras=1){
 const n=Math.floor(audio.sampleRate*.06),buf=audio.createBuffer(1,n,audio.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(n/7));
 const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
 s.buffer=buf;f.type='bandpass';f.frequency.value=1400*nada;f.Q.value=1.1;g.gain.value=1.3*keras;
 s.connect(f).connect(g).connect(audio.destination);s.start(t);
 nadaPendek(t,190*nada,.07,.45*keras,'sine');
}
function nadaPendek(t,hz,lama,keras,bentuk='triangle'){
 const o=audio.createOscillator(),g=audio.createGain();
 o.type=bentuk;o.frequency.value=hz;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(keras,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+lama);
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+lama+.02);
}
// Jenis suara dibaca dari notasi langkah
function bunyi(san,lawan){
 if(san.includes('#'))efekMat();
 if(bisu||!audio)return;
 const t=audio.currentTime+.01,dasar=lawan?.85:1;
 if(san.startsWith('O-O')){ketuk(t,dasar);ketuk(t+.12,dasar*1.15)}
 else if(san.includes('x')){ketuk(t,1.7,1.3);ketuk(t+.025,.8,1)}
 else ketuk(t,dasar);
 if(san.includes('='))[523,659,784].forEach((hz,i)=>nadaPendek(t+.08+i*.08,hz,.18,.22));
 if(san.includes('+')){nadaPendek(t+.05,880,.16,.28,'square');nadaPendek(t+.05,1320,.16,.1)}
 if(san.includes('#')){
  [392,311,262].forEach((hz,i)=>nadaPendek(t+.18+i*.16,hz,.35,.3));
  [131,196,262,330].forEach(hz=>nadaPendek(t+.7,hz,1.3,.18));
  ketuk(t+.7,.5,1.4);
 }
}
function efekMat(){
 document.querySelector('.skakmat')?.remove();
 setTimeout(()=>{
  const k=$('papan').getBoundingClientRect(),d=document.createElement('div');
  d.className='skakmat';d.setAttribute('role','alert');d.innerHTML='<b>SKAKMAT!</b>';
  Object.assign(d.style,{left:k.left+'px',top:k.top+'px',width:k.width+'px',height:k.height+'px'});
  document.body.append(d);setTimeout(()=>d.remove(),2200);
 },120);
}
function tombolSuara(){$('suara').textContent=bisu?'🔇':'🔊';$('suara').setAttribute('aria-pressed',!bisu)}
$('suara').onclick=()=>{bisu=!bisu;try{localStorage.setItem('bisu',bisu?'1':'0')}catch{}tombolSuara();if(!bisu){siapkanAudio();bunyi('e4')}};
tombolSuara();

function gambar(){
 tampilPembukaan();
 const f=[...'abcdefgh'],n=[...'87654321'];
 if(saya=='b'){f.reverse();n.reverse()}
 const bisa=pilih?game.moves({square:pilih,verbose:true}).map(m=>m.to):[];
 const akhir=game.history({verbose:true}).at(-1),jejak=akhir&&(tab=='duel'||akhir.color!=saya)?akhir:null;
 const skak=game.inCheck()?game.board().flat().find(x=>x?.type=='k'&&x.color==game.turn())?.square:null,mat=game.isCheckmate();
 $('papan').replaceChildren(...n.flatMap((r,i)=>f.map((k,j)=>{
  const sq=k+r,x=game.get(sq),b=document.createElement('button');
  b.className=[(i+j)%2?'g':'',x?x.color:'',sq==pilih?'pilih':'',bisa.includes(sq)?'bisa':'',sq==jejak?.from?'asal':'',sq==jejak?.to?'tujuan':'',petunjuk.includes(sq)?'petunjuk':'',sq==skak?(mat?'mat':'skak'):'',tanda?.from==sq||tanda?.to==sq?'jejakk k-'+tanda.k:''].join(' ');
  b.innerHTML=(x?`<svg viewBox="0 0 45 45">${G[x.type]}</svg>`:'')+(j?'':`<em>${r}</em>`)+(i==7?`<em class="h">${k}</em>`:'')+(tanda?.to==sq&&KELAS[tanda.k]?lencana(tanda.k):'');
  b.setAttribute('aria-label',sq);
  b.onclick=()=>klik(sq);
  return b;
 })));
 for(const t of [tanda,...skema])if(t)gambarTanda(f,n,t);
}
function gambarTanda(f,n,t){
 const titik=sq=>[f.indexOf(sq[0])+.5,n.indexOf(sq[1])+.5];
 const [x1,y1]=titik(t.from),[x2,y2]=titik(t.to);
 const s=Math.atan2(y2-y1,x2-x1),ujung=(r,d)=>`${x2-r*Math.cos(s+d)},${y2-r*Math.sin(s+d)}`;
 const panah=document.createElement('div');
 panah.className='panah k-'+t.k;
 panah.innerHTML=`<svg viewBox="0 0 8 8"><path d="M${x1} ${y1}L${ujung(.55,0)}"/><polygon points="${ujung(.25,0)} ${ujung(.65,.5)} ${ujung(.65,-.5)}"/></svg>`;
 $('papan').append(panah);
}
const status=t=>$('status').textContent=t;

async function klik(sq){
 if(tab=='duel')return klikDuel(sq);
 const eksplorasi=tab=='analisis';
 if(sibuk||game.isGameOver()||(tab!='main'&&!eksplorasi)||(eksplorasi&&menunggu))return;
 const m=pilih&&game.moves({square:pilih,verbose:true}).find(x=>x.to==sq);
 if(!m){pilih=game.get(sq)?.color==game.turn()&&(eksplorasi||game.turn()==saya)?sq:null;return gambar()}
 pilih=null;
 if(eksplorasi)return cobaLangkah(m);
 const j=game.move({from:m.from,to:m.to,promotion:'q'});gambar();bunyi(j.san);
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
  const j=game.move(uci(best));sibuk=false;gambar();if(tab=='main')bunyi(j.san,true);balas();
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
  const NILAI={p:1,n:3,b:3,r:5,q:9,k:0};
  const buku=adalahBuku(m.before,m.san);
  const brilian=rugi<20&&'nbrq'.includes(m.piece)&&balasan?.slice(2,4)==m.to&&NILAI[m.piece]-(NILAI[m.captured]||0)>=2;
  const data1={no:ke,san:m.san,rugi,tags,fen:m.before,best,saran:saran.san,buku,brilian};
  moves.push({...data1,label:KELAS[kelas(data1)][0]});
 });
 const akurasi=Math.round(moves.reduce((a,m)=>a+100*Math.exp(-m.rugi/200),0)/moves.length);
 const g={id:crypto.randomUUID(),tanggal:new Date().toISOString(),pgn:game.pgn(),warna:saya,akurasi,moves};
 data.push(g);rapikan();simpanLokal();tersimpan=true;sibuk=false;
 sinkron();pilihan='g:'+g.id;posisi=1;buka('analisis');
}

const kartu=h=>`<div class="kartu">${h}</div>`;
// 2 Pemain: bergantian di satu perangkat, dianalisis lengkap di akhir
const duel={g:new Chess(),nama:['',''],akhir:null,hasil:null,id:0,proses:'',galat:'',ke:0};
try{
 const s=JSON.parse(localStorage.getItem('duel'));
 if(s){if(s.pgn)duel.g.loadPgn(s.pgn);Object.assign(duel,{nama:s.nama,akhir:s.akhir,hasil:s.hasil})}
}catch{}
const simpanDuel=()=>{try{localStorage.setItem('duel',JSON.stringify({pgn:duel.g.pgn(),nama:duel.nama,akhir:duel.akhir,hasil:duel.hasil}))}catch{}};
const aman=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const sisiNama=w=>w=='w'?'Putih':'Hitam';
const pemain=w=>aman(duel.nama[w=='w'?0:1].trim())||sisiNama(w);
function namaPembukaan(g){
 const l=g.history().join(' ')+' ';
 return PEMBUKAAN.filter(([u])=>l.startsWith(u+' ')).sort((x,y)=>y[0].length-x[0].length)[0]?.[1]||'Di luar daftar';
}
function akhirAlami(){
 const g=duel.g;
 if(g.isCheckmate()){const w=g.turn()=='w'?'b':'w';return{menang:w,alasan:'skakmat'}}
 if(!g.isGameOver())return null;
 return{menang:null,alasan:g.isStalemate()?'pat':g.isInsufficientMaterial()?'buah tidak cukup untuk mat':g.isThreefoldRepetition()?'posisi berulang tiga kali':'aturan 50 langkah'};
}
const teksAkhir=()=>duel.akhir.menang?`${pemain(duel.akhir.menang)} menang (${duel.akhir.alasan})`:`Remis (${duel.akhir.alasan})`;
function klikDuel(sq){
 const g=duel.g;
 if(duel.akhir)return;
 const m=pilih&&g.moves({square:pilih,verbose:true}).find(x=>x.to==sq);
 if(!m){pilih=g.get(sq)?.color==g.turn()?sq:null;return gambar()}
 pilih=null;
 const j=g.move({from:m.from,to:m.to,promotion:'q'});
 duel.akhir=akhirAlami();simpanDuel();gambar();bunyi(j.san,j.color=='b');isiDuel();
 if(duel.akhir){const id=duel.id;setTimeout(()=>{if(id==duel.id)analisisDuel()},j.san.includes('#')?2300:600);}
}
async function analisisDuel(){
 if(duel.proses||duel.hasil||!duel.akhir)return;
 const id=duel.id,h=duel.g.history({verbose:true}),pos=[h[0].before,...h.map(m=>m.after)],ev=[];
 duel.galat='';
 try{
  for(const [i,fen] of pos.entries()){
   duel.proses=`Menganalisis posisi ${i+1} dari ${pos.length}…`;
   const el=$('prosesDuel');if(el&&tab=='duel')el.textContent=duel.proses;else if(tab=='duel')isiDuel();
   const c=new Chess(fen);
   ev.push(c.isGameOver()?{skor:c.isCheckmate()?-1000:0}:await mesin(fen,11));
   if(id!=duel.id)return;
  }
  const moves=h.map((m,i)=>{
   const best=ev[i].best,saran=new Chess(m.before).move(uci(best));
   const rugi=saran.san==m.san||m.san.includes('#')?0:Math.max(0,ev[i].skor+ev[i+1].skor);
   const balasan=ev[i+1].best,tags=[];
   if(rugi>=150){if(balasan&&balasan.slice(2,4)==m.to)tags.push('gantung');if(saran.captured)tags.push('makan')}
   if(ev[i].skor>=1000&&ev[i+1].skor>-1000&&!m.san.includes('#'))tags.push('mat');
   const buku=adalahBuku(m.before,m.san);
   const brilian=rugi<20&&'nbrq'.includes(m.piece)&&balasan?.slice(2,4)==m.to&&HARGA[m.piece]-(m.captured?HARGA[m.captured]:0)>=2;
   const d={san:m.san,from:m.from,to:m.to,warna:m.color,fen:m.before,after:m.after,best,saran:saran.san,tags,buku,brilian,rugi:buku?0:rugi};
   const berat=[...m.before.split(' ')[0]].reduce((s,x)=>s+('nbrq'.includes(x.toLowerCase())?HARGA[x.toLowerCase()]:0),0);
   return{...d,k:kelas(d),fase:berat<=13?2:+m.before.split(' ')[5]<=10?0:1};
  });
  // Nilai dari sudut Putih untuk grafik
  const nilaiPutih=ev.map((e,i)=>(pos[i].split(' ')[1]=='w'?e.skor:-e.skor)/100);
  duel.hasil={moves,nilai:nilaiPutih};duel.ke=0;duel.proses='';simpanDuel();
 }catch(e){if(id!=duel.id)return;duel.proses='';duel.galat=e.message}
 if(tab=='duel')tampilDuel();
}
const akurasiDari=l=>l.length?Math.round(l.reduce((s,m)=>s+100*Math.exp(-m.rugi/200),0)/l.length):null;
const persen=v=>v===null?'–':v+'%';
function saranPemain(w){
 const l=duel.hasil.moves.filter(m=>m.warna==w),isi=[];
 const fase=['pembukaan','babak tengah','babak akhir'].map((n,i)=>[n,akurasiDari(l.filter(m=>m.fase==i))]).filter(x=>x[1]!==null).sort((x,y)=>x[1]-y[1]);
 if(fase.length>1&&fase[0][1]<fase.at(-1)[1])isi.push(`Paling lemah di ${fase[0][0]} (${fase[0][1]}%), paling kuat di ${fase.at(-1)[0]} (${fase.at(-1)[1]}%).`);
 const n={};l.forEach(m=>m.tags.forEach(t=>n[t]=(n[t]||0)+1));
 const utama=Object.entries(n).sort((x,y)=>y[1]-x[1])[0];
 if(utama)isi.push(`${TAG[utama[0]][1]} (${utama[1]} kali). ${SOLUSI[utama[0]][0]}`);
 else{
  const b=l.filter(m=>m.rugi>=100).sort((x,y)=>y.rugi-x.rugi)[0];
  isi.push(b?`Kesalahan terbesar: ${nomorLangkah(b.fen)} ${b.san}, seharusnya ${b.saran}. ${UMUM[0]}`:'Tidak ada kesalahan besar. Pertahankan.');
 }
 return isi.join(' ');
}
function laporanHtml(){
 const {moves}=duel.hasil,milik=w=>moves.filter(m=>m.warna==w);
 const baris=(n,a,b)=>`<tr><th scope="row">${n}</th><td>${a}</td><td>${b}</td></tr>`;
 const jml=(w,k)=>milik(w).filter(m=>m.k==k).length;
 const fase=(w,i)=>persen(akurasiDari(milik(w).filter(m=>m.fase==i)));
 const nomor=m=>nomorLangkah(m.fen);
 const kunci=moves.map((m,i)=>({...m,i})).filter(m=>m.rugi>=100).sort((x,y)=>y.rugi-x.rugi).slice(0,5).sort((x,y)=>x.i-y.i);
 const tombol=(m,i)=>m?`<button data-ke="${i+1}">${lencana(m.k)}<span>${m.san}</span></button>`:'<span></span>';
 let pasang='';
 for(let i=0;i<moves.length;i+=2)pasang+=`<li><em>${i/2+1}.</em>${tombol(moves[i],i)}${tombol(moves[i+1],i+1)}</li>`;
 return `<div class="kartu"><b>${teksAkhir()}</b><br>Pembukaan: ${namaPembukaan(duel.g)} · ${moves.length} langkah</div>
<div class="baris"><button data-geserduel="-1" aria-label="Langkah sebelumnya">←</button><div id="hitungDuel" aria-live="polite"></div><button data-geserduel="1" aria-label="Langkah selanjutnya">→</button></div>
<div class="kartu" id="umpanDuel" aria-live="polite"></div>
<div class="riwayat banding"><table><caption>Perbandingan pemain</caption><thead><tr><th></th><th>${pemain('w')}</th><th>${pemain('b')}</th></tr></thead><tbody>
${baris('Akurasi',`<b>${persen(akurasiDari(milik('w')))}</b>`,`<b>${persen(akurasiDari(milik('b')))}</b>`)}
${['Pembukaan','Babak tengah','Babak akhir'].map((n,i)=>baris(n,fase('w',i),fase('b',i))).join('')}
${Object.keys(KELAS).map(k=>baris(lencana(k)+' '+KELAS[k][0],jml('w',k),jml('b',k))).join('')}</tbody></table></div>
<div class="kotak"><b>Grafik keunggulan</b> <small>di atas 0 = Putih unggul</small><canvas id="grafikDuel" aria-label="Grafik keunggulan per langkah"></canvas></div>
<div class="kotak"><b>Momen penentu</b>${kunci.map(m=>`<button class="momen" data-ke="${m.i+1}">${lencana(m.k)}<span><b>${nomor(m)} ${m.san}</b> (${pemain(m.warna)}), lebih baik ${m.saran}</span></button>`).join('')||'<p>Tidak ada kesalahan besar dalam permainan ini.</p>'}</div>
${['w','b'].map(w=>`<div class="kartu"><b>Saran untuk ${pemain(w)}</b><br>${saranPemain(w)}</div>`).join('')}
<div class="kotak"><b>Semua langkah</b><ol class="langkah">${pasang}</ol></div>
<button data-duel="baru" class="lebar utama">Permainan baru</button>`;
}
function langkahDuel(ke,suara){
 const {moves,nilai:v}=duel.hasil;
 duel.ke=Math.max(0,Math.min(moves.length,ke));
 const m=moves[duel.ke-1];
 game=new Chess(m?m.after:moves[0].fen);saya='w';pilih=null;petunjuk=[];
 tanda=m?{from:m.from,to:m.to,k:m.k}:null;
 skema=m&&m.rugi>=50?[{...uci(m.best),k:'terbaik'}]:[];
 gambar();if(suara&&m)bunyi(m.san,m.warna=='b');
 const nv=v[duel.ke],teks=Math.abs(nv)>=10?(nv>0?'Putih menang':'Hitam menang'):(nv>0?'+':'')+nv.toFixed(1);
 $('hitungDuel').innerHTML=`<b>${m?nomorLangkah(m.fen)+' '+m.san:'Awal'}</b><br>${duel.ke} dari ${moves.length} · ${teks}`;
 $('umpanDuel').innerHTML=m?judul(m.k,`${pemain(m.warna)}: ${m.san}, ${KELAS[m.k][0]}`)+(m.rugi>=50?`<b>Lebih baik ${m.saran}:</b> ${netral(alasan(m.fen,m.best))}`:KELAS[m.k][2]):'Tekan → untuk meninjau permainan langkah demi langkah.';
 document.querySelector('[data-geserduel="-1"]').disabled=duel.ke==0;
 document.querySelector('[data-geserduel="1"]').disabled=duel.ke==moves.length;
}
// Papan nama di kedua sisi meja: Hitam di atas, Putih di bawah
const plat={};
for(const [w,posisiPlat] of [['b','beforebegin'],['w','afterend']]){
 const d=document.createElement('div');
 d.className='plat '+w;d.hidden=true;
 d.innerHTML=`<i></i><input data-nama="${w=='w'?0:1}" maxlength="20" placeholder="${sisiNama(w)}" aria-label="Nama pemain ${sisiNama(w)}"><span class="rampas"></span><b></b>`;
 d.querySelector('input').oninput=e=>{duel.nama[w=='w'?0:1]=e.target.value;simpanDuel();isiDuel()};
 $('papan').insertAdjacentElement(posisiPlat,d);plat[w]=d;
}
function isiPlat(){
 const g=duel.g,h=g.history({verbose:true});
 const poin=w=>h.filter(m=>m.color==w&&m.captured).reduce((s,m)=>s+HARGA[m.captured],0);
 for(const w of ['w','b']){
  const d=plat[w],input=d.querySelector('input'),nilaiNama=duel.nama[w=='w'?0:1],giliran=!duel.akhir&&g.turn()==w;
  if(document.activeElement!=input)input.value=nilaiNama;
  const lawan=w=='w'?'b':'w',selisih=poin(w)-poin(lawan);
  d.querySelector('.rampas').innerHTML=h.filter(m=>m.color==w&&m.captured).sort((x,y)=>HARGA[x.captured]-HARGA[y.captured]).map(m=>`<span class="${lawan}"><svg viewBox="0 0 45 45">${G[m.captured]}</svg></span>`).join('')+(selisih>0?`<small>+${selisih}</small>`:'');
  d.classList.toggle('jalan',giliran);
  d.querySelector('b').textContent=giliran?(g.inCheck()?'Skak!':'Giliran'):duel.akhir?.menang==w?'Menang':'';
 }
}
// Tata letak meja dipakai selama bermain; laporan memakai tata letak biasa
function aturMeja(){
 const meja=tab=='duel'&&!duel.hasil;
 document.body.classList.toggle('meja',meja);
 plat.w.hidden=plat.b.hidden=!meja;
}
function isiDuel(){
 if(tab!='duel'||duel.hasil)return;
 aturMeja();isiPlat();
 const h=duel.g.history();
 let daftarLangkah='';
 for(let i=0;i<h.length;i+=2)daftarLangkah+=`${i/2+1}. ${h[i]} ${h[i+1]||''}  `;
 $('isi').innerHTML=`${duel.akhir?`<div class="giliran" aria-live="polite"><b>${teksAkhir()}</b></div><div class="kartu" id="prosesDuel">${duel.proses||aman(duel.galat)||'Menyiapkan analisis…'}</div>${duel.galat?'<button data-duel="ulang" class="lebar utama">Coba analisis lagi</button>':''}<button data-duel="baru" class="lebar">Permainan baru</button>`
:`<div class="aksi"><button data-duel="batal"${h.length?'':' disabled'}>Batalkan</button><button data-duel="remis"${h.length?'':' disabled'}>Remis</button><button data-duel="serah"${h.length?'':' disabled'}>Menyerah</button><button data-duel="baru">Baru</button></div>`}
<div class="catatan">${daftarLangkah||'Putih jalan lebih dulu. Analisis muncul setelah permainan berakhir.'}</div>`;
 const c=$('isi').querySelector('.catatan');c.scrollLeft=c.scrollWidth;
}
function tampilDuel(){
 if(!duel.hasil){game=duel.g;saya='w';tanda=null;skema=[];petunjuk=[];gambar();isiDuel();if(duel.akhir&&!duel.proses)analisisDuel();return}
 chart?.destroy();aturMeja();
 $('isi').innerHTML=laporanHtml();
 const sumbu={ticks:{color:'#c3c7ce'},grid:{color:'#ffffff14'}};
 chart=new Chart($('grafikDuel'),{type:'line',data:{labels:duel.hasil.nilai.map((_,i)=>i),datasets:[{data:duel.hasil.nilai,borderColor:'#f3f4f6',borderWidth:2,pointRadius:0,pointHitRadius:12,tension:.2,fill:{target:'origin',above:'#f3f4f655',below:'#00000099'}}]},
  options:{aspectRatio:2,plugins:{legend:{display:false}},onClick:(e,x)=>{if(x.length){langkahDuel(x[0].index);$('isi').closest('section').scrollTop=0}},scales:{x:{...sumbu,ticks:{color:'#c3c7ce',maxTicksLimit:8}},y:{...sumbu,min:-10,max:10}}}});
 langkahDuel(duel.ke);
}
function aksiDuel(b){
 const a=b.dataset.duel,g=duel.g,ada=g.history().length;
 // Tombol yang mengakhiri permainan perlu ditekan dua kali
 if(['remis','serah','baru'].includes(a)&&ada&&!duel.akhir&&!b.dataset.yakin){b.dataset.yakin=1;const lama=b.textContent;b.textContent='Yakin?';setTimeout(()=>{delete b.dataset.yakin;b.textContent=lama},2500);return}
 if(a=='baru'){duel.id++;Object.assign(duel,{g:new Chess(),akhir:null,hasil:null,proses:'',galat:'',ke:0});chart?.destroy();pilih=null}
 if(a=='batal'){g.undo();pilih=null}
 if(a=='remis')duel.akhir={menang:null,alasan:'disepakati'};
 if(a=='serah')duel.akhir={menang:g.turn()=='w'?'b':'w',alasan:`${sisiNama(g.turn())} menyerah`};
 simpanDuel();tampilDuel();
 $('isi').closest('section').scrollTop=0;
}

function buka(t){
 if(sibuk&&t!='main')return;
 if(tab=='main'&&t!='main')buka.simpan=game;
 if(t=='main'&&tab!='main'){game=buka.simpan;saya=buka.sisi}
 if(tab=='main')buka.sisi=saya;
 tab=t;aturMeja();soal=null;pilih=null;petunjuk=[];tanda=null;skema=[];cabang=[];latih=null;menunggu=0;document.body.dataset.tab=t;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('aktif',b.dataset.t==t));
 $('kontrol').hidden=t!='main';
 $('papan').hidden=!['main','analisis','kebiasaan','duel'].includes(t);
 $('grafik').hidden=t!='progres';
 const isi=$('isi'),g=data.at(-1),kosong=kartu('Selesaikan satu permainan untuk mengisi bagian ini.');
 let html='';status('');
 if(t=='analisis')html=studioHtml();
 if(t=='kebiasaan')html=skemaHtml();
 chart?.destroy();
 if(t=='progres'){
  const jml=(g,l)=>g.moves.filter(m=>m.label==l).length;
  const rata=data.length&&Math.round(data.reduce((s,g)=>s+g.akurasi,0)/data.length);
  const stat=(n,l)=>`<div><b>${n}</b><span>${l}</span></div>`;
  html=data.length?`<div class="stat">${stat(data.length,'Permainan')}${stat(rata+'%','Rata-rata akurasi')}${stat(Math.max(...data.map(g=>g.akurasi))+'%','Akurasi terbaik')}${stat((data.reduce((s,g)=>s+jml(g,'Blunder'),0)/data.length).toFixed(1),'Blunder per permainan')}</div>
  <div class="riwayat"><table><caption>Riwayat permainan</caption><thead><tr><th>Tanggal</th><th>Warna</th><th>Akurasi</th><th>Kesalahan</th><th>Blunder</th></tr></thead><tbody>${data.slice(-20).reverse().map(g=>`<tr><td>${new Date(g.tanggal).toLocaleDateString('id-ID',{day:'numeric',month:'short'})}</td><td>${g.warna=='w'?'Putih':'Hitam'}</td><td class="${g.akurasi>=70?'baik':g.akurasi<50?'buruk':''}">${g.akurasi}%</td><td>${jml(g,'Kesalahan')}</td><td>${jml(g,'Blunder')}</td></tr>`).join('')}</tbody></table></div>`:kosong;
  $('grafik').hidden=!data.length;
  if(data.length){
   const sumbu={ticks:{color:'#c3c7ce'},grid:{color:'#ffffff14'}};
   chart=new Chart($('grafik'),{data:{labels:data.map((g,i)=>i+1),datasets:[
    {type:'line',label:'Akurasi (%)',data:data.map(g=>g.akurasi),borderColor:'#4ade80',backgroundColor:'#4ade8026',fill:true,tension:.3,pointRadius:3,yAxisID:'y'},
    {type:'bar',label:'Blunder',data:data.map(g=>jml(g,'Blunder')),backgroundColor:'#f87171b3',borderRadius:4,maxBarThickness:24,yAxisID:'y1'}]},
    options:{aspectRatio:1.4,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',labels:{color:'#fff',usePointStyle:true}}},
     scales:{x:{...sumbu,title:{display:true,text:'Permainan ke-',color:'#c3c7ce'}},y:{...sumbu,min:0,max:100},y1:{...sumbu,position:'right',beginAtZero:true,ticks:{color:'#c3c7ce',precision:0},grid:{display:false}}}}});
  }
 }
 isi.innerHTML=html;
 if(t=='main'){gambar();balas()}else if(t=='duel')tampilDuel();else{
  game=new Chess();saya='w';gambar();
  if(t=='analisis')tampil();
  if(t=='kebiasaan')tampilSkema();
 }
}
$('isi').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const id=b.id;
 if(b.dataset.geser)geser(+b.dataset.geser);
 if(b.dataset.jenis){jenis=b.dataset.jenis;kartuKe=0;tampilSkema()}
 if(b.dataset.kartu){kartuKe+=+b.dataset.kartu;tampilSkema()}
 if(id=='latihSkema'){
  const {gid,fen}=buka.latih,g=data.find(x=>x.id==gid);
  pilihan='g:'+gid;buka('analisis');latihKe(riwayat(g).findIndex(x=>x.before==fen)+1);
 }
 if(b.dataset.duel)aksiDuel(b);
 if(b.dataset.geserduel)langkahDuel(duel.ke+ +b.dataset.geserduel,+b.dataset.geserduel>0);
 if(b.dataset.ke){langkahDuel(+b.dataset.ke,true);$('isi').closest('section').scrollTop=0}
 if(id=='hint')beriPetunjuk();
 if(id=='balasan')mainkanBalasan();
 if(id=='batal')batalkan();
 if(id=='khusus')tombolKhusus();
};
$('isi').onchange=e=>{if(e.target.id=='sumber'){menunggu=0;pilihan=e.target.value;posisi=pilihan[0]=='g'||orientasi()=='b'?1:0;cabang=[];latih=null;tampil()}};
document.addEventListener('keydown',e=>{
 const d=e.key=='ArrowLeft'?-1:e.key=='ArrowRight'?1:0;
 if(d&&tab=='analisis'&&!$('auth').open&&e.target.id!='sumber'){e.preventDefault();geser(d)}
 if(d&&tab=='duel'&&duel.hasil&&!$('auth').open){e.preventDefault();langkahDuel(duel.ke+d,d>0)}
 if(d&&tab=='kebiasaan'&&!$('auth').open){e.preventDefault();kartuKe+=d;tampilSkema()}
});
function baru(){tanda=null;nomor++;game=new Chess();saya='w';sibuk=false;tersimpan=false;pilih=null;gambar();status('Giliran Anda.')}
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

  rapikan();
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
rapikan();
buka('main');
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
