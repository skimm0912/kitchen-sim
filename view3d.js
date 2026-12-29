/* Bếp 3D góc nhìn thứ nhất cho "Bếp mô phỏng 2D".
   Dùng chung toạ độ với bản đồ 2D: x = x bản đồ, z = y bản đồ, trục y hướng lên. 60 đơn vị ~ 1 mét.
   Trên sơ đồ phẳng 上層/下層 vẽ cạnh nhau; ở đây chúng là hai tầng kệ chồng lên nhau nên tủ mỏng hơn. */
{
const EYE=98, LOW=38, UPP=86, TALL=132, REACH=165, WALK=290;
// Vật cản trong 3D [x,y,w,h]
const SOLID3=[[139,149,375,82],[514,170,168,85],[139,365,100,160],[139,536,353,8],[484,536,8,221],[488,547,145,194],
  [28,569,272,486],[560,900,95,271],[906,323,429,80],[1335,305,173,205],[837,565,476,179],[837,823,278,113],
  [1182,849,149,78],[1397,691,111,212],[822,936,690,8],[682,100,890,223],[656,1171,915,80],[1571,320,40,900],[1222,750,16,16],[1413,522,16,16]];
const COL={white:0xf4efe2,psauce:0xc43a24,red:0xb52a1c,yolk:0xf0b52e,cream:0xfbf6ea,carbo:0xf3e6c0,foca:0xe2bd84,crust:0xecd3a2,cheese:0xf3d774,egg:0xf6efe0,
  msoup:0xb59a78,ssoup:0xd98a52,psoup:0xe8952c,garlic:0xf0e39c,sprout:0x7fae52,pepper:0x3b3531,powder:0xf3dc8e,mozz:0xfaf5e6,rape:0x5f9a3c,pesto:0x5c8a35,spicy:0xb8321e,
  saus:0xa8402c,mush:0xc9b094,bacon:0xc8685a,chick:0xe9c7a4,mentai:0xe8694e,tripe:0xd8c8b2,broc:0x4f8f3e,shrimp:0xf2a58c,clam:0xb9b2a6};
const TONE={cold:['#dbe7fb','#27489b',0x5f86dd],ice:['#d8eff1','#1f5a5e',0x4b9a9f],thaw:['#fbeac4','#5e430d',0xcf9a3b]};
let T,R,scene,cam,box,cb,ready=false,hits=[],doors=[],steam=[],trail=[],badges={},hands,glow,yaw=Math.PI,pitch=-.12,focus=null,target=null,items,lastFocus=0,lastTrail=0,bobT=0;
const keys={},ptrs=new Map(),stick={x:0,y:0,id:null};
const mats={};
const mat=(c,o={})=>{const k=c+JSON.stringify(o);return mats[k]=mats[k]||new T.MeshLambertMaterial({color:c,...o})};
let unit,cyl;
function bx(g,x,y,z,w,h,d,m){const b=new T.Mesh(unit,m);b.position.set(x+w/2,y+h/2,z+d/2);b.scale.set(w,h,d);g.add(b);return b}
function cy(g,x,y,z,r,h,m,r2=r){const b=new T.Mesh(r2===r?cyl:new T.CylinderGeometry(r2/r,1,1,20),m);b.position.set(x,y+h/2,z);b.scale.set(r,h,r);g.add(b);return b}

/* ---------- Chữ ---------- */
const FONT='"Noto Sans TC","Be Vietnam Pro",sans-serif';
function paint(c,a,b,bg,fg,line){
  const g=c.getContext('2d'),W=c.width,H=c.height;g.clearRect(0,0,W,H);g.fillStyle=bg;g.fillRect(0,0,W,H);
  if(line){g.strokeStyle=line;g.lineWidth=H*.06;g.strokeRect(g.lineWidth/2,g.lineWidth/2,W-g.lineWidth,H-g.lineWidth)}
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  const fit=(t,s,y)=>{g.font='700 '+s+'px '+FONT;const w=g.measureText(t).width;if(w>W*.9)g.font='700 '+s*W*.9/w+'px '+FONT;g.fillText(t,W/2,y)};
  if(b){fit(a,H*.5,H*.36);fit(b,H*.27,H*.77)}else fit(a,H*.62,H*.53);
}
const signs=[];let zhOnly=false,building=false; // 中文: bỏ dòng tiếng Việt trên biển
const words2=(a,b)=>zhOnly?[a.split(' · ')[0],'']:[a,b];
function sign(a,b,w,h,bg,fg,line,two){
  const c=document.createElement('canvas');c.width=Math.max(160,Math.min(512,Math.round(w*6)));c.height=Math.round(c.width*h/w);paint(c,...words2(a,b),bg,fg,line);
  const t=new T.CanvasTexture(c);if(building&&(b||a.includes(' · ')))signs.push([c,t,a,b,bg,fg,line]);t.anisotropy=4;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true}));m.userData={c,t};
  if(!two)return m;
  const g=new T.Group(),n=m.clone();n.rotation.y=Math.PI;m.position.z=.6;n.position.z=-.6;g.add(m,n);g.userData=m.userData;return g;
}
function tileTex(bg,line,nx,ny){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,128,128);g.strokeStyle=line;g.lineWidth=4;g.strokeRect(0,0,128,128);
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(nx,ny);t.anisotropy=4;return t}

