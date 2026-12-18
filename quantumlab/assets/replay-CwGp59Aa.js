import{J as x}from"./index-CRAZPLax.js";const E={v:"a*(x^2-4)^2+b*x",re:"exp(-(x+2)^2)",im:"0",A:"0.12",B:"0",n:256,dt:.01,steps:400,L:10,h:1,m:1,mode:"CN",H:"[[0,1],[1,0]]",state:"[1,0]",compare:!0},{PI:w,cos:j,sin:H,sqrt:A,abs:v}=Math,N={abs:v,cos:j,sin:H,sqrt:A,exp:Math.exp,tanh:Math.tanh,log:Math.log,step:e=>+(e>=0)};function k(e){if(typeof e!="string"||e.length>240)throw Error("≤ 240");const i=e.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z]+|\S/g)||[];let t=0;function s(f=0){const p=i[t++];let d;if(p==="-"||p==="+"){const n=s(3);d=(...r)=>p==="-"?-n(...r):n(...r)}else if(p==="("||Object.hasOwn(N,p)){if(p!=="("&&i[t++]!=="(")throw Error("(");const n=s();if(i[t++]!==")")throw Error(")");d=p==="("?n:(...r)=>N[p](n(...r))}else if(p==="x")d=n=>n;else if(p==="a")d=(n,r)=>r;else if(p==="b")d=(n,r,a)=>a;else if(p==="pi")d=()=>w;else if(Number.isFinite(+p))d=()=>+p;else throw Error("⨯ "+(p??"…"));for(;t<i.length;){const n=i[t],r=n==="+"||n==="-"?1:n==="*"||n==="/"?2:n==="^"?3:-1;if(r<f)break;t++;const a=d,o=s(n==="^"?r:r+1);d=(...u)=>{const g=a(...u),y=o(...u);return n==="+"?g+y:n==="-"?g-y:n==="*"?g*y:n==="/"?g/y:g**y}}return d}const c=s();if(t!==i.length)throw Error("⨯ "+i[t]);return c}const b=e=>Number.isFinite(e)&&v(e)<1e8;function l(e,i){if(!e)throw RangeError(i)}const O=e=>e.reduce((i,t)=>i+t,0);function S(e){const i=t=>t.split(",").map(s=>s.trim()?Number(s):NaN);return e.mode==="H"?[[0],[0]]:[i(e.A),i(e.B)]}function M(e){l(!!e&&Object.entries(E).every(([n,r])=>typeof e[n]==typeof r),"Setup");const{mode:i,L:t,m:s,h:c}=e;if(l(["H","FFT","CN"].includes(i)&&[64,128,256,512,1024].includes(e.n),"N"),l(Number.isInteger(e.steps)&&e.steps>=1&&e.steps<=4e3,"1 ≤ steps ≤ 4000"),l(e.dt>=1e-5&&e.dt<=.2,"10⁻⁵ ≤ Δt ≤ 0.2"),l(t>=1&&t<=100&&c>=.01&&c<=100&&s>=.01&&s<=100,"1 ≤ L ≤ 100 · 0.01 ≤ ℏ, m ≤ 100"),l(e.H.length<5e3&&e.state.length<1e3&&e.A.length<=1024&&e.B.length<=1024&&[e.v,e.im,e.re].every(n=>n.length<=240),"H < 5000 · ψ < 1000 · a, b ≤ 1024 · f ≤ 240"),i==="H"){$(e.H,e.state);return}for(const n of[e.v,e.re,e.im])k(n);const[f,p]=S(e),d=f.length*p.length;l(d>=1&&d<=64&&f.every(b)&&p.every(b),"1 ≤ a × b ≤ 64, |a|,|b| < 10⁸"),l(e.steps*e.n*(d+(e.compare?4:0))<=16e6,"N × steps × (runs + refinement) ≤ 16M")}function $(e,i){l(e.length<5e3&&i.length<1e3,"H");const t=JSON.parse(e),s=JSON.parse(i),c=t.length;l(Array.isArray(t)&&c>1&&c<=12&&t.every(r=>Array.isArray(r)&&r.length===c&&r.every(b))&&Array.isArray(s)&&s.length===c&&s.every(b),"2 ≤ dim H ≤ 12"),l(t.every((r,a)=>r.every((o,u)=>o===t[u][a])),"H ≠ Hᵀ");const f=Math.hypot(...s);l(f>1e-12,"|ψ⟩ = 0");const p=x(c,r=>r).map(r=>x(c,a=>+(r===a)));for(let r=0;r<5e3;r++){let a=0,o=1;for(let m=0;m<c;m++)for(let h=m+1;h<c;h++)v(t[m][h])>v(t[a][o])&&(a=m,o=h);if(v(t[a][o])<1e-13)break;const u=.5*Math.atan2(2*t[a][o],t[o][o]-t[a][a]),g=j(u),y=H(u);for(const m of[t,p])for(const h of m)[h[a],h[o]]=[g*h[a]-y*h[o],y*h[a]+g*h[o]];for(let m=0;m<c;m++)[t[a][m],t[o][m]]=[g*t[a][m]-y*t[o][m],y*t[a][m]+g*t[o][m]];t[a][o]=t[o][a]=0}const d=t.map((r,a)=>r[a]),n=d.map((r,a)=>O(s.map((o,u)=>p[u][a]*o/f)));return{u:p,E:d,coeff:n,n:c}}function J(e,i){M(e);const t=f=>JSON.stringify(f),s=i.data.rows;return`# QuantumLab · ${e.mode} · first scan point, sampled potential and normalized initial state
import numpy as np
h,m,dt,steps,dx=${t([e.h,e.m,e.dt,e.steps,e.mode==="H"?1:Number(i.data.metrics.Δx)])}
x=np.array(${t(s.map(f=>f[0]))})
psi=np.array(${t(s.map(f=>f[2]))})+1j*np.array(${t(s.map(f=>f[3]))})
initial=psi.copy()
N=len(psi)
`+(e.mode==="H"?`H=np.array(${JSON.stringify(JSON.parse(e.H))})
E,U=np.linalg.eigh(H)
psi=U@(np.exp(-1j*E*dt*steps/h)*(U.T@psi))
print("E",E)
energy=np.vdot(psi,H@psi).real
`:`V=np.array(${t(s.map(f=>f[1]))})
`+(e.mode==="FFT"?`v=np.exp(-.5j*V*dt/h)
k=2*np.pi*np.fft.fftfreq(N,dx)
kin=np.exp(-.5j*h*dt*k**2/m)
for _ in range(steps):
    psi=v*np.fft.ifft(kin*np.fft.fft(v*psi))
energy=dx*(V@abs(psi)**2+(h*k)**2@abs(np.fft.fft(psi))**2/(2*m*N))
`:`c=-1j*h*dt/(4*m*dx**2)
d=1-2*c+.5j*V*dt/h
for j in range(1,N): d[j]-=c*c/d[j-1]
for _ in range(steps):
    v=psi.copy()
    for j in range(1,N): v[j]-=c*v[j-1]/d[j-1]
    v[-1]/=d[-1]
    for j in reversed(range(N-1)): v[j]=(v[j]-c*v[j+1])/d[j]
    psi=2*v-psi
energy=dx*(V@abs(psi)**2)+h*h*np.sum(abs(np.diff(np.pad(psi,(1,1))))**2)/(2*m*dx)
`))+`print("norm, fidelity",np.vdot(psi,psi).real*dx,abs(np.vdot(initial,psi)*dx)**2)
print("mean, energy",dx*(x@abs(psi)**2),energy)
np.savetxt("final.csv",np.c_[x,psi.real,psi.imag,abs(psi)**2],delimiter=",",header="coordinate,real,imag,density")
`}export{E as b,J as r,M as v};
