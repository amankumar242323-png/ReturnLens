const icons={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
 qc:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12l3 3 5-6',
 menu:'M3 6h18M3 12h18M3 18h18',close:'M6 6l12 12M18 6L6 18',plus:'M12 5v14M5 12h14',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',model:'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 cal:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1',
 next:'M9 6l6 6-6 6',export:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4',
 upload:'M12 16V3m-5 5 5-5M12 3l5 5M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7.8v.1',
 check:'M5 12l4 4L19 6',fast:'M13 2L4 14h7l-1 8 10-13h-8z',rupee:'M6 4h13M6 9h13M6 4h4a5 5 0 010 10H6l9 7',
 photo:'M3 3h18v18H3zM3 17l5-4 3 3 5-6 5 5M8 8h.1',edit:'M4 16L16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
 scan:'M3 8V3h5M16 3h5v5M3 16v5h5M16 21h5v-5M7 8v8M10 8v8M14 8v8M17 8v8',
 db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
 history:'M4 4v6h6M4 10a8 8 0 118 10 8 8 0 01-7-4M12 8v4l3 2'
};
const ic=(k,n=18)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[k]}"/></svg>`;
const logo=`<svg width="34" height="36" viewBox="0 0 36 38" aria-hidden="true"><path fill="#628aff" d="M18 0 34 9 18 18 2 9Z"/><path fill="#3262f9" d="M2 12 16.4 20.4 16.4 37 2 28.5Z"/><path fill="#85e5ff" d="M19.6 20.4 34 12 34 21 27.8 24.6 27.8 29 19.6 33.6Z"/><path fill="#fff" d="M19.6 37v-5.8l14.4-8.4v5.8Z"/></svg>`;
const productsSVG={
 headphones:'<path d="M15 48V36C15 3 65 3 65 36V49" fill="none" stroke="#242b3c" stroke-width="8"/><path d="M15 40V33C18 4 62 4 65 33V40" fill="none" stroke="#798598" stroke-width="2"/><g transform="rotate(-15 21 50)"><rect x="10" y="37" width="18" height="30" rx="9" fill="#32394a"/><rect x="19" y="34" width="13" height="35" rx="6" fill="#101628"/><path d="M15 42v16" stroke="#717e95" stroke-width="3"/></g><g transform="rotate(15 59 50)"><rect x="52" y="37" width="18" height="30" rx="9" fill="#32394a"/><rect x="48" y="34" width="13" height="35" rx="6" fill="#101628"/><path d="M65 42v16" stroke="#778497" stroke-width="3"/></g>',
 watch:'<g transform="rotate(18 40 40)"><rect x="27" y="3" width="26" height="74" rx="8" fill="#76849b"/><rect x="17" y="16" width="46" height="48" rx="13" fill="#424c60"/><rect x="20" y="19" width="40" height="42" rx="11" fill="#0d1925"/><circle cx="40" cy="40" r="15" fill="none" stroke="#61eac0" stroke-width="4" stroke-dasharray="77 22"/><circle cx="40" cy="40" r="9" fill="none" stroke="#6983ff" stroke-width="4" stroke-dasharray="43 18"/><path d="M40 30v10l8 4" fill="none" stroke="white" stroke-width="2"/></g>',
 speaker:'<g transform="rotate(-22 40 40)"><rect x="5" y="21" width="70" height="38" rx="15" fill="#1b2030"/><rect x="12" y="21" width="54" height="38" rx="9" fill="#465268"/><path d="M17 23v33m6-34v36m6-36v36m6-36v36m6-36v36m6-36v36m6-36v36m6-36v36" stroke="#8192a3" stroke-width="2" stroke-dasharray="2 2"/><rect x="31" y="34" width="17" height="12" rx="2" fill="#eb612d"/></g>',
 phone:'<g transform="rotate(12 40 40)"><rect x="20" y="5" width="40" height="69" rx="8" fill="#1f2543"/><rect x="23" y="8" width="34" height="63" rx="5" fill="#96b1fc"/><path d="M23 62Q31 14 57 24v45H25Z" fill="#536cdd"/><rect x="34" y="9" width="12" height="3" rx="2" fill="#222"/></g>',
 mouse:'<g transform="rotate(32 40 40)"><rect x="17" y="8" width="46" height="64" rx="23" fill="#283549"/><rect x="19" y="8" width="39" height="61" rx="20" fill="#4a586a"/><path d="M20 36h38M39 10v26" stroke="#131c31" stroke-width="2"/><rect x="36" y="18" width="6" height="13" rx="3" fill="#11192a"/></g>',
 shoe:'<path fill="#23468e" d="M9 27Q14 37 27 33L35 25Q48 43 68 46L74 55Q53 63 7 55Z"/><path fill="#fff" d="M7 52Q40 57 74 52v6Q53 65 6 59Z"/><path stroke="#84cded" stroke-width="4" d="M21 39l-5 10m14-10-5 11m14-11-5 12"/><path stroke="white" stroke-width="2" d="M40 31l-8 4m14 2-8 4m15 1-8 4"/>',
 earbuds:'<rect x="11" y="28" width="58" height="42" rx="17" fill="#b3c1d7"/><rect x="12" y="28" width="56" height="39" rx="17" fill="#fff"/><path stroke="#a9b8d2" stroke-width="2" d="M12 44h56"/><circle cx="40" cy="53" r="2" fill="#27b393"/><path d="M28 31v-12m24 12v-12" stroke="#c9d5e9" stroke-width="9" stroke-linecap="round"/><g fill="#fff" stroke="#becce0" stroke-width="1.7"><circle cx="24" cy="16" r="9"/><circle cx="56" cy="16" r="9"/></g>',
 tee:'<path fill="#43736e" d="M28 11Q40 21 52 11L74 24 65 41 57 37 58 68 22 68 23 37 15 41 6 24Z"/><path fill="none" stroke="#83aca7" stroke-width="4" d="M27 12Q40 31 53 12"/><path fill="#79a69f" d="M42 32h10v10l-5 2-5-2Z"/>',
 box:'<path fill="#bc8957" d="M10 25l30-14 30 14v33L40 72 10 58Z"/><path fill="#e5ac72" d="M10 25l30 14v33L10 58Z"/><path fill="#ffda9f" d="M10 25l30-14 30 14-30 14Z"/><path fill="#fff3cf" d="M20 20l8-4 30 14v15l-8 4V34Z"/>'
};
const art=name=>`<svg viewBox="0 0 80 80" class="product" aria-hidden="true">${productsSVG[name]||productsSVG.box}</svg>`;