/* ---------- Tủ và kệ ---------- */
function hit(o){hits.push(o);return o}
// Một tủ: gốc ở mép trái mặt trước, x chạy sang phải, z hướng ra người đứng xem
function cabinet({at,rot=0,len,depth,open,bays}){
  const g=new T.Group();g.position.set(at[0],0,at[1]);g.rotation.y=rot;scene.add(g);
  const body=mat(open?0xc9ced1:0xe7ebed),inn=mat(open?0xdfe3e5:0xf6f9fb);
  bx(g,0,0,-depth,len,TALL,4,inn);bx(g,0,0,-depth,3,TALL,depth,body);bx(g,len-3,0,-depth,3,TALL,depth,body);
  bx(g,0,0,-depth,len,14,depth,body);bx(g,0,TALL-3,-depth,len,3,depth,body);
  for(const y of [LOW,UPP])bx(g,3,y-4,-depth+4,len-6,4,depth-6,mat(0xaab3b8));
  for(const b of bays){const [x0,x1,name,vi,tone]=b,w=x1-x0,[bg,fg,edge]=TONE[tone];
    bx(g,x0,TALL,-8,w,20,8,mat(edge));const s=sign(name,vi,Math.min(w-6,110),18,bg,fg);s.position.set((x0+x1)/2,TALL+10,.8);g.add(s);
    if(x0>0)bx(g,x0-1.5,14,-depth,3,TALL-14,depth-1,body);
    [['上層','ngăn trên',UPP,'#ffffff','#22303a'],['下層','ngăn dưới',LOW,'#22303a','#ffffff']].forEach(([a,v,y,B,F])=>{const e=sign(a+' · '+v,'',64,9,B,F,'#22303a');e.position.set((x0+x1)/2,y-5,1);g.add(e)});
    if(!open){ // cửa kính trượt, tự mở khi lại gần
      const glass=new T.MeshLambertMaterial({color:0xbfe0ee,transparent:true,opacity:.2,depthWrite:false});
      const pr=[0,1].map(k=>{const d=new T.Group();const p=new T.Mesh(new T.PlaneGeometry(w/2-1,TALL-20),glass);d.add(p);
        const f=mat(0x8d999f);bx(d,-w/4,-(TALL-20)/2,-.6,w/2,2.5,1.4,f);bx(d,-w/4,(TALL-20)/2-2.5,-.6,w/2,2.5,1.4,f);bx(d,k?-w/4+1:w/4-3,-(TALL-20)/2,-.6,2,TALL-20,1.4,f);bx(d,k?-w/4+5:w/4-7,-14,0,2,28,3,mat(0x4a555b));
        d.position.set(x0+w/4+k*w/2,14+(TALL-20)/2,3+k*.2);d.userData={x:d.position.x,s:k?1:-1,w};g.add(d);return d});
      doors.push({pr,g,c:(x0+x1)/2,w,o:0})}
  }
  g.updateMatrixWorld(true);return g;
}
function put(g,x,upper,w,o){ // o = {id,i,zh,vi,col}
  const y=upper?UPP:LOW,d=34,h=19,b=new T.Group();b.position.set(x,y,-d/2-5);g.add(b);
  const steel=mat(0xb9c1c5);bx(b,-w/2,0,-d/2,w,h,d,steel);bx(b,-w/2+2,h-.5,-d/2+2,w-4,2,d-4,mat(o.col||0xcfc6b5));
  for(let k=0;k<5;k++){const q=new T.Mesh(unit,mat(o.col||0xcfc6b5));q.scale.set(w*.2,4,d*.2);q.position.set((k%3-1)*w*.27,h+1.5,(k>2?1:-1)*d*.18);q.rotation.y=k;b.add(q)}
  const s=sign(o.zh,o.vi,w-2,(w-2)*.5>h?h+1:Math.max(15,(w-2)*.52),'#fffdf8','#22303a','#8d999f');s.position.set(0,h/2+1,d/2+(upper?2.2:6));s.rotation.x=upper?0:-.35;b.add(s);
  const need=bx(b,-w/2-1.5,-1,-d/2,w+3,h+5,d+1,mat(0xd8321c,{transparent:true,opacity:.42,depthWrite:false}));need.visible=false;
  const H=new T.Mesh(unit,new T.MeshBasicMaterial({visible:false}));H.scale.set(w,h+14,d+6);H.position.y=h/2+2;b.add(H);
  b.updateMatrixWorld(true);const c=new T.Vector3(0,h/2,0).applyMatrix4(b.matrixWorld),n=new T.Vector3(0,0,1).transformDirection(b.matrixWorld);
  hit({id:o.id,i:o.i,name:o.zh,H,c,n,size:[w+3,h+8,d+3],rot:g.rotation.y,need,label:s,stand:[c.x+n.x*78,c.z+n.z*78]});
}
function row(g,x0,x1,upper,list){const n=list.length,s=(x1-x0-8)/n,w=Math.min(s-3,46);list.forEach((o,k)=>put(g,x0+4+s*(k+.5),upper,w,o))}
const it=(id,i)=>({id,i,zh:items[id].zh+(i!=null?' '+(i+1):''),vi:items[id].vi,col:COL[id]});
const other=(zh,vi,col,id='none')=>({id,zh,vi,col});

