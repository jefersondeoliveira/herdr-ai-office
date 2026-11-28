// The office's scene, drawn by code: the model (walls, floors, furniture as boxes), an axonometric projection and a
// depth buffer. From Jeferson's generator (escritorio-virtual/escritorio-pixel/gerador.html), with more desks in the
// development, the reception turned into the test room (call center and orelhões) and no camera frame. The page
// (escritorio-cena.html) puts the people on top, hidden by whatever stands in front of them.
'use strict';
(() => {   // its own scope: the page has names of its own (AW, hash, S…)
const AW=1280, AH=Math.round(AW*1100/1672);   // taller than the original 941: the test room goes further south
const S=AW/1672;                       // escala em relação à imagem original (1672x941)

// ---------- projeção axonométrica (medida na imagem original)
const OX=592,OY=180,EXX=36.2,EXY=7.6,EYX=-19.7,EYY=31.3,EZ=40;
const det=EXX*EYY-EYX*EXY, DB=EZ/(EYY-EYX*EXY/EXX), DA=-DB*EYX/EXX;
const proj=(X,Y,Z)=>[(OX+X*EXX+Y*EYX)*S,(OY+X*EXY+Y*EYY-Z*EZ)*S];

// ---------- buffers (cor, profundidade, id do objeto)
const N=AW*AH, C=new Int32Array(N), ZB=new Float32Array(N).fill(-1e9), ID=new Uint16Array(N);
let gid=0; const OUT=[0];
const grp=o=>{OUT[++gid]=o;return gid;};
const fl=Math.floor;
function put(i,d,c){if(d>=ZB[i]-1e-4){ZB[i]=d;C[i]=c;ID[i]=gid;}}
function mul(c,f){const r=Math.min(255,(c>>16&255)*f)|0,g=Math.min(255,(c>>8&255)*f)|0,b=Math.min(255,(c&255)*f)|0;return r<<16|g<<8|b;}
function hash(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}

function bbox(p){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1]);}
  return [Math.max(0,fl(a)),Math.max(0,fl(b)),Math.min(AW-1,Math.ceil(c)),Math.min(AH-1,Math.ceil(d))];}
// face horizontal (z constante)
function faceZ(z,x0,x1,y0,y1,sh){
  const [a,b,c,d]=bbox([proj(x0,y0,z),proj(x1,y0,z),proj(x0,y1,z),proj(x1,y1,z)]);
  for(let py=b;py<=d;py++){const sy=(py+.5)/S-OY+z*EZ;for(let px=a;px<=c;px++){const sx=(px+.5)/S-OX;
    const X=(EYY*sx-EYX*sy)/det,Y=(-EXY*sx+EXX*sy)/det;
    if(X<x0||X>=x1||Y<y0||Y>=y1)continue;
    const col=sh(X,Y,z);if(col<0)continue;put(py*AW+px,DA*X+DB*Y+z,col);}}
}
// face voltada para +y (plano y constante)
function faceY(y,x0,x1,z0,z1,sh){
  const [a,b,c,d]=bbox([proj(x0,y,z0),proj(x1,y,z0),proj(x0,y,z1),proj(x1,y,z1)]);
  for(let py=b;py<=d;py++){const sy=(py+.5)/S-OY;for(let px=a;px<=c;px++){
    const X=((px+.5)/S-OX-y*EYX)/EXX;if(X<x0||X>=x1)continue;
    const Z=(X*EXY+y*EYY-sy)/EZ;if(Z<z0||Z>=z1)continue;
    const col=sh(X,y,Z);if(col<0)continue;put(py*AW+px,DA*X+DB*y+Z,col);}}
}
// face voltada para +x (plano x constante)
function faceX(x,y0,y1,z0,z1,sh){
  const [a,b,c,d]=bbox([proj(x,y0,z0),proj(x,y1,z0),proj(x,y0,z1),proj(x,y1,z1)]);
  for(let py=b;py<=d;py++){const sy=(py+.5)/S-OY;for(let px=a;px<=c;px++){
    const Y=((px+.5)/S-OX-x*EXX)/EYX;if(Y<y0||Y>=y1)continue;
    const Z=(x*EXY+Y*EYY-sy)/EZ;if(Z<z0||Z>=z1)continue;
    const col=sh(x,Y,Z);if(col<0)continue;put(py*AW+px,DA*x+DB*Y+Z,col);}}
}
function mk(c,f){if(typeof c==='function')return f===1?c:(X,Y,Z)=>{const v=c(X,Y,Z);return v<0?v:mul(v,f);};const k=mul(c,f);return()=>k;}
// caixa: topo + face +y + face +x (as três visíveis)
const BLOCKS=[];
function box(x0,y0,z0,x1,y1,z1,c,o){o=o||{};if(z0<1&&z1>.15)BLOCKS.push([x0,y0,x1,y1]);
  const T=o.top!==undefined?o.top:c,FY=o.fy!==undefined?o.fy:c,FX=o.fx!==undefined?o.fx:c;
  if(T!==null)faceZ(z1,x0,x1,y0,y1,mk(T,o.lt||1));
  if(FY!==null)faceY(y1,x0,x1,z0,z1,mk(FY,o.ly||.82));
  if(FX!==null)faceX(x1,y0,y1,z0,z1,mk(FX,o.lx||.64));
}

// ---------- sprites (formas em espaço de tela, ancoradas num ponto 3D)
const sp=(X,Y,Z)=>{const p=proj(X,Y,Z||0);return{x:p[0],y:p[1],d:DA*X+DB*Y+(Z||0)+.25};};
function sput(a,x,y,c){if(x<0||y<0||x>=AW||y>=AH)return;const up=(a.y-y)/S;put(y*AW+x,a.d+(up>0?up/EZ:-up*.0413),c);}
function sRect(a,dx,dy,w,h,c){const x0=Math.round(a.x+dx*S),y0=Math.round(a.y+dy*S),x1=Math.max(x0+1,Math.round(a.x+(dx+w)*S)),y1=Math.max(y0+1,Math.round(a.y+(dy+h)*S));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)sput(a,x,y,c);}
function sEll(a,dx,dy,rx,ry,c){const cx=a.x+dx*S,cy=a.y+dy*S,RX=Math.max(.6,rx*S),RY=Math.max(.6,ry*S);
  for(let y=fl(cy-RY);y<=Math.ceil(cy+RY);y++)for(let x=fl(cx-RX);x<=Math.ceil(cx+RX);x++){const u=(x+.5-cx)/RX,v=(y+.5-cy)/RY;if(u*u+v*v<=1)sput(a,x,y,c);}}
