function c(e,t,n="text/plain;charset=utf-8"){const a=URL.createObjectURL(typeof t=="string"?new Blob([t],{type:n}):t),o=document.createElement("a");o.href=a,o.download=e,o.click(),setTimeout(()=>URL.revokeObjectURL(a),5e3)}function i(e,t){return"\uFEFF"+e.map(n=>'"'+n.replaceAll('"','""')+'"').join(",")+`
`+t.map(n=>n.join(",")).join(`
`)}const r=e=>typeof e=="string"?e:Math.abs(e)<1e-4&&e!==0||Math.abs(e)>1e5?e.toExponential(4):String(+e.toPrecision(6));export{i as c,c as d,r as n};