/* ---------- Khu bếp ---------- */
const steel=()=>mat(0xc3cacd),dark=()=>mat(0x343c41);
function counter(x,z,w,d,h=54,c=0xd9dee0){bx(scene,x+2,6,z+2,w-4,h-9,d-4,mat(c));bx(scene,x,h-3,z,w,3,d,mat(0xaeb7bb));bx(scene,x+5,0,z+5,w-10,6,d-10,dark())}
function station(id,x,z,w,d,h,name){const H=new T.Mesh(unit,new T.MeshBasicMaterial({visible:false}));H.scale.set(w,h,d);H.position.set(x+w/2,h/2,z+d/2);scene.add(H);H.updateMatrixWorld(true);
  hit({id,name,H,station:[x,z,w,d],c:new T.Vector3(x+w/2,60,z+d/2),size:[w+3,3,d+3],top:h})}
function hang(txt,sub,x,z,rot,bg,fg,w=96){const s=sign(txt,sub,w,sub?34:28,bg,fg,'#fffdf8',true);s.position.set(x,142,z);s.rotation.y=rot;scene.add(s);
  for(const k of [-.4,.4]){const p=cy(scene,x+Math.cos(rot)*w*k,152,z-Math.sin(rot)*w*k,.6,16,dark());p.castShadow=false}return s}
function pot(x,y,z,r,h,c,fill){cy(scene,x,y,z,r,h,mat(c));cy(scene,x,y+h-1,z,r*.9,1.6,mat(fill));bx(scene,x-r-4,y+h*.7,z-2,4,3,4,dark());bx(scene,x+r,y+h*.7,z-2,4,3,4,dark());
  for(let k=0;k<2;k++){const s=new T.Sprite(puff);s.position.set(x,y+h,z);s.userData={x,y:y+h,z,t:Math.random()+k*.5};scene.add(s);steam.push(s)}}
let puff;
function person(x,z,rot,apron){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);const w=mat(0xffffff),sk=mat(0xf0c9a5),dk=mat(0x22303a);
  bx(g,-8,0,-4,7,38,8,dk);bx(g,1,0,-4,7,38,8,dk);bx(g,-12,38,-7,24,36,14,w);bx(g,-10,30,6.5,20,36,1.5,mat(apron));
  for(const s of [-1,1]){const a=bx(g,s*15-3,46,-1,6,26,7,w);a.rotation.x=-.9;a.position.z+=7;const h=bx(g,s*13-3,46,16,6,6,7,sk);h.position.y=49}
  const h=new T.Mesh(new T.SphereGeometry(10,16,12),sk);h.position.y=86;g.add(h);cy(g,0,92,0,10,9,w);const t=new T.Mesh(new T.SphereGeometry(12.5,16,10),w);t.scale.y=.6;t.position.y=103;g.add(t);
  for(const s of [-1,1]){const e=new T.Mesh(new T.SphereGeometry(1.5,8,6),dk);e.position.set(s*3.6,87,9.2);g.add(e)}
  return g}