function sPoly(a,pts,c){const P=pts.map(p=>[a.x+p[0]*S,a.y+p[1]*S]);let y0=1e9,y1=-1e9;for(const p of P){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  for(let y=fl(y0);y<=Math.ceil(y1);y++){const yc=y+.5,xs=[];
    for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];if((p[1]<=yc&&q[1]>yc)||(q[1]<=yc&&p[1]>yc))xs.push(p[0]+(yc-p[1])/(q[1]-p[1])*(q[0]-p[0]));}
    xs.sort((m,n)=>m-n);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<Math.round(xs[k+1]);x++)sput(a,x,y,c);}}
function sLine(X0,Y0,Z0,X1,Y1,Z1,w,c,c2){const p=proj(X0,Y0,Z0),q=proj(X1,Y1,Z1),n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])*2),hw=Math.max(1,Math.round(w*S));
  for(let i=0;i<=n;i++){const t=i/n,x=Math.round(p[0]+(q[0]-p[0])*t),y=Math.round(p[1]+(q[1]-p[1])*t),d=DA*(X0+(X1-X0)*t)+DB*(Y0+(Y1-Y0)*t)+Z0+(Z1-Z0)*t+.1,col=(c2&&t<.1)?c2:c;
    for(let u=0;u<hw;u++)for(let v=0;v<hw;v++){const xx=x+u,yy=y+v;if(xx>=0&&yy>=0&&xx<AW&&yy<AH)put(yy*AW+xx,d,col);}}}

// ---------- sombras no piso
const SH=[];
function shadow(x0,y0,x1,y1,f,pad){pad=pad||0;SH.push([x0-pad,y0-pad,x1+pad,y1+pad,f]);}
const lit=fn=>(X,Y)=>{const c=fn(X,Y);if(c<0)return c;let f=1;for(const s of SH){if(X>=s[0]&&X<s[2]&&Y>=s[1]&&Y<s[3]&&s[4]<f)f=s[4];}return f<1?mul(c,f):c;};

// ---------- pisos
function wood(X,Y){const r=fl(Y*2),off=hash(r,7)*2,u=(X+off)/2,k=fl(u),fu=u-k,fv=Y*2-r;
  let c=mul(0x8f5e30,.9+.22*hash(k,r));
  if(fv<.09||fu<.025)return mul(c,.78);
  if(hash(fl(X*10),fl(Y*24)+r*31)<.1)c=mul(c,.94);
  return c;}
const tile=(base,line,size,vary)=>(X,Y)=>{const u=X/size,v=Y/size,i=fl(u),j=fl(v),fu=u-i,fv=v-j;if(fu<.05||fv<.05)return line;
  let c=mul(base,1-vary+2*vary*hash(i,j));if(fu>.93||fv>.93)c=mul(c,.95);return c;};
const carpet=tile(0x2d548c,0x234372,1,.07), meetF=tile(0x33609a,0x284c7e,1,.06),
      kitF=tile(0xe0c6ac,0xc2a288,1.25,.03), pinkF=tile(0xc47aac,0xa6608f,1,.05);
function checker(X,Y){const i=fl(X*2),j=fl(Y*2);return((i+j)&1)?mul(0x26282c,.92+.16*hash(i,j)):mul(0xe4e4de,.95+.07*hash(i,j));}
function lobbyF(X,Y){if(Y<13.2){const i=fl(X/1.2);return(X/1.2-i<.04)?0x5d626b:mul(0x7b8089,.95+.08*hash(i,3));}
  const i=fl(X),j=fl(Y-.2);return((i+j)&1)?mul(0x8e5f2a,.92+.14*hash(i,j)):mul(0xc38d3e,.94+.1*hash(i,j));}
function mainFloor(X,Y){
  if(Y<0)return(X<7||X>=17.5)?-1:carpet(X,Y);
  const stair=Y<3.5&&X>=8.94+1.25*fl(Y/.875);
  if(Y<3)return stair?carpet(X,Y):wood(X,Y);
  if(X>=16.2)return -1;
  if(stair)return carpet(X,Y);
  if(Y>=7.4&&X>=14.6)return -1;
  return wood(X,Y);}

// ---------- paredes
function wallc(u,w){const r=fl(w*2+40),uu=u+(r&1)*.5,k=fl(uu),fw=w*2+40-r,fu=uu-k;let c=0x1f2b47;
  if(fw<.07||fu<.035)return mul(c,.84);c=mul(c,.96+.08*hash(k,r));return w<0?mul(c,.86):c;}
const WY=(X,Y,Z)=>wallc(X,Z), WX=(X,Y,Z)=>wallc(Y+.37,Z), WTOP=0x141c30;
function wall(x0,y0,x1,y1,h){box(x0,y0,0,x1,y1,h,0,{top:WTOP,fy:WY,fx:WX,ly:1,lx:.84});SH.push([x0,y1,x1,y1+.28,.82],[x1,y0,x1+.28,y1,.86]);}
function slab(x0,y0,x1,y1){faceZ(-.002,x0,x1,y0,y1,()=>WTOP);faceY(y1,x0,x1,-1,0,WY);faceX(x1,y0,y1,-1,0,mk(WX,.84));}

// ---------- decoração de parede
function clockY(cx,cz,r,y,rim){grp(.5);box(cx-r,y,cz-r,cx+r,y+.05,cz+r,0,{top:null,fx:null,ly:1,fy:(X,Y,Z)=>{const dx=X-cx,dz=Z-cz,d=Math.hypot(dx,dz);
  if(d>r)return -1;if(d>r*.76)return rim;
  if(Math.abs(dx)<r*.1&&dz>0&&dz<r*.6)return 0x222831;if(Math.abs(dz)<r*.1&&dx>0&&dx<r*.45)return 0x222831;return 0xf2f2ec;}});}
