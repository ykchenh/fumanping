// Dev-only generator. Derives lunar month data 1899-12..2101 two independent ways:
//  A) ICU calendars ("chinese" / "dangi")   B) astronomy (Meeus new moons + solar longitude) at UTC+8 / UTC+9
// and prints any disagreement. Emits packed hex: bits 4-15 month 1..12 big(1)/small(0), bit 16 leap month big, bits 0-3 leap month.
const DAY=864e5, rad=Math.PI/180;
const fmt=c=>new Intl.DateTimeFormat('en-u-ca-'+c,{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
function icu(cal){ // walk days, collect month starts
  const f=fmt(cal), out=[]; 
  for(let t=Date.UTC(1900,0,1);t<Date.UTC(2101,3,1);t+=DAY){
    const p=Object.fromEntries(f.formatToParts(new Date(t)).map(x=>[x.type,x.value]));
    if(p.day==='1') out.push({t,m:parseInt(p.month),leap:/bis/.test(p.month)});
  } return out;
}
function deltaT(y){ if(y<1920)return -2.79+1.494119*(y-1900)-.0598939*(y-1900)**2+.0061966*(y-1900)**3-.000197*(y-1900)**4;
 if(y<1941){const t=y-1920;return 21.2+.84493*t-.0761*t*t+.0020936*t**3}
 if(y<1961){const t=y-1950;return 29.07+.407*t-t*t/233+t**3/2547}
 if(y<1986){const t=y-1975;return 45.45+1.067*t-t*t/260-t**3/718}
 if(y<2005){const t=y-2000;return 63.86+.3345*t-.060374*t*t+.0017275*t**3+.000651814*t**4+.00002373599*t**5}
 return 69+(y-2020)*.35; }
function newMoon(k){ const T=k/1236.85,E=1-.002516*T-.0000074*T*T,s=x=>Math.sin(x*rad);
 let J=2451550.09766+29.530588861*k+.00015437*T*T-.00000015*T**3;
 const M=2.5534+29.1053567*k-.0000014*T*T,N=201.5643+385.81693528*k+.0107582*T*T+.00001238*T**3,F=160.7108+390.67050284*k-.0016118*T*T-.00000227*T**3,O=124.7746-1.56375588*k+.0020672*T*T;
 J+=-.4072*s(N)+.17241*E*s(M)+.01608*s(2*N)+.01039*s(2*F)+.00739*E*s(N-M)-.00514*E*s(N+M)+.00208*E*E*s(2*M)-.00111*s(N-2*F)-.00057*s(N+2*F)+.00056*E*s(2*N+M)-.00042*s(3*N)+.00042*E*s(M+2*F)+.00038*E*s(M-2*F)-.00024*E*s(2*N-M)-.00017*s(O)-.00007*s(N+2*M)+.00004*s(2*N-2*F)+.00004*s(3*M)+.00003*s(N+M-2*F)+.00003*s(2*N+2*F)-.00003*s(N+M+2*F)+.00003*s(N-M+2*F)-.00002*s(N-M-2*F)-.00002*s(3*N+M)+.00002*s(4*N);
 const A=[[299.77,.107408,325,-.009173],[251.88,.016321,165],[251.83,26.651886,164],[349.42,36.412478,126],[84.66,18.206239,110],[141.74,53.303771,62],[207.14,2.453732,60],[154.84,7.30686,56],[34.52,27.261239,47],[207.19,.121824,42],[291.34,1.844379,40],[161.72,24.198154,37],[239.56,25.513099,35],[331.55,3.592518,23]];
 for(const[a,b,c,d]of A)J+=c*1e-6*s(a+b*k+(d||0)*T*T);
 const y=2000+T*100; return (J-2440587.5)*DAY-deltaT(y)*1000; }
function sunLon(ms){const y=1970+ms/DAY/365.25,JD=ms/DAY+2440587.5+deltaT(y)/86400,T=(JD-2451545)/36525;
 const L=280.46646+36000.76983*T+.0003032*T*T,M=(357.52911+35999.05029*T)*rad;
 const C=(1.914602-.004817*T)*Math.sin(M)+(.019993-.000101*T)*Math.sin(2*M)+.000289*Math.sin(3*M);
 return ((L+C-.00569-.00478*Math.sin((125.04-1934.136*T)*rad))%360+360)%360;}
function astro(tz){const off=typeof tz==='number'?()=>tz:tz; const ms=[];
 for(let k=-1250;k<1265;k++){const u=newMoon(k),o=off(u)*36e5;ms.push({u,t:Math.floor((u+o)/DAY)*DAY,o});}
 // major-term index at start of each local month
 for(const m of ms)m.z=Math.floor(sunLon(m.t-m.o)/30);
 for(let i=0;i<ms.length-1;i++)ms[i].has=ms[i].z!==ms[i+1].z;
 // month 11 contains lon 270
 const el=[];for(let i=0;i<ms.length-1;i++)if(ms[i].z>=6&&ms[i].z<9&&ms[i+1].z>=9)el.push(i); // z may jump 7->9 (two major terms in one month)
 for(let j=0;j<el.length-1;j++){const a=el[j],b=el[j+1];let leapDone=b-a!==13,m=11;ms[a].m=11;ms[a].leap=false;
  for(let i=a+1;i<b;i++){if(!leapDone&&!ms[i].has){ms[i].m=m;ms[i].leap=true;leapDone=true}else{m=m%12+1;ms[i].m=m;ms[i].leap=false}}}
 return ms.filter(x=>x.m);}
function pack(ms){const s=ms.findIndex(x=>x.m===1&&!x.leap),out=[];let i=s;for(let y=1900;y<=2100;y++){let v=0;do{const len=Math.round((ms[i+1].t-ms[i].t)/DAY),big=len===30;if(ms[i].leap){v|=ms[i].m;if(big)v|=0x10000}else if(big)v|=0x8000>>(ms[i].m-1);i++}while(!(ms[i].m===1&&!ms[i].leap));out.push(v)}return{base:new Date(ms[s].t).toISOString().slice(0,10),out,starts:ms}}
const iso=t=>new Date(t).toISOString().slice(0,10);
const kr=u=>{const y=1970+u/DAY/365.25;return y<1908?8:y<1912?8.5:y<1954.2?9:y<1961.6?8.5:9};
const cn=u=>u<Date.UTC(1929,0,1)?7+45/60+40/3600:8; // Beijing local mean time before 1929
const S={};
for(const[n,cal,tz]of[['CN','chinese',cn],['KR','dangi',kr]]){const A=icu(cal),B=astro(tz).filter(x=>x.t>=A[0].t);S[n]=[A,B];
 const mb=new Map(B.map(x=>[x.t,x]));const bad=A.filter(a=>{const b=mb.get(a.t);return !b||b.m!==a.m||b.leap!==a.leap});
 console.error(n,'ICU vs astro mismatches:',bad.map(a=>{const near=B.find(b=>Math.abs(b.t-a.t)<3*DAY);return iso(a.t)+` icu ${a.m}${a.leap?'L':''} astro ${near&&iso(near.t)} ${near&&near.m}${near&&near.leap?'L':''} nm=${near&&new Date(near.u).toISOString().slice(11,19)}`}));}
// C) widely published table (1900-2049) as third source for CN
const PUB="04bd8,04ae0,0a570,054d5,0d260,0d950,16554,056a0,09ad0,055d2,04ae0,0a5b6,0a4d0,0d250,1d255,0b540,0d6a0,0ada2,095b0,14977,04970,0a4b0,0b4b5,06a50,06d40,1ab54,02b60,09570,052f2,04970,06566,0d4a0,0ea50,16a95,05ad0,02b60,186e3,092e0,1c8d7,0c950,0d4a0,1d8a6,0b550,056a0,1a5b4,025d0,092d0,0d2b2,0a950,0b557,06ca0,0b550,15355,04da0,0a5b0,14573,052b0,0a9a8,0e950,06aa0,0aea6,0ab50,04b60,0aae4,0a570,05260,0f263,0d950,05b57,056a0,096d0,04dd5,04ad0,0a4d0,0d4d4,0d250,0d558,0b540,0b6a0,195a6,095b0,049b0,0a974,0a4b0,0b27a,06a50,06d40,0af46,0ab60,09570,04af5,04970,064b0,074a3,0ea50,06b58,05ac0,0ab60,096d5,092e0,0c960,0d954,0d4a0,0da50,07552,056a0,0abb7,025d0,092d0,0cab5,0a950,0b4a0,0baa4,0ad50,055d9,04ba0,0a5b0,15176,052b0,0a930,07954,06aa0,0ad50,05b52,04b60,0a6e6,0a4e0,0d260,0ea65,0d530,05aa0,076a3,096d0,04afb,04ad0,0a4d0,1d0b6,0d250,0d520,0dd45,0b5a0,056d0,055b2,049b0,0a577,0a4b0,0aa50,1b255,06d20,0ada0".split(',');
const T={};
for(const n of['CN','KR']){const p=pack(S[n][1]);T[n]=p.out.map(v=>v.toString(16).padStart(5,'0'));console.error(n,'base',p.base)}
console.error('CN vs published:',PUB.map((v,i)=>v!==T.CN[i]?`${1900+i} pub ${v} calc ${T.CN[i]}`:'').filter(Boolean));
console.error('KR years differing from CN:',T.KR.filter((v,i)=>v!==T.CN[i]).length);
// D) list near-midnight new moons after 2030 (dT uncertainty)
for(const n of['CN','KR'])console.error(n,'margin<60s:',S[n][1].filter(x=>{const r=(((x.u+x.o*36e5)%DAY)+DAY)%DAY;return Math.min(r,DAY-r)<60000&&x.t>Date.UTC(2000,0,1)}).map(x=>iso(x.t)+' '+new Date(x.u).toISOString().slice(11,19)));
// Historic years follow the calendars actually in force, not modern recomputation.
for(let i=0;i<29;i++)T.CN[i]=PUB[i];
const ik=pack(S.KR[0]).out;for(let i=0;i<12;i++)T.KR[i]=ik[i].toString(16).padStart(5,'0');
console.log(JSON.stringify(T));