let folk=[];
function build(){
  const L=(x,z,w,d,c)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map:tileTex('#ddd6c8','#c3baa8',w/56,d/56)}));m.rotation.x=-Math.PI/2;m.position.set(x+w/2,0,z+d/2);scene.add(m);
    const u=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color:0xeef0ee}));u.rotation.x=Math.PI/2;u.position.set(x+w/2,178,z+d/2);scene.add(u)};
  L(20,105,662,218);L(20,323,1551,848);L(20,1171,636,79);
  // tường: [x1,z1,x2,z2], phòng ở bên phải khi đi từ 1 tới 2
  const wall=(x1,z1,x2,z2)=>{const l=Math.hypot(x2-x1,z2-z1),a=Math.atan2(-(z2-z1),x2-x1);
    for(const [y,h,m] of [[0,96,new T.MeshLambertMaterial({map:tileTex('#f3f6f5','#cfd8d6',l/28,96/28),side:2})],[96,82,mat(0xf0e4cf,{side:2})]]){const p=new T.Mesh(new T.PlaneGeometry(l,h),m);p.position.set((x1+x2)/2,y+h/2,(z1+z2)/2);p.rotation.y=a;scene.add(p)}
    const s=new T.Mesh(unit,mat(0x2f7d73));s.scale.set(l,4,2);s.position.set((x1+x2)/2,97,(z1+z2)/2);s.rotation.y=a;scene.add(s)};
  [[20,105,682,105],[682,105,682,323],[682,323,1571,323],[1571,323,1571,1171],[1571,1171,656,1171],[656,1171,656,1250],[656,1250,20,1250],[20,1250,20,105]].forEach(w=>wall(...w));
  for(const [x,z] of [[250,300],[560,300],[400,850],[800,470],[1200,470],[1450,600],[760,850],[1080,784],[1360,800],[1000,1060],[430,1080]])bx(scene,x-45,175,z-12,90,3,24,new T.MeshBasicMaterial({color:0xffffff}));
  // cửa ra vào
  bx(scene,741,0,322,86,124,4,mat(0x8a5a34));bx(scene,746,4,325,37,114,3,mat(0xb27a48));bx(scene,785,4,325,37,114,3,mat(0xb27a48));bx(scene,777,54,328,3,14,2,steel());bx(scene,788,54,328,3,14,2,steel());
  const dr=sign('門口','cửa ra vào',70,20,'#22303a','#fff');dr.position.set(784,138,326);scene.add(dr);
  // tường ngăn
  bx(scene,139,0,536,353,150,8,mat(0xdfe5e3));bx(scene,484,0,536,8,150,221,mat(0xdfe5e3));bx(scene,822,0,936,690,150,8,mat(0xdfe5e3));

  // 冷藏: mặt trước quay về phía nam
  let g=cabinet({at:[139,231],len:375,depth:80,bays:[[0,74,'冷藏','tủ mát','cold'],[74,266,'冷藏','tủ mát','cold'],[266,375,'冷藏','tủ mát','cold']]});
  put(g,97,true,42,it('white'));put(g,146,true,42,it('psauce'));put(g,196,true,42,it('yolk'));put(g,240,true,38,it('cream'));put(g,312,true,46,it('carbo'));
  put(g,146,false,42,it('red'));[196,240,312].forEach((x,i)=>put(g,x,false,i===1?38:44,it('foca',i)));
  // 冷凍 nhỏ: quay về phía đông
  g=cabinet({at:[239,525],rot:Math.PI/2,len:160,depth:98,bays:[[0,160,'冷凍','tủ đông nhỏ','ice']]});
  row(g,20,140,false,[it('crust',0),it('crust',1)].map(o=>({...o,i:undefined,zh:'Pizza 皮'})));row(g,60,140,true,[other('燉牛肉','bò hầm',0x7a4630)]);
  // tủ lớn: quay về phía đông; đứng nhìn thì 冷凍 bên trái, 冷藏 bên phải
  g=cabinet({at:[300,1055],rot:Math.PI/2,len:486,depth:110,bays:[[0,162,'冷凍','tủ lớn','ice'],[162,324,'還沒退冰','chưa rã đông','thaw'],[324,486,'冷藏','tủ lớn','cold']]});
  row(g,0,162,true,[it('powder'),it('mozz'),other('巴沙魚','cá basa',0xf0dccb),other('雞米花','gà viên',0xd9a25a),other('薯條','khoai tây',0xf0cf6a)]);
  row(g,162,324,true,[it('sprout'),it('garlic'),it('pepper')]);row(g,162,324,false,[other('厚切','thịt cắt dày',0xb8604e),other('牛肚','chưa rã đông',COL.tripe,'frozen')]);
  row(g,324,486,true,[it('egg'),it('cheese')]);row(g,324,486,false,[it('msoup'),it('ssoup'),it('psoup'),other('雞排','gà miếng to',0xe4b184)]);
  // 退冰: kệ hở, quay về phía đông. Thứ tự trái sang phải đọc như trên sơ đồ (từng hàng, từ trên xuống)
  g=cabinet({at:[655,1168],rot:Math.PI/2,len:268,depth:93,open:true,bays:[[0,268,'退冰','kệ rã đông','thaw']]});
  row(g,0,268,true,['chick','bacon','mush','saus','spicy','pesto','rape'].map(k=>it(k)));
  row(g,0,268,false,[it('clam'),it('shrimp'),it('broc'),it('tripe'),other('雞隻','gà nguyên con',0xf0cda8),it('mentai')]);

  // 菜口 + 麵區 + 烤區
  counter(837,565,476,94,60,0xe9c9b4);counter(837,659,236,85,54);counter(1075,659,238,85,54);
  for(const x of [842,1073,1304])bx(scene,x,60,608,4,62,4,steel());bx(scene,837,120,592,476,4,36,steel());
  for(const x of [900,1000,1140,1240]){cy(scene,x,106,610,9,14,mat(0xb8412f),4);const b=new T.Mesh(new T.SphereGeometry(4,10,8),new T.MeshBasicMaterial({color:0xffe2a0}));b.position.set(x,106,610);scene.add(b)}
  for(let k=0;k<6;k++){cy(scene,870+k*78,60,610,13,1.6,mat(0xffffff));if(k%2)cy(scene,870+k*78,61.5,610,7,4,mat([0xe8b04a,0xc8452f,0x7fae52][k>>1]),4)}
  const bins=(x,z,n,cs)=>{for(let k=0;k<n;k++){bx(scene,x+k*25,54,z,22,4,24,steel());bx(scene,x+k*25+2,57,z+2,18,2,20,mat(cs[k%cs.length]))}};
  bins(850,668,8,[COL.bacon,COL.mush,COL.pesto,COL.white,COL.red,COL.clam,COL.broc,COL.chick]);bins(1090,668,8,[0xe4b184,0xd9a25a,0xf0cf6a,0xb8604e]);
  cy(scene,900,54,722,14,1.5,mat(0xffffff));cy(scene,960,54,722,14,1.5,mat(0xffffff));bx(scene,1010,54,706,42,2,30,mat(0xe6cfa3));
  hang('菜口','ra món',1075,575,0,'#6e3018','#fff');hang('麵區','',955,700,0,'#b8412f','#fff',76);hang('烤區','sẽ cập nhật',1193,700,0,'#8b8f91','#fff',76);
  counter(837,823,278,113,50);for(let k=0;k<4;k++){cy(scene,875+k*67,50,872,24,1.6,dark());if(k<3)pot(875+k*67,51.6,872,k===1?19:16,k===1?16:11,k===1?0xb9c1c5:0x3f474c,[0xf0d58a,0xe9e2cc,0xc43a24][k])}
  const st=sign('電磁爐','bếp từ',70,18,'#f6e4d8','#6e3018');st.position.set(976,30,821.8);st.rotation.y=Math.PI;scene.add(st);
  bx(scene,837,136,850,278,26,86,mat(0xd3d9db));bx(scene,837,132,848,278,5,88,steel());
  // 烤箱 băng chuyền 2 tầng
  bx(scene,1182,0,849,149,30,78,dark());for(const y of [30,64]){bx(scene,1182,y,849,149,32,78,steel());bx(scene,1194,y+9,847.6,125,14,2,new T.MeshBasicMaterial({color:0xff9a3d}));bx(scene,1194,y+7,843,125,2,6,dark())}
  const ov=sign('烤箱','lò nướng pizza',90,22,'#6e3018','#fff');ov.position.set(1257,112,848);ov.rotation.y=Math.PI;scene.add(ov);bx(scene,1208,96,850,98,30,6,dark());
  // Pizza區
  counter(1397,691,111,212,54);for(let k=0;k<7;k++){bx(scene,1470,54,700+k*28,26,5,25,steel());bx(scene,1472,58,702+k*28,22,2,21,mat([COL.psauce,COL.cheese,COL.mozz,COL.saus,COL.bacon,COL.pesto,COL.egg][k]))}
  for(const z of [735,800,862]){cy(scene,1428,54,z,20,2,mat(0xe2bd84));cy(scene,1428,56,z,17,1,mat(z===800?COL.psauce:COL.cheese))}
  hang('Pizza區','',1452,797,Math.PI/2,'#b8412f','#fff',90);
  // 洗碗, 櫃台, SD 區, 煮大鍋麵
  counter(1335,323,173,187,54,0xd6e6d2);for(const x of [1350,1424]){bx(scene,x,51,450,62,4,44,mat(0x7d898e));bx(scene,x+4,54,454,54,1.5,36,mat(0x9fd0dd));cy(scene,x+31,54,444,2,22,steel());bx(scene,x+29,74,444,4,3,20,steel())}
  for(let k=0;k<6;k++)cy(scene,1362,54+k*2,380,15,1.6,mat(0xffffff));const ws=sign('洗碗','rửa chén',80,26,'#e3efdf','#2b5a2b','#66a05f');ws.position.set(1421,120,325);scene.add(ws);
  counter(906,323,429,80,50,0xe4dfd2);for(const y of [84,116])bx(scene,906,y,323,429,3,40,mat(0xc9b48c));for(let k=0;k<13;k++)bx(scene,918+k*32,k%2?87:119,330,20,16+k%3*4,20,mat([0xd9b06a,0x9db7a5,0xe8e2d4,0xb77f5c][k%4]));
  counter(514,170,168,85,54,0xdcd4f0);bx(scene,540,54,180,46,50,40,mat(0x8a6fc4));bx(scene,610,54,184,40,36,36,mat(0xe9e6f3));const sd=sign('SD 區','',80,24,'#ebe6f6','#46307f','#8a6fc4');sd.position.set(598,126,172);scene.add(sd);bx(scene,556,112,168,84,28,3,mat(0x8a6fc4));
  bx(scene,488,0,547,145,46,194,mat(0xdcd4f0));bx(scene,488,46,547,145,3,194,steel());pot(560,49,600,38,40,0xb9c1c5,0xf0e2b0);pot(560,49,690,38,40,0xb9c1c5,0xf0e2b0);
  const bp=sign('煮大鍋麵','nồi luộc mì',110,24,'#ebe6f6','#46307f','#8a6fc4');bp.position.set(633.8,28,644);bp.rotation.y=Math.PI/2;scene.add(bp);
  folk=[person(1230,758,Math.PI,0x8b8f91),person(1421,530,Math.PI,0x66a05f)];

  station('pasta',837,659,236,85,75,'麵區');station('pasta',837,823,278,113,75,'麵區');station('grill',1075,659,238,85,75,'烤區');
  station('pizza',1397,691,111,212,75,'Pizza區');station('pizza',1182,849,149,78,125,'Pizza區');
  // bảng số đơn treo trên khu
  for(const [z,x,y,r] of [['pasta',955,700,0],['pizza',1452,797,Math.PI/2]]){const s=sign(' ','',90,17,'#22303a','#fff','',true);s.position.set(x,119,y);s.rotation.y=r;scene.add(s);badges[z]=s;s.visible=false}
  glow=new T.Mesh(unit,new T.MeshBasicMaterial({color:0xffc400,transparent:true,opacity:.38,depthWrite:false}));glow.visible=false;scene.add(glow);
  const arrow=new T.ConeGeometry(9,20,4);arrow.rotateX(Math.PI);
  mark=new T.Mesh(arrow,new T.MeshBasicMaterial({color:0xf0b400,depthTest:false,transparent:true}));mark.renderOrder=9;mark.visible=false;scene.add(mark);
  const chev=new T.Shape();chev.moveTo(0,9);chev.lineTo(9,-3);chev.lineTo(9,-9);chev.lineTo(0,1);chev.lineTo(-9,-9);chev.lineTo(-9,-3);
  const cg=new T.ShapeGeometry(chev);cg.rotateX(-Math.PI/2); // mũi hướng về -z
  for(let i=0;i<26;i++){const m=new T.Mesh(cg,new T.MeshBasicMaterial({color:0xf0a800}));m.position.y=.8;m.visible=false;scene.add(m);trail.push(m)}
}
let mark;