const art=(u,w,pal,seed)=>pal[fl(hash(fl(u*5)+seed,fl(w*4)+seed*3)*pal.length)];
function picY(x0,x1,z0,z1,y,frame,pal,seed){grp(.5);const bx=.07/(x1-x0),bz=.07/(z1-z0);
  box(x0,y,z0,x1,y+.05,z1,frame,{ly:1,fy:(X,Y,Z)=>{const u=(X-x0)/(x1-x0),w=(Z-z0)/(z1-z0);return(u<bx||u>1-bx||w<bz||w>1-bz)?frame:art(u,w,pal,seed);}});}
function picX(x,y0,y1,z0,z1,frame,pal,seed){grp(.5);const by=.07/(y1-y0),bz=.07/(z1-z0);
  box(x,y0,z0,x+.05,y1,z1,frame,{lx:.86,fx:(X,Y,Z)=>{const u=(Y-y0)/(y1-y0),w=(Z-z0)/(z1-z0);return(u<by||u>1-by||w<bz||w>1-bz)?frame:art(u,w,pal,seed);}});}
function doorFace(u,w,c,win){if(u<.09||u>.91||w>.95)return mul(c,.68);
  if(win&&w>.56&&w<.88&&u>.26&&u<.74)return win;
  if(Math.abs(u-.2)<.04&&Math.abs(w-.47)<.03)return 0x2b2b2b;
  if(w>.08&&w<.48&&u>.22&&u<.78&&(w<.11||w>.45||u<.26||u>.74))return mul(c,.84);
  if(!win&&w>.56&&w<.88&&u>.22&&u<.78&&(w<.59||w>.85||u<.26||u>.74))return mul(c,.84);
  return c;}
function doorX(x,y0,y1,h,c,win){grp(.5);box(x,y0,0,x+.07,y1,h,c,{lx:.9,fx:(X,Y,Z)=>doorFace((Y-y0)/(y1-y0),Z/h,c,win)});}
function doorY(x0,x1,y,h,c,win){grp(.5);box(x0,y,0,x1,y+.07,h,c,{ly:1,fy:(X,Y,Z)=>doorFace((X-x0)/(x1-x0),Z/h,c,win)});}

// ---------- móveis
const BOOKS=[0xc0392b,0x2e8b57,0x2f6fb5,0xd9a520,0x8e44ad,0xd35454,0x3aa57a,0xe4e0d2,0x4a90c2];
function bookFace(u,Z,W,h,rows,seed,drawer){
  if(u<.09||u>W-.09||Z>h-.1||Z<.08)return 0x8a4a2a;
  if(drawer&&Z<drawer){if(Math.abs(u-W/2)<.13&&Math.abs(Z-drawer/2-.03)<.035)return 0xd9c9a0;return(Z>.14&&Z<drawer-.06&&u>.16&&u<W-.16)?0x9c5a34:0x7a4024;}
  const z0=drawer||.08,rh=(h-.1-z0)/rows,r=fl((Z-z0)/rh),fz=Z-z0-r*rh;
  if(fz<.07)return 0xa05c33;
  const bw=.115,k=fl(u/bw),fu=u-k*bw,bh=rh*(.6+.3*hash(k*3+seed,r*7+1));
  if(hash(k+seed*17,r+seed)<.12||fz>bh+.07)return 0x3c2218;
  let c=BOOKS[fl(hash(k+seed*5,r*13+seed)*BOOKS.length)];
  if(fu<.022)return mul(c,.68);if(Math.abs(fz-.07-bh*.6)<.022)return mul(c,1.35);return c;}
function bookshelf(x0,y0,x1,y1,h,rows,seed,drawer){grp(.5);
  box(x0,y0,0,x1,y1,h,0x8a4a2a,{top:(X,Y)=>mul(0xb8823f,.9+.2*(fl((X+Y)*9)&1)),ly:1,fy:(X,Y,Z)=>bookFace(X-x0,Z,x1-x0,h,rows,seed,drawer)});
  shadow(x0,y0,x1,y1,.72,.08);}
function monitor(x,y,z){grp(.5);
  box(x-.24,y-.12,z,x+.24,y+.12,z+.03,0xb9bec6);
  box(x-.06,y-.03,z+.03,x+.06,y+.03,z+.3,0xaab0b9);
  box(x-.52,y-.04,z+.22,x+.52,y+.04,z+.92,0xe2e5ea,{ly:.94,fy:(X,Y,Z)=>{const u=X-x+.52,w=Z-z-.22;return(u<.04||u>1||w<.04||w>.66)?0xc3c8cf:(Math.hypot(u-.52,w-.36)<.06?0xb0b6be:0xe2e5ea);}});}
function mug(X,Y,Z){grp(.55);const a=sp(X,Y,Z);sRect(a,-4.5,-9,9,9,0xecece6);sRect(a,1.5,-9,3,9,0xcfcfc8);sRect(a,4.5,-7.5,3,4.5,0xdcdcd5);sEll(a,0,-9,4.5,2.3,0x6b4a35);}
function miniPlant(X,Y,Z,pot){grp(.55);const a=sp(X,Y,Z),k=1.45,P=p=>p.map(q=>[q[0]*k,q[1]*k]);
  sPoly(a,P([[-1,-6],[-7,-12],[-2,-13]]),0x2f8f4a);sPoly(a,P([[1,-6],[7,-12],[3,-14]]),0x236f3c);sPoly(a,P([[-1.5,-6],[-1,-17],[2,-15],[1.5,-6]]),0x49b061);sEll(a,0,-10*k,3.2*k,2.6*k,0x2f8f4a);
  sRect(a,-3.5*k,-6*k,7*k,6*k,pot);sRect(a,1*k,-6*k,2.5*k,6*k,mul(pot,.75));}
