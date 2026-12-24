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
let data=[],petunjuk=[],tingkatHint=0;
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
function mulaiSoal(s){
 soal=s;tingkatHint=0;petunjuk=[];tanda=null;dinilai=false;pilih=null;game=new Chess(s.fen);saya=s.warna;gambar();
 status(`Cari langkah terbaik untuk ${s.warna=='w'?'Putih':'Hitam'}.`);
 const k=kelas(s),n=(buka.soal||[]).findIndex(x=>x.fen==s.fen&&x.san==s.san);
 if(n>=0)urut=n;
 $('bantuan').hidden=false;$('jawab').textContent='';
 $('asal').innerHTML=`${lencana(k)}<span><b>Soal ${urut+1} dari ${buka.soal.length}</b><br>Di permainan, Anda memainkan ${s.san} (${KELAS[k][0]}).</span>`;
 $('keanalisis').hidden=s.gid!=data.at(-1)?.id;
}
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
let subLatih='soal',garis=0,ply=0;
function pelajari(i){
 ply=i;const [,,urut,ide,pakai,tangkal]=PUSTAKA[garis],langkah=urut.split(' ');
 game=new Chess();let j=null,fen='';
 for(const s of langkah.slice(0,ply)){fen=game.fen();j=game.move(s)}
 saya=PUSTAKA[garis][0]==P?'w':'b';tanda=j?{from:j.from,to:j.to,k:'lawan'}:null;gambar();
 const no=x=>x%2?'':`${x/2+1}.`;
 const cerita=j?`${j.color=='w'?'Putih':'Hitam'} memainkan <b>${j.san}</b>. Langkah ini ${alasan(fen,j.from+j.to+(j.promotion||'')).replaceAll(' Anda','').replace('keunggulannya baru terlihat beberapa langkah ke depan menurut hitungan Stockfish.','menyiapkan langkah berikutnya dalam garis utama.')}`:'Tekan → untuk mulai mempelajari langkahnya.';
 $('cerita').innerHTML=cerita;
 $('urutan').innerHTML=langkah.map((s,x)=>`<span class="${x==ply-1?'kini':''}">${no(x)}${s}</span>`).join(' ');
 $('teori').innerHTML=`<b>Ide</b><br>${ide}<br><b>Cara memakai</b><br>${pakai}<br><b>Cara melawan</b><br>${tangkal}`;
 document.querySelector('[data-maju="-1"]').disabled=ply==0;
 document.querySelector('[data-maju="1"]').disabled=ply==langkah.length;
 $('hitung').textContent=`Langkah ${ply} dari ${langkah.length}`;
}
const pustakaHtml=()=>`<select id="garis" aria-label="Pilih pembukaan atau pertahanan">${[P,H,D].map(k=>`<optgroup label="${k}">${PUSTAKA.map((x,i)=>x[0]==k?`<option value="${i}"${i==garis?' selected':''}>${x[1]}</option>`:'').join('')}</optgroup>`).join('')}</select>
<div class="navigasi"><button data-maju="-1" aria-label="Langkah sebelumnya">←</button><span id="hitung"></span><button data-maju="1" aria-label="Langkah selanjutnya">→</button></div>
<div class="kartu" id="cerita" aria-live="polite"></div><div class="kartu urutan" id="urutan"></div><div class="kartu" id="teori"></div>`;
const pilihanLatih=()=>`<div class="geser pilihan">${[['soal','Soal latihan'],['pustaka','Pembukaan & pertahanan']].map(([k,n])=>`<button data-sub="${k}" aria-pressed="${subLatih==k}">${n}</button>`).join('')}</div>`;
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
function pilihLangkah(i){
 const g=data.at(-1);if(!g)return;
 const h=riwayat(g);
 posisi=Math.max(0,Math.min(h.length-1,i));
 const jalan=h[posisi],milik=jalan.color==g.warna;
 const m=milik?g.moves[h.slice(0,posisi).filter(x=>x.color==g.warna).length]:null,k=m?kelas(m):'lawan';
 game=new Chess(jalan.before);game.move(jalan.san);
 saya=g.warna;tanda={from:jalan.from,to:jalan.to,k};
 petunjuk=m?.rugi>=50?[m.best.slice(0,2),m.best.slice(2,4)]:[];gambar();
 const nomor=jalan.before.split(' ')[5]+(jalan.color=='w'?'.':'...');
 $('detail').innerHTML=m
  ?`${lencana(k)}<span><b>Anda: ${nomor} ${jalan.san}, ${KELAS[k][0]}</b><br>${KELAS[k][2]}${m.rugi>=50?`<br><b>Mengapa ${m.saran}?</b> Langkah ini ${alasan(m.fen,m.best)}`:''}</span>`
  :`<span><b>Lawan: ${nomor} ${jalan.san}</b><br>${ceritaLawan(jalan)}</span>`;
 $('hitungan').innerHTML=`<b>${nomor} ${jalan.san}</b><br>${posisi+1} dari ${h.length} · akurasi ${g.akurasi}%`;
 document.querySelector('[data-geser="-1"]').disabled=posisi==0;
 document.querySelector('[data-geser="1"]').disabled=posisi==h.length-1;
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
const PANDUAN=[
['Early game (pembukaan)',['Putih pemula: coba Italian Game (1.e4 e5 2.Nf3 Nc6 3.Bc4) atau London System (d4, Bf4, e3, Nf3).','Hitam melawan 1.e4: jawab e5 atau c6 (Caro-Kann). Melawan 1.d4: jawab d5.','Kembangkan kuda dan gajah, lalu rokade. Hindari menggerakkan buah yang sama dua kali tanpa alasan.','Trik: jika menteri lawan ke h5 dan mengincar f7 (ancaman mat cepat), jaga e5 dulu dengan Nc6, lalu usir menteri dengan g6.']],
['Mid game (permainan tengah)',['Cari buah lawan yang tidak terjaga sebelum menyusun rencana.','Trik taktik: garpu (satu buah menyerang dua), pin (buah tidak bisa bergerak), dan skewer.','Aktifkan perwira terburuk Anda dan tempatkan benteng di lajur terbuka.','Jika unggul materi, tukar perwira agar lebih mudah menang.']],
['End game (permainan akhir)',['Aktifkan raja dan bawa ke pusat.','Dorong bidak bebas, dan letakkan benteng di belakang bidak tersebut.','Pelajari oposisi raja dan mat dengan menteri atau benteng.','Hati-hati pat: pastikan raja lawan masih punya langkah jika tidak diskak.']]];
const panduanHtml=()=>'<h2>Tips dan trik</h2>'+PANDUAN.map(([j,l],i)=>`<details class="kartu"${i?'':' open'}><summary><b>${j}</b></summary>${daftarHtml(l)}</details>`).join('');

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
let tanda=null,dinilai=false,urut=0,posisi=0;

function gambar(){
 tampilPembukaan();
 const f=[...'abcdefgh'],n=[...'87654321'];
 if(saya=='b'){f.reverse();n.reverse()}
 const bisa=pilih?game.moves({square:pilih,verbose:true}).map(m=>m.to):[];
 const akhir=game.history({verbose:true}).at(-1),jejak=akhir&&akhir.color!=saya?akhir:null;
 $('papan').replaceChildren(...n.flatMap((r,i)=>f.map((k,j)=>{
  const sq=k+r,x=game.get(sq),b=document.createElement('button');
  b.className=[(i+j)%2?'g':'',x?x.color:'',sq==pilih?'pilih':'',bisa.includes(sq)?'bisa':'',sq==jejak?.from?'asal':'',sq==jejak?.to?'tujuan':'',petunjuk.includes(sq)?'petunjuk':'',tanda?.from==sq||tanda?.to==sq?'jejakk k-'+tanda.k:''].join(' ');
  b.innerHTML=(x?`<svg viewBox="0 0 45 45">${G[x.type]}</svg>`:'')+(j?'':`<em>${r}</em>`)+(i==7?`<em class="h">${k}</em>`:'')+(tanda?.to==sq&&KELAS[tanda.k]?lencana(tanda.k):'');
  b.setAttribute('aria-label',sq);
  b.onclick=()=>klik(sq);
  return b;
 })));
 if(tanda)gambarTanda(f,n);
}
function gambarTanda(f,n){
 const titik=sq=>[f.indexOf(sq[0])+.5,n.indexOf(sq[1])+.5];
 const [x1,y1]=titik(tanda.from),[x2,y2]=titik(tanda.to);
 const s=Math.atan2(y2-y1,x2-x1),ujung=(r,d)=>`${x2-r*Math.cos(s+d)},${y2-r*Math.sin(s+d)}`;
 const panah=document.createElement('div');
 panah.className='panah k-'+tanda.k;
 panah.innerHTML=`<svg viewBox="0 0 8 8"><path d="M${x1} ${y1}L${ujung(.55,0)}"/><polygon points="${ujung(.25,0)} ${ujung(.65,.5)} ${ujung(.65,-.5)}"/></svg>`;
 $('papan').append(panah);
}
const status=t=>$('status').textContent=t;

async function klik(sq){
 if(sibuk||game.isGameOver()||(tab!='main'&&!soal))return;
 const m=pilih&&game.moves({square:pilih,verbose:true}).find(x=>x.to==sq);
 if(!m){pilih=game.get(sq)?.color==game.turn()&&game.turn()==saya?sq:null;return gambar()}
 pilih=null;
 if(soal){
  if(!dinilai)jawabSoal(m);
  return;
 }
 game.move({from:m.from,to:m.to,promotion:'q'});gambar();
 balas();
}
async function jawabSoal(m){
 const s=soal,benar=m.from+m.to==s.best.slice(0,4);
 const jalan=game.move({from:m.from,to:m.to,promotion:(benar&&s.best[4])||'q'});
 dinilai=true;petunjuk=[];tanda={from:m.from,to:m.to,k:benar?'terbaik':'akurat'};
 if(benar){soal=null;gambar();return status(`Benar! ${jalan.san} adalah langkah terbaik.`)}
 tanda=null;gambar();status(`Memeriksa ${jalan.san}…`);
 try{
  const awal=await mesin(s.fen,11);
  const akhir=game.isGameOver()?{skor:game.isCheckmate()?-1000:0}:await mesin(game.fen(),11);
  if(soal!==s||!dinilai)return;
  const k=kelas({fen:s.fen,san:jalan.san,saran:s.saran,tags:[],rugi:Math.max(0,awal.skor+akhir.skor)});
  tanda={from:m.from,to:m.to,k};gambar();status(`${jalan.san}: ${KELAS[k][0]}. Belum yang terbaik, tekan Coba lagi.`);
 }catch(e){if(soal===s)status('Belum tepat, tekan Coba lagi.')}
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
  const NILAI={p:1,n:3,b:3,r:5,q:9,k:0};
  const buku=adalahBuku(m.before,m.san);
  const brilian=rugi<20&&'nbrq'.includes(m.piece)&&balasan?.slice(2,4)==m.to&&NILAI[m.piece]-(NILAI[m.captured]||0)>=2;
  const data1={no:ke,san:m.san,rugi,tags,fen:m.before,best,saran:saran.san,buku,brilian};
  moves.push({...data1,label:KELAS[kelas(data1)][0]});
 });
 const akurasi=Math.round(moves.reduce((a,m)=>a+100*Math.exp(-m.rugi/200),0)/moves.length);
 const g={id:crypto.randomUUID(),tanggal:new Date().toISOString(),pgn:game.pgn(),warna:saya,akurasi,moves};
 data.push(g);rapikan();simpanLokal();tersimpan=true;sibuk=false;
 sinkron();buka('analisis');
}