/* ---------- Điều khiển ---------- */
function controls(){
  const cv=R.domElement,st=box.querySelector('.stick'),kn=box.querySelector('.knob');
  const rel=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top,r.width,r.height]};
  const home=()=>{st.style.left='';st.style.top='';kn.style.transform='';stick.x=stick.y=0;stick.id=null};
  cv.addEventListener('pointerdown',e=>{const [x,y,w,h]=rel(e);try{cv.setPointerCapture(e.pointerId)}catch(_){}
    const left=e.pointerType!=='mouse'&&x<w*.45&&y>h*.3||x<130&&y>h-140;
    const p={x,y,x0:x,y0:y,t:performance.now(),far:0,stick:left&&stick.id===null};ptrs.set(e.pointerId,p);
    if(p.stick){stick.id=e.pointerId;p.cx=Math.max(58,x);p.cy=Math.min(h-58,y);st.style.left=p.cx-52+'px';st.style.top=p.cy-52+'px'}});
  cv.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const [x,y]=rel(e);p.far=Math.max(p.far,Math.hypot(x-p.x0,y-p.y0));
    if(p.stick){let dx=x-p.cx,dy=y-p.cy;const d=Math.hypot(dx,dy),m=46;if(d>m){dx*=m/d;dy*=m/d}kn.style.transform=`translate(${dx}px,${dy}px)`;const q=Math.hypot(dx,dy)<6?0:1/m;stick.x=dx*q;stick.y=dy*q}
    else if(p.far>6){yaw-=(x-p.x)*.0062;pitch=Math.max(-1.1,Math.min(.8,pitch-(y-p.y)*.005))}
    p.x=x;p.y=y});
  const up=e=>{const p=ptrs.get(e.pointerId);if(!p)return;ptrs.delete(e.pointerId);if(p.stick)home();
    if(e.type==='pointerup'&&p.far<10&&performance.now()-p.t<350)tap(p.x,p.y)};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  const K={KeyW:'f',ArrowUp:'f',KeyS:'b',ArrowDown:'b',KeyA:'l',KeyD:'r',ArrowLeft:'tl',ArrowRight:'tr'};
  addEventListener('keydown',e=>{if(!cb.live())return;if(K[e.code]){keys[K[e.code]]=1;e.preventDefault()}if((e.code==='KeyE'||e.code==='Space')&&focus&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();use(focus)}});
  addEventListener('keyup',e=>{if(K[e.code])keys[K[e.code]]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;ptrs.clear();home()});
  box.querySelector('.act').onclick=()=>focus&&use(focus);
  V.stop=()=>{for(const k in keys)keys[k]=0;ptrs.clear();home()};
}
const ray=()=>V.ray=V.ray||new T.Raycaster();
function dist(o){const p=cam.position;if(o.station){const [x,z,w,d]=o.station;return Math.hypot(p.x-Math.max(x,Math.min(x+w,p.x)),p.z-Math.max(z,Math.min(z+d,p.z)))}return Math.hypot(p.x-o.c.x,p.z-o.c.z)}
const front=o=>!o.n||(cam.position.x-o.c.x)*o.n.x+(cam.position.z-o.c.z)*o.n.z>8;
function shoot(nx,ny,only){ray().setFromCamera({x:nx,y:ny},cam);const h=ray().intersectObjects(hits.filter(o=>front(o)&&(!only||only(o))).map(o=>o.H))[0];return h&&hits.find(o=>o.H===h.object)}
function use(o){if(dist(o)>REACH)return cb.far(o);cb.pick(o.id,o.i,o)}
function tap(x,y){const c=R.domElement,X=x/c.clientWidth*2-1,Y=1-y/c.clientHeight*2,o=shoot(X,Y);if(o)use(o)}
function look(){ // món đang ngắm: ngay giữa màn hình, hoặc gần giữa nhất
  const f=new T.Vector3();cam.getWorldDirection(f);const near=hits.filter(h=>dist(h)<=REACH&&front(h)&&cb.verb(h));
  let o=shoot(0,0,h=>near.includes(h));
  if(!o){let best=.94;for(const h of near){const v=h.c.clone().sub(cam.position).normalize().dot(f)-(h.station?.12:0);if(v>best){best=v;o=h}}}
  o=o||null;
  if(o!==focus){focus=o;const b=box.querySelector('.act'),t=o&&cb.verb(o);b.hidden=!t;if(t)b.textContent=t;
    glow.visible=!!t;if(o){glow.position.set(o.c.x,o.station?56:o.c.y+1,o.c.z);glow.scale.set(...o.size);glow.rotation.y=o.rot||0}}
}