function ochair(cx,cy,dir,col){grp(.5);
  box(cx-.22,cy-.22,0,cx+.22,cy+.22,.05,0x2a2d33);box(cx-.04,cy-.04,.05,cx+.04,cy+.04,.3,0x3a3d44);
  box(cx-.28,cy-.28,.3,cx+.28,cy+.28,.4,col,{top:mul(col,1.12)});
  if(dir==='n')box(cx-.28,cy-.32,.4,cx+.28,cy-.22,1,col);else box(cx-.28,cy+.22,.4,cx+.28,cy+.32,1,col);
  shadow(cx-.26,cy-.26,cx+.26,cy+.26,.76,.04);}
function desk(cx,cy,o){o=o||{};const x0=cx-1.5,x1=cx+1.5,y0=cy-.7,y1=cy+.7,h=.56;grp(.5);
  for(const[lx,ly]of[[x0+.08,y0+.08],[x1-.22,y0+.08],[x0+.08,y1-.22],[x1-.22,y1-.22]])box(lx,ly,0,lx+.14,ly+.14,h-.1,0x8a5a32);
  box(x0+.06,y0+.06,h-.2,x1-.06,y1-.06,h-.08,0xa9773f);
  box(x0,y0,h-.08,x1,y1,h,0xd6ae70,{top:(X,Y)=>(X-x0<.05||x1-X<.05||Y-y0<.05||y1-Y<.05)?0xbf9658:((fl((Y-y0)*5)&1)?0xdab376:0xd2aa6b)});
  shadow(x0,y0,x1,y1,.66,.06);
  monitor(cx-.15,cy-.12,h);
  grp(.6);box(cx+.45,cy-.44,h,cx+1,cy-.24,h+.03,0xe6e8ec);
  if(o.mugL)mug(cx-1.05,cy+.05,h);if(o.mugR)mug(cx+.5,cy+.42,h);
  miniPlant(cx+1.08,cy+.15,h,o.pot||0x2f66b0);
  ochair(cx+.05,cy-1.2,'n',o.chair||0x4a3a34);
}
function armchair(x0,y0,x1,y1,back,seam){grp(.5);const R=0xb0264e,a=.28,b=.38,
  seat=(X,Y)=>(seam&&Math.abs(X-(x0+x1)/2)<.03)?0x8a1c3c:mul(R,1.1);
  box(x0,y0,0,x1,y1,.4,R,{top:seat});
  if(back==='w'){box(x0,y0,.4,x0+b,y1,1,R);box(x0+b,y0,.4,x1,y0+a,.66,R);box(x0+b,y1-a,.4,x1,y1,.66,R);}
  if(back==='e'){box(x1-b,y0,.4,x1,y1,1,R);box(x0,y0,.4,x1-b,y0+a,.66,R);box(x0,y1-a,.4,x1-b,y1,.66,R);}
  if(back==='n'){box(x0,y0,.4,x1,y0+b,1,R,{fy:(X,Y,Z)=>(seam&&Math.abs(X-(x0+x1)/2)<.03)?0x8a1c3c:R});box(x0,y0+b,.4,x0+a,y1,.66,R);box(x1-a,y0+b,.4,x1,y1,.66,R);}
  shadow(x0,y0,x1,y1,.72,.08);}
function mchair(cx,cy,dir){grp(.5);const s=.26,G=0x3f9a57;
  for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const lx=cx+(a<0?-s:s-.07),ly=cy+(b<0?-s:s-.07);box(lx,ly,0,lx+.07,ly+.07,.3,0x2c6e3e);}
  box(cx-s,cy-s,.3,cx+s,cy+s,.38,0x45a85f);
  if(dir==='n')box(cx-s,cy-s,.38,cx+s,cy-s+.08,.98,G);
  if(dir==='s')box(cx-s,cy+s-.08,.38,cx+s,cy+s,.98,G);
  if(dir==='e')box(cx+s-.08,cy-s,.38,cx+s,cy+s,.98,G);
  if(dir==='w')box(cx-s,cy-s,.38,cx-s+.08,cy+s,.98,G);
  shadow(cx-s,cy-s,cx+s,cy+s,.8,.03);}
function plant(X,Y,Z,o){o=o||{};BLOCKS.push([X-.3,Y-.25,X+.3,Y+.25]);grp(.5);const a=sp(X,Y,Z||0),sc=o.s||1.22,seed=o.seed||1,n=o.n||9,L=(o.len||46)*sc,w=(o.w||4.2)*sc,spread=o.spread||.82,droop=o.droop||.12,pw=8.5*sc,ph=13*sc;
  const G=[[0x1d6436,0x2f8f4a],[0x236f3c,0x49b061],[0x1a5a30,0x3aa055]];
  const idx=[...Array(n).keys()].sort((p,q)=>Math.abs(q/(n-1)-.5)-Math.abs(p/(n-1)-.5));
  for(const i of idx){const t=i/(n-1)-.5,ang=t*2*spread+(hash(i,seed)-.5)*.3,len=L*(.6+.5*hash(i*7,seed+3))*(1-.35*Math.abs(t));
    const dx=Math.sin(ang),dy=-Math.cos(ang),nx=Math.cos(ang),ny=Math.sin(ang),bx=dx*2,by=-ph+1;
    const mx=bx+dx*len*.45,my=by+dy*len*.45,tx=bx+dx*len,ty=by+dy*len+Math.abs(dx)*len*droop,g=G[i%3];
    sPoly(a,[[bx-nx*1.5,by-ny*1.5],[mx-nx*w,my-ny*w],[tx,ty],[mx+nx*w,my+ny*w],[bx+nx*1.5,by+ny*1.5]],g[0]);
    sPoly(a,[[bx,by],[mx-nx*w,my-ny*w],[tx,ty]],g[1]);}
  sEll(a,0,0,pw*.78,2.4,0x6f4a2c);
  sPoly(a,[[-pw,-ph],[pw,-ph],[pw*.78,0],[-pw*.78,0]],0x9a6a40);
  sPoly(a,[[pw*.25,-ph],[pw,-ph],[pw*.78,0],[pw*.2,0]],0x7c5230);
  sRect(a,-pw-1,-ph-2,2*pw+2,3,0xb5804e);
  shadow(X-.3,Y-.25,X+.35,Y+.3,.76);}
