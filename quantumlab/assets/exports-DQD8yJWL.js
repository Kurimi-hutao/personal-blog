import{j as e,r as g}from"./index-XHzZgxZG.js";import{d as h,c as f,n as j}from"./util-DM8BV8y1.js";import{P as v}from"./plot-gfg55m6a.js";import{M as b}from"./math-BeKAnx-u.js";function y(n,c){const{rows:s,columns:i}=n.data,p={hydrogen:"P/a0^(-1)",circuit:"P",chsh:"E",decoherence:"coherence_l1",spin:"z",tunnel:"density",resonance:"density",infinite:"density",finite:"density",oscillator:"density",sandbox:"density"},a=Math.min(c??Math.max(1,i.indexOf(p[n.id])),i.length-1),l=n.id==="chsh",r=n.id==="gaussian"&&i[a]==="momentum_density"?i.indexOf("momentum"):0,u=l?"1 AB · 2 AB′ · 3 A′B · 4 A′B′":i[r],o=s.map((m,x)=>l?x+1:m[r]);return{i:a,x:o,xlabel:u}}function N({data:n,other:c}){return e.jsx("div",{className:"metrics",children:Object.entries(n.metrics).map(([s,i])=>e.jsxs("div",{children:[e.jsx("span",{children:s}),e.jsx("strong",{children:j(i)}),c&&e.jsx("i",{children:j(c.metrics[s]??"—")})]},s))})}function S({r:n,tr:c,other:s}){const[i,p]=g.useState(),{rows:a,columns:l}=n.data,{x:r,xlabel:u,i:o}=y(n,i),m=s&&y(s,i),x=s&&s.id===n.id&&m&&l.join()===s.data.columns.join()&&r.length===m.x.length&&r.every((t,d)=>t===m.x[d]);return e.jsxs("article",{className:"report",children:[e.jsxs("div",{className:"printTitle",children:["QuantumLab　 /　 ",c("实验报告","Laboratory report")]}),e.jsx("h2",{children:n.title}),e.jsxs("small",{children:[n.project," · ",n.date," · v",n.version]}),e.jsx("p",{children:n.note}),e.jsx("p",{children:e.jsx(b,{text:n.method})}),e.jsxs("code",{children:[JSON.stringify(n.p)," · t = ",j(n.t)]}),s&&e.jsxs("p",{children:[c("右列对照","Reference column")," · ",s.date," ",e.jsx("br",{}),e.jsxs("code",{children:[JSON.stringify(s.p)," · t = ",j(s.t)]})]}),e.jsx(N,{data:n.data,other:s?.data}),a.length>1&&o>0&&e.jsxs(e.Fragment,{children:[e.jsx("select",{"aria-label":"Y",value:o,onChange:t=>p(+t.target.value),children:l.slice(1).map((t,d)=>t!=="momentum"&&e.jsx("option",{value:d+1,children:t},d))}),e.jsx(v,{x:r,series:[{name:l[o],y:a.map(t=>t[o])},...x?[{name:c("对照","Reference"),y:s.data.rows.map(t=>t[o]),dash:!0}]:[]],xlabel:u,ylabel:l[o]},o),s&&!x&&e.jsx("small",{children:c("采样坐标不同，仅显示本次曲线。","Different sample coordinates. Only the current curve is shown.")})]}),n.analysis&&e.jsxs("p",{children:[e.jsx("b",{children:c("分析与检验","Analysis and checks")}),e.jsx("br",{}),e.jsx(b,{text:n.analysis})]}),e.jsxs("small",{children:[n.system," · ",a.length," × ",l.length]})]})}function P({r:n,tr:c}){const s=n.id,i=n.python;function p(){const a=t=>t.replace(/[\\%$#&_{}~^]/g," ").replace(/[\r\n]/g," "),{rows:l,columns:r}=n.data,{x:u,xlabel:o,i:m}=y(n),x=l.length<2?"":l.flatMap((t,d)=>t.length>1&&d%Math.ceil(l.length/500)===0&&t.every(Number.isFinite)?["("+u[d]+","+t[m]+")"]:[]).join(" ");h(s+".tex",String.raw`\documentclass{ctexart}
\usepackage{pgfplots}
\pgfplotsset{compat=1.18}
\begin{document}
\section*{QuantumLab · ${a(n.title)}}
${a(n.date)} · v${n.version}

${a(n.note)}

${a(n.method)}

${a(n.analysis??"")}

${a(JSON.stringify(n.p))} · t = ${n.t}

${Object.entries(n.data.metrics).map(([t,d])=>a(t)+" = "+a(j(d))).join(`

`)}

${x?String.raw`\begin{tikzpicture}\begin{axis}[xlabel={${a(o)}},ylabel={${a(r[m])}}]
\addplot+[no marks] coordinates {${x}};
\end{axis}\end{tikzpicture}`:""}
\end{document}`)}return e.jsxs("div",{className:"row exports",children:[e.jsx("button",{className:"btn",onClick:()=>h(s+".csv",f(n.data.columns,n.data.rows),"text/csv"),children:"CSV"}),e.jsx("button",{className:"btn",onClick:()=>h(s+".json",JSON.stringify(n),"application/json"),children:"JSON"}),i&&e.jsxs(e.Fragment,{children:[e.jsx("button",{className:"btn",onClick:()=>h(s+".py",i),children:"Python"}),e.jsx("button",{className:"btn",onClick:()=>h(s+".ipynb",JSON.stringify({cells:[{cell_type:"code",execution_count:null,metadata:{},outputs:[],source:i.match(/[^\n]*\n|[^\n]+$/g)??[]}],metadata:{kernelspec:{display_name:"Python 3",language:"python",name:"python3"}},nbformat:4,nbformat_minor:4})),children:"Jupyter"})]}),e.jsx("button",{className:"btn",onClick:p,children:"LaTeX"}),e.jsx("button",{className:"btn",onClick:()=>window.print(),children:c("打印 / PDF","Print / PDF")})]})}export{P as E,N as M,S as R};