/* ---------- Mỗi khung hình ---------- */
const V=window.View3D={
  SOLID:SOLID3,
  async init(el,data,calls){
    box=el;cb=calls;items=data.items;T=window.THREE;
    const words=Object.values(items).map(t=>t.zh+t.vi).join('')+'上層下層冷藏冷凍退冰還沒菜口麵區烤區電磁爐烤箱洗碗門口煮大鍋麵燉牛肉巴沙魚雞米花薯條厚切雞排雞隻單đơnlòmónxongngăntrêndưới';
    await Promise.race([Promise.all(['"Noto Sans TC"','"Be Vietnam Pro"'].map(f=>document.fonts.load('700 40px '+f,words))).catch(()=>{}),new Promise(r=>setTimeout(r,4000))]);
    R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.setClearColor(0xeef0ee);box.prepend(R.domElement);
    scene=new T.Scene();cam=new T.PerspectiveCamera(70,1,3,2600);cam.rotation.order='YXZ';scene.add(cam);
    unit=new T.BoxGeometry(1,1,1);cyl=new T.CylinderGeometry(1,1,1,24);
    scene.add(new T.HemisphereLight(0xffffff,0xe6dccb,.86));const s=new T.DirectionalLight(0xfff4e0,.24);s.position.set(.5,1,.8);scene.add(s);
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,30);gr.addColorStop(0,'rgba(255,255,255,.7)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
    puff=new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.5});
    zhOnly=data.lang==='zh';building=true;build();building=false;hands=new T.Group();cam.add(hands);controls();
    R.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cb.lost()});
    new ResizeObserver(()=>V.size()).observe(box);V.size();ready=true;
  },
  get ready(){return ready}, lang(l){zhOnly=l==='zh';for(const [c,t,a,b,...o] of signs){paint(c,...words2(a,b),...o);t.needsUpdate=true}}, get target(){return target},
  size(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h||!R)return;R.setSize(w,h);cam.aspect=w/h;cam.fov=w<h?74:62;cam.updateProjectionMatrix();if(ready)R.render(scene,cam)},
  reset(){yaw=Math.PI+.35;pitch=-.12;focus=null;glow.visible=false;box.querySelector('.act').hidden=true;V.goal(null);V.stop()},
  look(y,p){if(y!=null)yaw=y;if(p!=null)pitch=p;return[yaw,pitch]},
  hits:()=>hits, info:()=>R.info.render,
  refocus(){focus=null;glow.visible=false;box.querySelector('.act').hidden=true},
  mine(fn){for(const h of hits)if(h.label)h.label.material.opacity=fn(h.id)?1:.38},
  needs(set){for(const h of hits)if(h.need)h.need.visible=set.has(h.id)},
  badge(z,t,hot){const s=badges[z];if(!s)return;s.visible=!!t;if(!t)return;paint(s.userData.c,t,'',hot?'#b8412f':'#22303a','#fff');s.userData.t.needsUpdate=true},
  hold(list){while(hands.children.length)hands.remove(hands.children[0]);
    const sl=mat(0xffffff),sk=mat(0xf0c9a5);if(list.length)for(const s of [-1,1]){const a=bx(hands,s*13.5-2,-25,-28,4,4,12,sl);a.rotation.x=.35;a.rotation.y=s*.25;const h=bx(hands,s*12-1.6,-21,-34,3.2,3,5,sk);h.rotation.x=.3}
    list.forEach((id,i)=>{const n=list.length,x=(i-(n-1)/2)*6.4,y=-18.5,z=-32,b=new T.Group();b.position.set(x,y,z);b.rotation.x=.25;hands.add(b);bx(b,-2.9,0,-2.5,5.8,3.4,5,mat(0xb9c1c5));bx(b,-2.5,3.2,-2.1,5,.7,4.2,mat(COL[id]||0xcfc6b5));
      const s=sign(items[id].zh,'',5.6,2.8,'#fffdf8','#22303a');s.material.depthTest=true;s.position.set(0,1.8,2.6);b.add(s)});
  },
  goal(g){target=g;if(!g){mark.visible=false;trail.forEach(t=>t.visible=false);box.querySelector('.way').hidden=true}lastTrail=0},
  // chỗ đứng và vị trí mũi tên của một đích
  spot(id,i,me){const l=hits.filter(h=>h.id===id&&(i==null||h.i==null||h.i===i));if(!l.length)return null;const o=l[0];
    return o.station?null:{to:o.stand,at:[o.c.x,o.c.y+34,o.c.z]}},
  frame(dt,me,free,route,calm){
    if(!ready)return;
    let f=-stick.y+(keys.f||0)-(keys.b||0),s=stick.x+(keys.r||0)-(keys.l||0);if(keys.tl)yaw+=2.2*dt;if(keys.tr)yaw-=2.2*dt;
    const m=Math.hypot(f,s);if(m>1){f/=m;s/=m}
    const sp=WALK*dt,dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*sp,dy=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*sp;
    if(dx&&free(me.x+dx,me.y))me.x+=dx;if(dy&&free(me.x,me.y+dy))me.y+=dy;
    const mv=Math.min(1,m);bobT+=dt*mv*9;const bob=calm?0:Math.sin(bobT)*1.1*mv;
    cam.position.set(me.x,EYE+bob,me.y);cam.rotation.set(pitch,yaw,0);hands.position.set(0,calm?0:Math.cos(bobT*.5)*.35*mv,0);cam.updateMatrixWorld(true);
    const now=performance.now();
    for(const d of doors){const p=d.g.worldToLocal(cam.position.clone()),want=p.z>0&&p.z<150&&Math.abs(p.x-d.c)<d.w/2+6?1:0;d.o+=Math.max(-dt*3.2,Math.min(dt*3.2,want-d.o));for(const q of d.pr)q.position.x=q.userData.x+q.userData.s*q.userData.w*.47*d.o}
    if(!calm)for(const q of steam){const u=q.userData;u.t=(u.t+dt*.35)%1;q.position.set(u.x+Math.sin(u.t*7+u.z)*4,u.y+4+u.t*42,u.z);const k=14+u.t*26;q.scale.set(k,k,1)}else steam.forEach(q=>q.visible=false);
    if(!calm)folk.forEach((p,i)=>{p.position.y=Math.abs(Math.sin(now/500+i))*1.2});
    if(target){
      const t=target;mark.visible=true;mark.position.set(t.at[0],t.at[1]+(calm?0:Math.sin(now/180)*3),t.at[2]);
      if(now-lastTrail>300){lastTrail=now;const pts=[[me.x,me.y],...route([me.x,me.y],t.to)];let k=0,left=46;
        for(let i=1;i<pts.length&&k<trail.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i],l=Math.hypot(bx-ax,by-ay);let q=left;for(;q<l&&k<trail.length;q+=34){const c=trail[k++];c.visible=true;c.position.x=ax+(bx-ax)*q/l;c.position.z=ay+(by-ay)*q/l;c.rotation.y=Math.atan2(-(bx-ax),-(by-ay))}left=q-l}
        for(;k<trail.length;k++)trail[k].visible=false;
        t.next=pts.find((p,i)=>i&&Math.hypot(p[0]-me.x,p[1]-me.y)>50)||[t.at[0],t.at[2]]}
      // đích ở ngoài tầm nhìn: mũi tên ở mép báo nên quay sang hướng nào
      const w=box.querySelector('.way'),near=Math.hypot(t.at[0]-me.x,t.at[2]-me.y)<130,n=near?[t.at[0],t.at[2]]:t.next||t.to;
      let a=Math.atan2(-(n[0]-me.x),-(n[1]-me.y))-yaw;a=Math.atan2(Math.sin(a),Math.cos(a));const off=Math.abs(a)>cam.fov*Math.PI/360*Math.min(1,cam.aspect)*.9;
      w.hidden=!off;if(off){w.classList.toggle('l',a>0);w.textContent=a>0?(zhOnly?'◀ 左轉':'◀ Quay trái'):(zhOnly?'右轉 ▶':'Quay phải ▶')}
    }
    if(now-lastFocus>90){lastFocus=now;look()}
    R.render(scene,cam);
  }
};
}