function bin(X,Y,body,dark,light){BLOCKS.push([X-.25,Y-.2,X+.25,Y+.2]);body=body||0xc4c8ce;dark=dark||0xa4a9b0;light=light||0xdfe2e6;grp(.5);const a=sp(X,Y,0);
  sEll(a,0,0,8,3.5,dark);sRect(a,-8,-20,16,20,body);for(const dx of[-5,-1])sRect(a,dx,-19,1,18,dark);sRect(a,3,-20,5,20,dark);
  sEll(a,0,-20,8,3.5,light);sEll(a,0,-20,6,2.4,mul(dark,.6));shadow(X-.25,Y-.2,X+.3,Y+.25,.78);}
function ball(X,Y,Z,c){grp(.55);const a=sp(X,Y,Z);sEll(a,0,-3,3.2,3.2,c);sRect(a,-1.6,-5.2,1.4,1.4,0xffffff);}

// =====================================================================
//                               CENA
// =====================================================================
const WD=0xa8743f, GLASS=0xb7c6d6;

// ----- estrutura: base + paredes
grp(.72);
const SLABS=[[-.5,-.5,16.9,10.8],[6.5,-3.9,27.1,3.3],[16.2,3,30.5,12.8],[-1.8,10.8,12.7,19.7],[12.7,10.8,16.9,21],[16.9,12.3,30.5,20.5]];
for(const s of SLABS)slab(s[0],s[1],s[2],s[3]);
wall(-.5,-.5,0,10.8,2);          // escritório oeste
wall(-.5,-.5,7,0,2);             // escritório norte
wall(6.5,-3.9,7,0,2);            // lounge oeste
wall(6.5,-3.9,27.1,-3.4,2);      // norte (lounge + copa)
wall(17.5,-3.4,18.7,.15,2);      // divisória lounge/copa, antes do vão
wall(17.5,1.35,18.7,3,2);        // divisória lounge/copa, depois do vão (a porta pintada virou passagem)
wall(26.6,-3.4,27.1,3.3,.5);     // copa leste (baixa)
wall(16.2,3,30.5,3.3,1.3);       // reunião norte
wall(16.2,3.3,16.9,7.4,1.3);     // reunião oeste
wall(30,3.3,30.5,20.5,.5);       // leste (baixa)
wall(16.9,12.3,30,12.8,1.3);     // reunião sul / recepção norte
wall(16.9,20,30,20.5,.4);        // recepção sul (baixa)
wall(-1.8,10.8,12.7,11.4,1.3);   // jogos norte
wall(-1.8,11.4,-1,19.7,1.3);     // jogos oeste
wall(-1,18.9,12.7,19.7,.4);      // jogos sul (baixa)
wall(11.9,11.4,12.7,15.2,1.3);   // jogos leste
wall(11.9,16.5,12.7,18.9,.4);    // jogos leste (baixa, depois da porta)

// ----- escritório
bookshelf(.25,.02,2.55,.62,1.85,2,1,0);
clockY(3.35,1.45,.24,0,0xc8423c);
plant(4.3,.75,0,{seed:2});
bookshelf(4.95,.02,6.75,.62,1.72,2,2,.42);
doorX(0,.9,2,1.7,0xd8cdb4,0xf0ead9);
grp(.5);box(.04,2.4,0,.44,2.8,.6,0x8f99a8);
doorX(0,3,4.1,1.6,WD,GLASS);
plant(.62,5.4,0,{seed:3});
grp(.5);box(.02,6.9,0,.72,8.6,.8,0xb98548,{top:0xcfa468,lx:.9,fx:(X,Y,Z)=>bookFace(Y-6.9,Z,1.7,.8,2,9,0)});shadow(.02,6.9,.72,8.6,.72,.06);
grp(.5);box(.28,7.1,.8,.38,7.55,1.22,0xcdb98c,{lx:.95,fx:(X,Y,Z)=>(Y>7.16&&Y<7.49&&Z>.86&&Z<1.16)?0xefe8d2:0xb99a62});
grp(.5);box(.22,7.95,.8,.5,8.2,1.2,0x8c2f2a,{top:0x3a2a2a,fx:(X,Y,Z)=>(Z>.9&&Z<1.1&&Y>8&&Y<8.15)?0xd9d2c2:0x8c2f2a});
grp(.5);box(.02,9.3,0,.78,10.5,1.4,0x8a4a2a,{top:0xb98548,lx:.9,fx:(X,Y,Z)=>{const u=(Y-9.3)/1.2,w=Z/1.4;return(u>.16&&u<.84&&w>.36&&w<.9)?0x2a3040:0x8a4a2a;}});
const DEV_DESKS=[],CHAIRS=[0x6a4630,0x4a3a52,0x3a3a40,0x35506a,0x5a3a3a,0x3a3a40,0x4a3a34,0x3f4a3a,0x4a3a52];
for(let r=0;r<3;r++)for(let c=0;c<3;c++){const cx=2.7+c*3.8,cy=4+r*2.7,k=r*3+c;DEV_DESKS.push([cx,cy]);desk(cx,cy,{mugL:k%2===0,mugR:k%3===1,pot:k%2?0x8a5a32:0x2f66b0,chair:CHAIRS[k]});}

// ----- lounge
picX(7,-2.7,-2.1,1,1.7,0x9a6a3a,[0x2f5f9a,0x4a7fb8,0x243a5e,0xd9d9d0],5);
picY(9.9,10.6,1.05,1.65,-3.4,0x9a6a3a,[0x6b4a2e,0xc9b28a,0x3a3a3a,0x8a6a4a],6);
picY(12.4,14.2,.95,1.5,-3.4,WD,[0x2f8fa8,0xd98a3a,0x5a3a2a,0x3a6a8a,0xc9a05a],7);
plant(8.1,-2.7,0,{seed:4});
plant(15.8,-2.5,0,{seed:5,len:36});
armchair(10.8,-3.32,13.9,-2.05,'n',true);
armchair(9.6,-1.1,10.9,.2,'w');
armchair(14.4,-1,15.7,.3,'e');
grp(.5);
for(const[lx,ly]of[[11.68,-.92],[13.1,-.92],[11.68,-.05],[13.1,-.05]])box(lx,ly,0,lx+.12,ly+.12,.36,0x8a5a32);
box(11.6,-1,.36,13.3,.15,.44,0xc79a5e,{top:(X,Y)=>(X-11.6<.05||13.3-X<.05||Y+1<.05||.15-Y<.05)?0xb08650:0xcfa468});
shadow(11.6,-1,13.3,.15,.68,.05);
mug(12.2,-.45,.44);