const hitung=()=>{const n={};data.forEach(g=>g.moves.forEach(m=>m.tags.forEach(t=>n[t]=(n[t]||0)+1)));return Object.entries(n).sort((a,b)=>b[1]-a[1])};
const kartu=h=>`<div class="kartu">${h}</div>`;
function buka(t){
 if(sibuk&&t!='main')return;
 if(tab=='main'&&t!='main')buka.simpan=game;
 if(t=='main'&&tab!='main'){game=buka.simpan;saya=buka.sisi}
 if(tab=='main')buka.sisi=saya;
 tab=t;soal=null;pilih=null;petunjuk=[];tanda=null;dinilai=false;document.body.dataset.tab=t;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('aktif',b.dataset.t==t));
 $('kontrol').hidden=t!='main';
 $('papan').hidden=!['main','analisis','latihan'].includes(t);
 $('grafik').hidden=t!='progres';
 const isi=$('isi'),g=data.at(-1),kosong=kartu('Selesaikan satu permainan untuk mengisi bagian ini.');
 let html='';status('');
 if(t=='analisis'){
  html=g?`<div class="navigasi"><button data-geser="-1" aria-label="Langkah sebelumnya">←</button><span id="hitungan" aria-live="polite"></span><button data-geser="1" aria-label="Langkah selanjutnya">→</button></div><div id="detail" class="detail keterangan" aria-live="polite"></div>`:kosong;
 }
 if(t=='latihan'){
  const s=salahSemua();buka.soal=s;urut=0;
  if(s.length)html=`<div class="kartu" id="bantuan"><div id="asal" class="detail"></div><div class="geser"><button id="hint">Petunjuk</button><button id="tips">Tips</button><button id="ulang">Coba lagi</button><button id="soal" class="utama">Soal berikutnya</button></div><div id="jawab" aria-live="polite"></div><button id="keanalisis">Lihat di Game Analysis</button></div>`;
  else html=kartu('Belum ada soal. Soal dibuat otomatis dari kesalahan Anda.');
  html+=panduanHtml();
  html=pilihanLatih()+(subLatih=='pustaka'?pustakaHtml():html);
 }
 if(t=='kebiasaan'){
  const s=salahSemua().slice(0,10);buka.salah=s;
  html=hitung().map(([k,n])=>kartu(`<b class="${TAG[k][0]?'baik':'buruk'}">${TAG[k][1]}: ${n} kali</b>`+(SOLUSI[k]?`<br>Solusi:${daftarHtml(SOLUSI[k])}`:''))).join('')
   +(s.length?'<h2>Blunder dan kesalahan terbaru</h2>'+s.map((m,i)=>kartu(`<b class="buruk">${m.no}. ${m.san}: ${m.label}</b><br><b>Mengapa ${m.saran}?</b> Langkah ini ${alasan(m.fen,m.best)}<br><button data-latih="${i}">Latih posisi ini</button>`)).join(''):'')||kosong;
 }
 if(t=='pelatih'){
  const lemah=hitung().filter(([k])=>!TAG[k][0]).slice(0,3);
  const baru=data.slice(-5),rata=a=>Math.round(a.reduce((s,g)=>s+g.akurasi,0)/a.length);
  html=g?kartu(`Rata-rata akurasi ${baru.length} permainan terakhir: <b>${rata(baru)}%</b>`)+(lemah.map(([k],i)=>kartu(`<b>Prioritas ${i+1}: ${TAG[k][1]}</b><br>${TAG[k][2]}`)).join('')||kartu('Belum terlihat kelemahan berulang. Coba tingkat lawan yang lebih tinggi.')):kosong;
 }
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
 if(t=='main'){gambar();balas()}else{
  game=new Chess();saya='w';gambar();
  if(t=='analisis'&&g)pilihLangkah(0);
  if(t=='latihan'){if(subLatih=='pustaka')pelajari(0);else if(buka.soal.length)mulaiSoal(buka.soal[0])}
 }
}
$('isi').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const {geser,latih}=b.dataset,id=b.id;
 const latihSoal=s=>{subLatih='soal';buka('latihan');if(s)mulaiSoal(s)};
 if(b.dataset.sub){subLatih=b.dataset.sub;buka('latihan')}
 if(b.dataset.maju)pelajari(ply+ +b.dataset.maju);
 if(geser)pilihLangkah(posisi+ +geser);
 if(latih!==undefined)latihSoal(buka.salah[latih]);
 if(id=='soal')mulaiSoal(buka.soal[(urut+1)%buka.soal.length]);
 if(id=='ulang')mulaiSoal(buka.soal[urut]);
 if(id=='keanalisis'){const fen=buka.soal[urut].fen;buka('analisis');pilihLangkah(riwayat(data.at(-1)).findIndex(x=>x.before==fen))}
 if(id=='hint'&&soal&&!dinilai){
  const dari=soal.best.slice(0,2),ke=soal.best.slice(2,4),buah=NAMA[game.get(dari).type];
  tingkatHint++;petunjuk=tingkatHint>1?[dari,ke]:[dari];pilih=null;gambar();
  $('jawab').textContent=tingkatHint>1?`Jalankan ${buah} dari ${dari} ke ${ke}. Alasannya, langkah ini ${alasan(soal.fen,soal.best)}`:`Coba gerakkan ${buah} di ${dari}. Tekan lagi untuk melihat tujuannya.`;
 }
 if(id=='tips'&&soal)$('jawab').innerHTML=daftarHtml(solusi(soal.tags));
};
document.addEventListener('keydown',e=>{
 if(tab=='analisis'&&!$('auth').open&&(e.key=='ArrowLeft'||e.key=='ArrowRight')){e.preventDefault();pilihLangkah(posisi+(e.key=='ArrowLeft'?-1:1))}
 const d=e.key=='ArrowLeft'?-1:e.key=='ArrowRight'?1:0;
 if(d&&tab=='latihan'&&subLatih=='pustaka'&&!$('auth').open&&e.target.id!='garis'){e.preventDefault();pelajari(Math.max(0,Math.min(PUSTAKA[garis][2].split(' ').length,ply+d)))}
});
$('isi').onchange=e=>{if(e.target.id=='garis'){garis=+e.target.value;pelajari(0)}};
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