// ----- copa
grp(.5);box(19.1,-3.32,0,20.6,-2.45,1.75,0xb7c2d4,{ly:1,fy:(X,Y,Z)=>{const u=(X-19.1)/1.5,w=Z/1.75,IT=[0xd94a3a,0x3fae6a,0xf0c030,0x3f8fe0,0xe07ab0,0xf08a2a];
  if(u<.04||u>.96||w>.97||w<.03)return 0x8d99ad;
  if(u>.08&&u<.66&&w>.3&&w<.92){const cu=(u-.08)/.58*3,cw=(w-.3)/.62*3,iu=fl(cu),iw=fl(cw),fu=cu-iu,fw=cw-iw;
    if(fw<.12)return 0x6c7890;return(fu>.2&&fu<.8&&fw<.8)?IT[(iu*3+iw*5)%IT.length]:0x252c42;}
  if(u>.72&&u<.92&&w>.45&&w<.9)return w>.78?0x1b2030:((fl((w-.45)/.33*4)&1)?0x3fae6a:0x2a3148);
  if(w>.08&&w<.22&&u>.08&&u<.66)return 0xb53a3a;
  if(u>.72&&u<.92&&w>.1&&w<.3)return 0x1b2030;
  return 0xb7c2d4;}});shadow(19.1,-3.32,20.6,-2.45,.72,.08);
grp(.5);box(21.25,-3.1,0,21.95,-2.45,1,0xd3d8de,{ly:.95,fy:(X,Y,Z)=>{const u=(X-21.25)/.7;if(u>.3&&u<.7&&Z>.5&&Z<.62)return 0xa83a3a;return(u>.18&&u<.82&&Z>.42&&Z<.82)?0x2a2228:0xd3d8de;}});shadow(21.25,-3.1,21.95,-2.45,.74,.06);
{grp(.5);const a=sp(21.6,-2.78,1);sEll(a,0,0,8,3.5,0x3f78c8);sRect(a,-8,-20,16,20,0x4f8fe0);sRect(a,-8,-16,16,2,0x8fc0f5);sRect(a,-8,-9,16,2,0x8fc0f5);sRect(a,4,-20,4,20,0x3f78c8);sEll(a,0,-20,8,3.5,0xa9d6ff);}
grp(.5);box(22.6,-3.3,0,25.6,-2.45,.82,WD,{ly:.95,fy:(X,Y,Z)=>{
  if(X<23.5){const u=(X-22.6)/.9;if(u<.06||u>.94||Z<.06)return 0xc9ccd0;return Math.abs(u-.5)<.02?0xb5b9be:0xe6e8ea;}
  const u=(X-23.5)/2.1*3,fu=u-fl(u),fz=Z<.42?Z/.42:(Z-.42)/.4;
  if(fu<.06||fu>.94||fz<.1||fz>.9)return 0x8a5a30;return(Math.abs(fu-.5)<.14&&Math.abs(fz-.6)<.07)?0xe0c890:0xb98548;}});
box(22.55,-3.32,.82,25.65,-2.4,.9,0xeeeeea,{top:(X,Y)=>{if(X>=23.5)return 0xf0f0ec;const u=X-22.55,v=Y+3.32;
  return(u>.15&&u<.85&&v>.22&&v<.8)?((u>.22&&u<.78&&v>.3&&v<.72)?0x8f979f:0xb4bbc2):0xd5d9dd;}});
shadow(22.6,-3.3,25.6,-2.45,.72,.06);
grp(.5);box(22.98,-3.22,.9,23.06,-3.14,1.22,0xaab2ba);box(22.98,-3.22,1.16,23.06,-2.95,1.22,0xaab2ba);
grp(.5);box(25.75,-3.32,0,26.55,-2.5,1.85,0xc9cdd3,{ly:.95,fy:(X,Y,Z)=>{const u=(X-25.75)/.8;if(Math.abs(Z-1.15)<.025)return 0x8a9098;
  return(u>.1&&u<.18&&((Z>1.25&&Z<1.6)||(Z>.6&&Z<1.05)))?0x7a8088:0xd2d6db;}});shadow(25.75,-3.32,26.55,-2.5,.72,.06);
grp(.5);box(25.85,-2.4,0,26.55,-.5,.82,0xcdb07c,{top:0xe3cfa2});shadow(25.85,-2.4,26.55,-.5,.74,.06);
clockY(24.4,1.5,.24,-3.4,0x9aa3ad);
picX(18.7,-1.7,-1.1,.95,1.6,0x8a8fb0,[0x6a4a9a,0xc94a6a,0x2f3a5e,0xd9a0c0],8);
grp(.5);box(17.5,.15,0,18.7,.25,1.7,0x9a6a3a);box(17.5,1.25,0,18.7,1.35,1.7,0x9a6a3a);   // os batentes do vão
grp(.5);box(18.7,1.75,.45,18.76,1.95,.85,0x6a4a9a);
plant(25.8,.8,0,{seed:6,len:42,w:5});

// ----- sala de reunião
bookshelf(17.5,3.32,19.1,3.75,1.2,2,3,0);
grp(.5);box(16.9,3.85,.45,17.15,4.25,.92,0x9a2f3a,{top:0xc9ccd2});
doorX(16.9,4.9,6,1.25,WD,null);
grp(.5);box(16.2,7.4,0,16.36,7.5,1.45,0x9a6a3a);box(16.74,7.4,0,16.9,7.5,1.45,0x9a6a3a);box(16.2,7.4,1.33,16.9,7.5,1.45,0x9a6a3a);
clockY(21.6,.92,.22,3.3,0xc8423c);
grp(.5);box(22.9,3.3,.28,26.3,3.36,1.12,WD,{ly:1,fy:(X,Y,Z)=>{const u=X-22.9,w=Z-.28;if(u<.08||u>3.32||w<.07||w>.77)return WD;
  const r=fl(w*7),k=fl(u*9);if((r===2||r===4)&&hash(k,r)<.62&&(w*7-r)>.35&&(w*7-r)<.6)return 0x3a5fb0;if(r===1&&k>18&&k<27&&(w*7-r)<.25)return 0xc0392b;return 0xf2f2ee;}});
grp(.5);
for(const lx of[19.75,23.42,27.08])for(const ly of[7,8.44])box(lx,ly,0,lx+.16,ly+.16,.52,0x8a5a32);
box(19.6,6.9,.52,27.4,8.7,.62,0xcfa468,{top:(X,Y)=>(X-19.6<.06||27.4-X<.06||Y-6.9<.06||8.7-Y<.06)?0xb88c52:mul(0xcfa468,.95+.1*hash(fl((Y-6.9)*5),fl(X/1.9+fl((Y-6.9)*5)*.37)))});
shadow(19.6,6.9,27.4,8.7,.68,.05);
grp(.5);box(22.5,7.45,.62,23.8,8.15,.68,0xaab1ba,{top:(X,Y)=>(X>22.6&&X<23.7&&Y>7.53&&Y<8.07)?0x8f979f:0xb9c0c8});
miniPlant(23.15,7.82,.68,0x7b838c);
grp(.5);box(25.3,7.55,.62,26.15,8.15,.65,0xa3aab4,{top:(X,Y)=>(X>25.38&&X<26.07&&Y>7.62&&Y<7.95)?0x5a616b:0xb4bbc4});
box(25.3,7.49,.62,26.15,7.55,1.12,0x8e959f,{ly:1,fy:(X,Y,Z)=>(X>25.36&&X<26.09&&Z>.68&&Z<1.06)?mul(0xbfd9f2,.92+.14*hash(fl(X*12),fl(Z*12))):0x7c838d});
grp(.6);box(20.6,7.5,.62,21.1,7.9,.63,0xeeeee8);box(21.3,7.9,.62,21.75,8.25,.63,0xe6e6de);
for(const x of[20.8,22.6,24.4,26.2])mchair(x,6.5,'n');
for(const x of[20.5,22.3,24.1,25.9])mchair(x,9.15,'s');
mchair(27.85,7.8,'e');mchair(19.15,7.8,'w');
plant(28.9,4.3,0,{seed:10,len:38});

// ----- sala de jogos
picX(-1,12.4,13,.5,1.1,0x3f8a5a,[0x6a3f9a,0x2f3a5e,0xd94a6a,0x3a2a4a],11);
picX(-1,13.9,14.5,.5,1.1,0x9a6a3a,[0xc9b28a,0x6b4a2e,0x3a3a3a,0x9a7a5a],12);
picX(-1,15.4,16,.45,1.05,0x3a6ab0,[0x8fc0f5,0x2f5f9a,0xe4e4de,0x4a7fb8],13);
picY(8.3,9,.48,1.1,11.4,0x9a6a3a,[0x3a8a4a,0x6b4a2e,0x2a3a2a,0xc9a05a],14);
grp(.5);box(10.5,11.4,.62,11.3,11.5,.95,0x4a3f8a,{ly:1,fy:(X,Y,Z)=>{const u=X-10.5;return(Z>.7&&Z<.9&&((u>.08&&u<.36)||(u>.44&&u<.72)))?0x8fb0f0:0x4a3f8a;}});
{grp(.5);const P1=0x4a2f8a,P2=0x36216a;
 box(1.2,12.5,0,2.5,13.8,.9,P1,{top:(X,Y)=>{if(Y<13.45)return P2;const u=X-1.2;
   if(Math.hypot(u-.3,Y-13.62)<.075)return 0xe04a3a;if(Math.hypot(u-.55,Y-13.62)<.06)return 0xf0c030;if(Math.hypot(u-.92,Y-13.58)<.06)return 0xe04a3a;if(Math.hypot(u-1.08,Y-13.68)<.055)return 0x3fc0e0;return 0x2a1a55;},
   fy:(X,Y,Z)=>{const u=X-1.2;if(u>.55&&u<.75&&Z>.4&&Z<.52)return 0xf0c030;return(u>.4&&u<.9&&Z>.3&&Z<.62)?0x2a1a55:P1;}});
 box(1.2,12.5,.9,2.5,13.45,2.3,P1,{ly:.95,fy:(X,Y,Z)=>{const u=(X-1.2)/1.3;
   if(Z>1.95&&Z<2.22&&u>.08&&u<.92)return(fl(u*14)&1)?0xf09a2a:0xf7c04a;
   if(Z>1.08&&Z<1.82&&u>.12&&u<.88){const k=hash(fl(u*9),fl(Z*9));return k<.18?0xf4f8ff:(k<.42?0x6ab8e8:0x8fd0f2);}
   return(Z>1&&Z<1.9&&u>.06&&u<.94)?0x1c1238:P1;}});
 shadow(1.2,12.5,2.5,13.8,.68,.08);}
{grp(.5);const x0=5.2,y0=13.9,x1=9.5,y1=16.5,W=x1-x0,Hh=y1-y0,r=.3;
 for(const[lx,ly]of[[x0+.1,y0+.1],[x1-.4,y0+.1],[x0+.1,y1-.4],[x1-.4,y1-.4]])box(lx,ly,0,lx+.3,ly+.3,.42,0x5a3222);
 box(x0,y0,.42,x1,y1,.8,0x7a422a,{top:(X,Y)=>{const u=X-x0,v=Y-y0,cu=Math.min(u,W-u),cv=Math.min(v,Hh-v);
   if(cu<.46&&cv<.46)return 0x26262b;
   if(Math.abs(u-W/2)<.2&&cv<r)return 0x26262b;
   if(cu<r||cv<r){const m=cu<r?v:u,e=Math.min(cu,cv);return(Math.abs(e-.15)<.04&&Math.abs((m*1.2)%1-.5)<.07)?0xe0d2a8:0x8a4a2e;}
   const c=(cu<r+.1||cv<r+.1)?0x1c7049:0x23875a;return mul(c,.97+.06*hash(fl(X*6),fl(Y*6)));},
   fy:(X,Y,Z)=>Z>.7?0x9a5434:0x7a422a,fx:(X,Y,Z)=>Z>.7?0x9a5434:0x7a422a});
 shadow(x0,y0,x1,y1,.64,.08);}
// as bolas e o taco não ficam na imagem: a página desenha, porque o jogo acontece (escritorio-cena.html)
bin(.3,17.1);
plant(-.4,18.15,0,{seed:7});
bin(10.6,18.2);
grp(.5);box(12.55,15.2,0,12.7,15.3,1.42,0x9a6a3a);box(12.55,16.4,0,12.7,16.5,1.42,0x9a6a3a);
grp(.5);box(10.95,15.12,0,11.9,15.2,1.3,WD,{ly:1,fy:(X,Y,Z)=>doorFace((X-10.95)/.95,Z/1.3,WD,null)});

// ----- sala de testes (era a recepção): mesas de teste, call center e os orelhões
doorY(20.7,21.9,12.8,1.22,WD,null);
function orelhao(cx){grp(.5);
  box(cx-.06,12.98,0,cx+.06,13.1,1.12,0x5b6170);
  box(cx-.34,12.84,1.02,cx+.34,13.3,1.98,0xf97316,{top:0xfdba74,lx:.7,ly:1,fy:(X,Y,Z)=>{const u=(X-cx+.34)/.68,w=(Z-1.02)/.96;
    if(u>.13&&u<.87&&w>.08&&w<.86){if(u>.34&&u<.66&&w>.18&&w<.72)return(w>.52||(fl(u*14)+fl(w*12))&1)?0xaab2c2:0xd5dbe6;return u<.22?0x11141b:0x232836;}
    return w>.9?0xfb923c:0xea580c;}});
  shadow(cx-.34,12.84,cx+.34,13.3,.74,.06);}
const PHONES=[[27.25,13.07]];   // one orelhão: the lab answers one call at a time
for(const p of PHONES)orelhao(p[0]);
plant(17.5,13.5,0,{seed:8,spread:1.1,w:5.4,len:44,droop:.3});
plant(29.35,19.4,0,{seed:9,len:32});
// the desk right in front of the orelhão is the attendant's: the chat is answered there, the call at the orelhão
const TEST_DESKS=[],CALL_DESKS=[];let ATT_DESK=null;
for(let c=0;c<3;c++){const cx=19.2+c*4;if(c<2)TEST_DESKS.push([cx,15.6]);else ATT_DESK=[cx,15.6];desk(cx,15.6,{mugL:c!==1,pot:0x8a5a32,chair:0x3a3a40});CALL_DESKS.push([cx,18.6]);desk(cx,18.6,{mugR:c===1,chair:0x35506a});}
bin(16.2,19.6,0x8a5a32,0x6a4226,0xa9773f);

// ----- pisos (por último: já conhecem todas as sombras)
grp(0);
faceZ(0,0,17.5,-3.4,10.8,lit(mainFloor));
faceZ(0,14.6,16.9,7.4,10.8,lit(checker));
faceZ(0,18.7,26.6,-3.4,3,lit(kitF));
faceZ(0,16.9,30,3.3,12.3,lit(meetF));
faceZ(0,-1,11.9,11.4,18.9,lit(pinkF));
faceZ(0,11.9,12.7,15.2,16.5,lit(()=>0x6e4a2c));
faceZ(0,17.5,18.7,.15,1.35,lit(()=>0x6e4a2c));
faceZ(0,12.7,16.9,10.8,21,lit(checker));
faceZ(0,16.9,30,12.8,20,lit(lobbyF));

// =====================================================================
//                    contornos, fundo, vinheta, saída
// =====================================================================
const O=new Int32Array(N);
for(let i=0;i<N;i++){const id=ID[i];if(!id){O[i]=-1;continue;}let c=C[i];const o=OUT[id];
  if(o){const x=i%AW,y=(i/AW)|0,z=ZB[i]+.3;
    if((x>0&&ID[i-1]!==id&&ZB[i-1]<z)||(x<AW-1&&ID[i+1]!==id&&ZB[i+1]<z)||(y>0&&ID[i-AW]!==id&&ZB[i-AW]<z)||(y<AH-1&&ID[i+AW]!==id&&ZB[i+AW]<z))c=mul(c,o);}
  O[i]=c;}
function ground(px,py){const sx=(px+.5)/S-OX,sy=(py+.5)/S-OY-EZ,X=(EYY*sx-EYX*sy)/det,Y=(-EXY*sx+EXX*sy)/det;
  const fx=X/2-fl(X/2),fy=Y/2-fl(Y/2);let c=(fx<.03||fy<.03)?0x151f35:0x101829;
  for(const r of SLABS)if(X>r[0]-.3&&X<r[2]+1&&Y>r[1]-.3&&Y<r[3]+1){c=mul(c,.7);break;}
  return c;}
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const img=new ImageData(AW,AH),D=img.data;
for(let y=0,i=0;y<AH;y++)for(let x=0;x<AW;x++,i++){let c=O[i];if(c<0)c=ground(x,y);
  const dx=(x+.5)/AW-.5,dy=(y+.5)/AH-.5,v=1-.6*sm((Math.hypot(dx,dy)*2-.66)/.75);
  D[i*4]=(c>>16&255)*v;D[i*4+1]=(c>>8&255)*v;D[i*4+2]=(c&255)*v;D[i*4+3]=255;}
// What the page uses: the picture (RGBA), the depth of each pixel, the projection and where things are.
window.SCENE={AW,AH,S,EZ,DA,DB,proj,depth:ZB,image:img,blocks:BLOCKS,devDesks:DEV_DESKS,testDesks:TEST_DESKS,callDesks:CALL_DESKS,attendantDesk:ATT_DESK,phones:PHONES};
})();
