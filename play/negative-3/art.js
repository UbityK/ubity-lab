/* Негатив № 3 — болотная линогравюра. Все контуры и рисунки созданы для игры. */
(function (root) {
  'use strict';
  const W=900,H=360, STEP=176, FX=10,FY=13,FW=528,FH=306;
  const XS=[98,274,450,626,802], YS=[232,239,231,236,230];
  const BIRDS=['heron','king','wader'];
  const names={heron:'Цапля',king:'Зимородок',wader:'Кулик'};
  const poses={rest:'покой',lean:'наклон',wing:'крылья раскрыты'};
  const inks={
    amber:{sky:'#9daea1',warm:'#edc58b',haze:'#ffe1a3',sun:'#fff0b8',hal:'#f9d79c',cloud:'#f7dfb0',far:'#a1a896',bank:'#688b83',tree:'#547970',shallow:'#aac0a5',water:'#769c92',deep:'#506f70',shine:'#e0d9ae',grass:'#456860',reed:'#866e48',tip:'#534c3e',edge:'#263e3c',wood:'#816b50',bark:'#ac9069',silt:'#73938a'},
    mist:{sky:'#809eae',warm:'#c7d4cb',haze:'#e9e9d8',sun:'#f6efd1',hal:'#d8e3d9',cloud:'#e6ebe0',far:'#9baeb0',bank:'#7a9698',tree:'#5d8087',shallow:'#b0c9c4',water:'#90b0b2',deep:'#657e88',shine:'#e1e6d9',grass:'#537775',reed:'#7b7060',tip:'#55534e',edge:'#2d454a',wood:'#7c7970',bark:'#aaa28a',silt:'#819e9f'},
    rose:{sky:'#a59bad',warm:'#eeb7a7',haze:'#fad6ae',sun:'#ffe6b4',hal:'#f5c5a6',cloud:'#f5d6bc',far:'#b09e9c',bank:'#877f89',tree:'#6e747f',shallow:'#b9b4a1',water:'#929c9c',deep:'#656e7a',shine:'#e9d2b7',grass:'#5f6c68',reed:'#8e7258',tip:'#665148',edge:'#353f49',wood:'#897465',bark:'#b49a7c',silt:'#9c9a9c'}
  };
  const stroke='#233b42', birdLight='#e8dfbe';
  let serial=0;
  const uid=()=>'marsh-plate-'+(++serial).toString(36);
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.floor(Number(n)||0)));
  const fix=n=>Math.round(n*10)/10;
  const idPose=p=>Object.prototype.hasOwnProperty.call(poses,p)?p:'rest';
  const colors=k=>Object.prototype.hasOwnProperty.call(inks,k)?inks[k]:inks.amber;
  const path=(d,f,s,w,more='')=>`<path d="${d}" fill="${f||'none'}"${s?` stroke="${s}" stroke-width="${w||1}"`:''}${more?' '+more:''}/>`;
  const line=(d,s,w=1,more='')=>path(d,'none',s,w,more);
  const shape=(d,f,s=stroke,w=1.8)=>path(d,f,s,w);
  const ellipse=(x,y,rx,ry,c,more='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"${more?' '+more:''}/>`;
  // Deterministic spacing of pencil hatches. It affects scenery only, never the rules.
  const unit=(i,a=0)=>{const n=Math.sin(i*44.231 + a*97.333 + 2.19)*19856.3842;return n-Math.floor(n);};
  const grain=(x,y,ds,col,w=1.3,opacity=1)=>`<g transform="translate(${x} ${y})" opacity="${opacity}">${line(ds,col,w)}</g>`;
  const feet=(d,color)=>line(d,stroke,3.8)+line(d,color,1.9);

  function heron(p){
    const wing=p==='wing', lean=p==='lean';
    let h='';
    if(wing){
      // Behind the neck: a foreshortened second wing with a scalloped trailing edge.
      h+=shape('M-7 -50 C1 -57 7 -72 26 -90 Q33 -97 42 -101 L39 -91 L48 -101 Q47 -90 39 -79 L48 -87 Q42 -67 24 -57 L31 -60 Q24 -50 2 -44 Z','#849b98');
      h+=line('M7 -56 Q24 -79 38 -92 M17 -58 Q34 -72 40 -82','#c9ccb4',1.8);
    }
    const legs=lean?'M-14 -37 Q-8 -25 -15 -19 L-12 -3 M3 -38 Q11 -24 7 -18 L8 -3':'M-14 -39 L-13 -23 Q-18 -16 -15 -3 M2 -39 L6 -23 L3 -3';
    h+=feet(legs,'#a8926b');
    h+=feet(lean?'M-12 -3 L-20 -1 M-12 -3 L-5 -1 M-12 -3 L-6 -4 M8 -3 L2 -1 M8 -3 L18 -1':'M-15 -3 L-23 -1 M-15 -3 L-8 -1 M-15 -3 L-8 -4 M3 -3 L-2 -1 M3 -3 L14 -1','#a8926b');
    h+=shape('M-48 -42 L-39 -48 Q-34 -58 -16 -61 Q4 -68 14 -56 C25 -49 13 -36 -1 -35 Q-20 -31 -37 -39 L-45 -34 L-39 -42 Z','#aebdb0');
    h+=line('M-33 -40 Q-17 -35 -5 -39 M-27 -43 Q-17 -40 -11 -41','#e0ddbd',1.5);
    if(!wing){
      h+=shape('M7 -53 Q-2 -65 -21 -58 C-33 -55 -32 -49 -45 -40 L-31 -43 L-36 -38 L-25 -42 L-29 -38 Q-7 -40 7 -53 Z','#788f90');
      h+=line('M-33 -45 Q-21 -48 -13 -53 M-31 -47 Q-21 -53 -10 -55 M-22 -46 Q-10 -50 -5 -53','#c1ccbc',1.7);
    }
    if(lean){
      // Neck extends from shoulders almost horizontally; the bill dips below the head.
      h+=shape('M0 -55 Q13 -69 27 -65 C41 -63 44 -54 51 -52 Q60 -52 63 -45 Q64 -39 57 -37 Q52 -35 47 -43 C40 -51 34 -54 26 -55 Q18 -56 10 -44 L1 -40 Z','#e0dcbf');
      h+=line('M12 -51 Q22 -62 35 -57 M44 -52 Q50 -47 53 -44','#929e91',1.8);
      h+=shape('M58 -45 L78 -29 L59 -39 L54 -42 Z','#d3a753',stroke,1.4);
      h+=line('M61 -42 L75 -31','#826943',.9);
      h+=path('M45 -52 Q51 -55 59 -48 L56 -46 Q51 -49 47 -49 Q38 -53 31 -55 Q39 -55 45 -52Z',stroke);
      h+=ellipse(57,-45,2,2,'#faf0c8')+ellipse(57.4,-45,1,1,stroke);
    }else{
      h+=shape('M0 -55 C3 -65 18 -67 17 -77 C16 -83 5 -86 7 -96 C9 -107 22 -111 32 -106 Q38 -104 37 -100 Q34 -95 27 -97 C20 -100 16 -96 19 -91 C22 -86 30 -83 29 -74 C29 -64 20 -59 17 -53 Q13 -46 15 -42 L10 -46 L9 -40 L6 -44 L1 -40 Z','#e4dfc4');
      h+=line('M9 -52 C12 -64 25 -66 24 -76 M11 -93 Q11 -101 19 -103','#96a495',2);
      h+=shape('M33 -102 L64 -101 L37 -97 L31 -98 Z','#dfae56',stroke,1.4);
      h+=line('M39 -100 L60 -101','#836b44',.9);
      h+=path('M9 -103 Q18 -113 31 -107 L35 -104 L29 -104 Q20 -108 13 -102 L0 -99 L-10 -91 Q-5 -100 9 -103 Z',stroke);
      h+=line('M13 -104 Q1 -109 -11 -99',stroke,1.4);
      h+=ellipse(30,-102.8,2.4,2.3,'#fff0c1')+ellipse(30.6,-102.7,1.1,1.1,stroke);
    }
    if(wing){
      // Wide individual primaries; the gaps are in the outside contour, not painted stripes.
      h+=shape('M8 -52 C0 -57 -10 -69 -18 -88 C-24 -104 -36 -115 -52 -122 Q-59 -125 -65 -124 L-47 -108 L-67 -119 Q-68 -113 -50 -96 L-71 -109 Q-72 -102 -52 -83 L-72 -96 Q-71 -86 -48 -70 L-64 -76 Q-57 -64 -34 -55 Q-13 -43 1 -47 Z','#637f83',stroke,2.2);
      h+=path('M3 -52 Q-15 -61 -26 -87 Q-34 -103 -48 -115 Q-26 -102 -17 -83 Q-8 -64 3 -56 Z','#c3cab7');
      h+=line('M-16 -57 Q-33 -62 -51 -74 M-21 -64 Q-42 -76 -60 -92 M-24 -73 Q-40 -86 -56 -102 M-26 -83 L-48 -109','#b2c0b3',1.7);
      h+=line('M-3 -52 Q-16 -53 -23 -64 M-10 -56 L-18 -68 M-15 -61 L-21 -74','#d5d4ba',1.4);
    }
    return h;
  }
  function king(p){
    const wing=p==='wing',lean=p==='lean';
    let h=feet('M-9 -10 L-9 -3 L-17 -1 M-9 -3 L-4 -1 M5 -10 L5 -3 L12 -1 M5 -3 L0 -1','#d18354');
    h+=`<g${lean?' transform="rotate(-28 -4 -10)"':''}>`;
    if(wing){
      h+=shape('M6 -33 Q-3 -53 -4 -76 Q-5 -88 -13 -97 Q-18 -90 -15 -77 L-21 -88 Q-22 -74 -15 -60 L-23 -71 Q-18 -49 -7 -37 Z','#497f80');
      h+=line('M-6 -48 Q-13 -67 -14 -81','#a5c3a9',1.5);
    }
    h+=shape('M8 -36 Q21 -30 36 -21 L41 -13 L31 -14 L36 -9 L22 -13 L25 -10 L11 -12 L-2 -23 Z','#296775');
    h+=line('M17 -26 L34 -17 M16 -22 L30 -16','#68a9aa',2);
    h+=shape('M-29 -42 C-33 -53 -28 -65 -15 -68 Q5 -77 14 -59 Q18 -53 16 -44 C31 -33 25 -17 11 -10 Q-6 -3 -20 -15 Q-28 -22 -28 -33 Z','#bb734b');
    h+=path('M-23 -43 Q-10 -49 -4 -47 Q-7 -32 11 -16 Q2 -9 -8 -12 Q-24 -17 -25 -32 Z','#d79661');
    h+=path('M-26 -45 Q-16 -48 -9 -44 Q-12 -38 -24 -34 Q-29 -36 -26 -45 Z','#eee1bb');
    h+=shape('M-30 -48 Q-34 -63 -20 -69 Q-6 -78 7 -68 L15 -65 L10 -64 L20 -59 L12 -58 L17 -54 Q13 -52 6 -51 L-2 -44 L-12 -47 L-21 -45 Z','#377c87');
    h+=path('M-30 -51 Q-25 -59 -15 -58 L-7 -54 L-11 -50 L-20 -50 L-25 -46 Z',stroke);
    h+=path('M-10 -51 Q-1 -54 5 -57 Q1 -50 -8 -46 Z',birdLight);
    h+=shape('M-26 -53 L-67 -50 L-26 -44 L-20 -49 Z','#314b51',stroke,1.5);
    h+=line('M-62 -49.7 L-29 -48','#bd9968',1.1);
    h+=ellipse(-20,-53,2.2,2.2,'#faf2d7')+ellipse(-20.2,-52.8,1.1,1.1,stroke);
    h+=line('M-24 -62 l3 -2 M-15 -65 l4 -1 M-6 -66 l4 1 M3 -63 l4 2 M-19 -60 l3 -1 M-9 -61 l3 1','#a8d1c1',2);
    if(wing){
      h+=shape('M3 -42 C8 -54 21 -62 28 -79 Q37 -98 53 -108 Q60 -111 59 -108 L50 -91 L64 -103 Q65 -96 51 -78 L66 -91 Q64 -78 49 -65 L62 -74 Q58 -62 41 -52 L52 -56 Q45 -45 31 -42 L37 -42 Q27 -34 11 -32 Z','#326d7f',stroke,2.1);
      h+=path('M8 -44 Q14 -57 29 -69 L49 -98 Q39 -74 26 -63 Q15 -53 11 -43 Z','#64a3ac');
      h+=line('M17 -42 Q35 -48 49 -62 M19 -48 Q41 -59 53 -77 M23 -55 Q42 -70 54 -91','#a8c8b3',1.7);
      h+=line('M10 -44 l5 -8 M14 -44 l7 -8 M17 -47 l6 -6','#c4d2b6',1.9);
    }else{
      h+=shape('M4 -49 Q15 -47 19 -38 Q20 -31 32 -22 L18 -23 L24 -18 Q10 -20 2 -29 Q-6 -38 4 -49 Z','#367684');
      h+=line('M6 -44 Q13 -39 16 -32 M3 -41 Q7 -35 12 -32 M8 -33 l6 5 M12 -37 l6 6','#8ac0b9',1.8);
    }
    h+=grain(-14,-27,'M0 0 l3 2 M5 4 l3 1 M4 -1 l3 1','#f0c087',1.2);
    return h+'</g>';
  }
  function wader(p){
    const wing=p==='wing',lean=p==='lean';
    let h=feet(lean?'M-10 -35 L-7 -23 L-14 -3 M4 -35 L9 -22 L6 -3 M-14 -3 L-21 -1 M-14 -3 L-7 -1 M6 -3 L15 -1 M6 -3 L1 -1':'M-11 -38 L-10 -23 L-12 -3 M4 -37 L9 -22 L9 -3 M-12 -3 L-20 -1 M-12 -3 L-4 -1 M9 -3 L4 -1 M9 -3 L19 -1','#9d896a');
    if(wing){
      h+=shape('M-7 -54 Q9 -65 24 -83 Q33 -93 42 -97 Q40 -86 27 -73 L38 -81 Q36 -70 20 -59 L27 -62 Q20 -52 7 -49 Z','#a79783');
      h+=line('M0 -54 Q15 -61 31 -81','#e7d5ad',1.5);
    }
    h+=`<g${lean?' transform="rotate(24 -1 -38)"':''}>`;
    h+=shape('M-42 -54 Q-34 -53 -26 -56 Q-10 -65 6 -58 Q12 -58 17 -65 Q25 -72 34 -65 Q40 -60 36 -55 Q32 -50 25 -49 Q22 -37 9 -34 Q-11 -28 -27 -40 L-43 -45 L-36 -47 L-46 -49 Z','#ad9273');
    h+=path('M-37 -45 Q-18 -50 -6 -49 Q6 -48 18 -55 Q25 -60 29 -57 Q31 -53 24 -48 Q19 -35 3 -34 Q-14 -32 -28 -41 Z','#e4d7b6');
    h+=shape('M34 -61 Q48 -62 59 -57 Q69 -52 72 -44 Q62 -52 55 -54 Q45 -57 34 -56 Z','#394747',stroke,1.25);
    h+=line('M35 -59 Q50 -59 61 -53','#9f8966',.9);
    h+=path('M11 -57 Q16 -67 25 -68 Q32 -69 36 -63 Q27 -66 22 -62 L15 -55 Z','#766d5c');
    h+=line('M16 -58 Q26 -65 34 -62','#f0e2ba',2.6);
    h+=ellipse(30,-60,2.4,2.4,stroke)+ellipse(30.6,-60.6,.7,.7,'#fcf1d0');
    if(!wing){
      h+=shape('M8 -54 Q-1 -62 -17 -57 Q-28 -54 -40 -48 Q-35 -45 -20 -45 L-26 -42 Q-5 -42 8 -54 Z','#917d64');
      h+=line('M-33 -48 L-28 -48 M-22 -51 l4 1 M-16 -53 l4 1 M-10 -54 l4 1 M-24 -46 l4 -1 M-15 -48 l4 -1','#ebd7aa',2.1);
    }else{
      h+=shape('M4 -49 Q-9 -53 -18 -71 Q-30 -94 -48 -102 L-58 -106 L-42 -88 L-60 -100 Q-58 -91 -44 -78 L-62 -88 Q-57 -77 -42 -67 L-57 -74 Q-49 -62 -33 -57 L-41 -58 Q-23 -44 -3 -45 Z','#8f7966',stroke,2.1);
      h+=path('M-1 -50 Q-15 -56 -22 -72 Q-30 -90 -45 -98 Q-39 -90 -32 -80 Q-23 -65 -18 -58 Q-13 -50 -1 -48 Z','#e8d6ac');
      h+=line('M-20 -54 Q-34 -59 -47 -68 M-25 -62 L-49 -80 M-32 -73 L-49 -91','#d7c59f',1.6);
    }
    h+=line('M7 -44 l2 1 M11 -45 l1 1 M3 -42 l2 .6 M14 -47 l2 1','#a69372',1.6);
    return h+'</g>';
  }
  const bird=(id,pose)=>({heron,king,wader}[id])(idPose(pose));
  function defs(u,c){
    const grad=(name,list)=>`<linearGradient id="${u}-${name}" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">${list.map(v=>`<stop offset="${v[0]}" stop-color="${v[1]}"/>`).join('')}</linearGradient>`;
    return '<defs>'+grad('sky',[[0,c.sky],[.56,c.warm],[1,c.haze]])+grad('water',[[0,c.shallow],[.49,c.water],[1,c.deep]])+
      `<pattern id="${u}-paper" patternUnits="userSpaceOnUse" width="19" height="17">${path('M1 4h3m8 7h1m-6 4h2','none','#f8f6dd',.65)}${line('M16 3h1m-13 8h1','#344a47',.55)}</pattern>`+
      `<pattern id="${u}-engrave" patternUnits="userSpaceOnUse" width="11" height="9">${line('M-3 10 L3 6 M3 10 L12 4 M10 10 L13 8',c.haze,.8)}</pattern></defs>`;
  }
  function reedClump(x,y,height,seed,c,front){
    let h='';const n=front?13:7, ink=front?c.grass:c.tree;
    for(let i=0;i<n;i++){
      const a=unit(i,seed),b=unit(i+70,seed),d=unit(i+17,seed);
      const ox=fix((a-.5)*(front?16:21)),tx=fix((i/(n-1)-.5)*(front?48:29)+(b-.5)*5);
      const ht=fix(height*(.33+.67*(1-Math.abs(i/(n-1)-.5)*.8)*(.58+.42*d)));
      if(i%3===0){
        const ex=fix(ox+tx*.72);
        h+=line(`M${ox} 1 Q${fix(ox+tx*.2)} ${fix(-ht*.62)} ${ex} ${-ht}`,front?c.reed:ink, front?1.7:1.1);
        const rx=fix(ex+(tx-ox)*.075),ry=fix(-ht-(front?6:3));
        h+=line(`M${ex} ${fix(-ht+1)} L${rx} ${ry}`,front?c.tip:ink,front?3.5:1.8);
        h+=line(`M${rx} ${ry} l${fix((tx-ox)*.035)} ${front?-4:-2}`,ink,front?.9:.6);
      }else{
        const bend=fix(tx-ox),tip=fix(tx+(b-.5)*12);
        h+=path(`M${ox} 2 Q${fix(ox+bend*.23)} ${fix(-ht*.68)} ${tip} ${-ht} Q${fix(ox+bend*.42)} ${fix(-ht*.56)} ${fix(ox+1.6)} 2 Z`,ink);
      }
    }
    return `<g transform="translate(${x} ${y})">${h}</g>`;
  }
  function wood(x,y,c,j){
    const deep=c.edge,hi=c.bark;
    let s='';
    s+=ellipse(0,53,24,3.8,c.deep,'opacity=".33"');
    s+=path('M-10 48 Q-7 54 -11 59 L4 60 L-6 63 L7 62 L4 58 L9 57 L7 50Z',c.edge,null,null,'opacity=".4"');
    s+=path('M-11 0 Q-10 -3 1 -3 Q10 -3 12 0 L10 50 Q5 54 -8 51 L-10 49 Z',deep);
    s+=path('M-8 0 Q-2 -2 6 0 L4 49 Q-1 51 -7 49 Z',c.wood);
    s+=path('M-7 0 Q-4 -1 -2 0 Q-5 10 -4 17 L-5 35 L-7 43 Z',hi);
    s+=line('M4 4 Q0 12 3 19 Q5 24 2 31 L1 46 M7 11 L6 24 M-4 24 Q-2 28 -4 32 M-6 38 L-5 46',deep,1.05);
    if(j%2===0){s+=line('M-2 9 Q3 12 0 16 Q-4 13 -2 9 M-2 12 L-1 14',deep,.85);}
    s+=ellipse(.2,-.25,11,2.1,hi)+line('M-8 -.6 Q-2 -2.3 7 -.7',deep,.85);
    s+=line('M-23 51.3 Q-15 49.7 -10 51 M10 51 Q24 49.7 34 52 M-28 55 Q-11 57 1 54.8 M7 56 Q14 53.8 25 55 M-11 64 Q-7 65 -1 64',c.shine,1.5,'opacity=".81"');
    return `<g data-pile="${j+1}" transform="translate(${x} ${y})">${s}</g>`;
  }
  function landscape(u,c,palette,t){
    const sx=(palette==='mist'?315:palette==='rose'?596:677), sy=(palette==='rose'?118:palette==='mist'?101:99)-t*1.25;
    let h=`<rect width="900" height="207" fill="url(#${u}-sky)"/>`;
    h+=ellipse(sx,sy,62,62,c.hal,'opacity=".25"')+ellipse(sx,sy,47,47,c.haze,'opacity=".31"')+ellipse(sx,sy,34,34,c.sun);
    // Long cloud banks: alternation of reserved paper and individual carved lines.
    h+=path('M-9 68 C46 67 61 58 98 62 Q118 51 149 55 Q178 53 198 61 Q220 62 247 65 L276 66 Q233 69 189 67 Q142 64 107 69 L24 72 Z',c.cloud,null,null,'opacity=".48"');
    h+=path('M380 47 Q419 42 446 44 Q461 37 479 40 Q512 32 533 39 Q558 38 578 44 L630 45 Q617 49 586 49 Q542 45 499 49 L424 49 Z',c.cloud,null,null,'opacity=".46"');
    h+=path('M561 109 Q583 105 608 106 Q631 98 655 104 Q681 104 705 107 L746 109 Q708 112 685 110 Q650 109 627 112 L592 112 Z',c.cloud,null,null,'opacity=".67"');
    h+=line('M-4 77 Q68 73 123 75 M161 73 Q206 71 238 72 M409 53 Q451 51 471 52 M510 54 Q555 50 600 53 M731 59 Q788 53 838 57 M746 63 Q776 60 785 61 M29 118 Q65 116 90 117 M617 116 Q650 113 685 115 M312 86 Q337 84 350 85',c.cloud,1.4,'opacity=".76"');
    let air='';for(let i=0;i<38;i++){const x=fix(unit(i,3)*W),y=fix(24+unit(i,4)*133),l=fix(4+unit(i,5)*14);air+=`M${x} ${y}q${fix(l*.45)} -0.8 ${l} -.4 `;}
    h+=line(air,c.cloud,.85,'opacity=".45"');
    // Shallow, far-away land stays deliberately much quieter than the foreground birds.
    h+=path('M0 166 Q25 157 52 159 Q77 146 99 154 Q133 139 161 152 Q190 147 214 154 Q263 158 295 149 Q325 142 359 151 Q384 139 415 149 Q449 140 473 148 Q503 146 524 154 Q560 160 604 152 Q626 146 646 151 Q671 146 695 153 Q739 152 771 142 Q796 130 814 138 Q833 123 860 133 Q883 126 900 133 L900 197 H0Z',c.far,null,null,'opacity=".68"');
    h+=line('M13 163 Q34 156 49 159 M104 153 Q127 145 146 150 M310 148 Q332 145 349 150 M380 148 Q400 144 413 149 M781 143 Q799 134 811 139 M834 132 Q848 129 862 133',c.haze,1.3,'opacity=".58"');
    // Two distant islands, made from grouped hand-cut scallops rather than repeated icons.
    const isl1='M-10 180 L-10 167 Q2 164 14 164 Q13 158 20 159 Q24 150 31 156 Q33 149 38 151 Q43 143 49 151 Q56 144 60 153 Q69 153 68 159 Q77 152 83 158 Q95 154 101 161 Q117 154 128 161 Q138 157 148 161 Q160 160 167 165 Q189 162 215 171 Q235 170 260 175 L315 180Z';
    const isl2='M486 181 Q517 176 541 176 Q553 172 566 174 Q578 167 585 170 Q591 162 598 169 Q604 164 612 171 Q626 164 630 171 Q647 165 660 170 Q671 164 686 169 Q693 158 700 166 Q711 155 722 162 Q728 150 736 155 Q747 145 758 155 Q767 148 776 156 Q786 146 797 155 Q814 149 823 156 Q841 142 851 150 Q855 141 866 148 Q879 140 894 147 L910 144 L910 183Z';
    h+=path(isl1,c.bank)+path(isl2,c.bank)+path(isl1,`url(#${u}-engrave)`,null,null,'opacity=".38"')+path(isl2,`url(#${u}-engrave)`,null,null,'opacity=".4"');
    h+=path('M0 173 Q39 164 66 169 Q111 166 144 173 Q179 171 207 176L246 179 Q184 178 148 181 H0 Z M686 173 Q726 166 752 170 Q779 164 808 167 Q834 160 859 161 Q885 154 900 157 L900 181 H645Z',c.tree,null,null,'opacity=".8"');
    h+=`<rect y="181" width="900" height="179" fill="url(#${u}-water)"/>`;
    h+=path('M0 180 Q84 177 157 179 Q226 183 275 181 Q350 178 423 181 Q465 179 521 180 Q578 176 636 179 Q694 181 757 177L900 176V183Q825 180 768 183Q682 186 624 183Q540 183 488 185Q416 182 332 185Q278 184 213 185Q124 181 61 184Q23 185 0 184Z',c.shallow);
    h+=line('M2 183 Q68 181 113 183 M164 186 Q208 185 225 186 M273 181 Q313 179 355 181 M398 183 Q431 181 460 183 M524 183 Q554 181 584 182 M655 183 Q706 181 741 182 M786 181 Q840 179 901 181',c.haze,1.2,'opacity=".91"');
    // A broken column of dawn light. Lines taper and separate toward the viewer.
    let gleam='';for(let i=0;i<25;i++){const yy=fix(186+i*4.9),span=20+i*2.7;
      const xx=fix(sx+(unit(i,11)-.5)*span*1.7),v=fix(7+unit(i,12)*span*.72);
      gleam+=`M${xx} ${yy}q${fix(v*.46)} -1 ${v} -.5 `;}
    h+=line(gleam,c.sun,1.9,'opacity=".67"');
    const river='M-3 203 Q85 186 153 201 Q191 206 239 202 Q315 199 352 207 Q279 207 241 212 Q179 219 113 208 Q62 200 -3 212Z M388 229 Q462 218 517 224 Q574 228 635 218 Q682 211 742 216 Q673 216 626 224 Q565 236 504 229 Q460 225 388 234Z M105 271 Q180 259 237 267 Q287 277 355 263 Q420 254 461 258 Q411 259 371 269 Q309 286 245 275 Q178 264 105 275Z M605 292 Q680 276 741 284 Q818 291 900 272V280Q819 299 747 290Q679 282 605 298Z';
    h+=path(river,c.silt,null,null,'opacity=".66"');
    let darkRip='',brightRip='';
    for(let i=0;i<115;i++){
      const v=unit(i,15),y=fix(187+v*v*165),x=fix(unit(i,14)*W),l=fix(4+unit(i,16)*(16+v*22));
      const d=`M${x} ${y}q${fix(l*.45)} ${fix(-(v+.45))} ${l} ${fix(.15-v*.4)} `;
      if(i%4===0)darkRip+=d;else brightRip+=d;
    }
    h+=line(darkRip,c.deep,1.05,'opacity=".64"')+line(brightRip,c.shine,1.05,'opacity=".69"');
    // Low reed-islets provide overlapping depth; their tips do not masquerade as extra birds.
    h+=path('M0 208 Q26 196 51 200 Q68 199 82 204 Q92 205 113 205 L94 209 Q60 206 37 210 L0 215Z M782 203 Q807 199 830 200 Q854 192 881 197 L900 195V205Q867 203 841 206Z',c.grass,null,null,'opacity=".76"');
    for(const a of [[5,207,36,2],[20,205,27,6],[46,203,21,5],[64,205,16,7],[836,201,23,9],[857,200,30,11],[880,199,39,12],[899,201,30,17]]) h+=reedClump(...a,c,false);
    h+=line('M11 213 Q37 209 66 211 M72 208 L89 207 M817 207 Q847 203 866 205 M877 205h21',c.shine,1.5);
    return h;
  }
  function margins(c){
    let s='';
    // Very near bank is kept to the bottom corners so even the side posts remain readable.
    s+=path('M0 323 Q14 318 24 322 Q40 323 48 330 L75 332 Q55 333 43 333 Q28 329 0 334Z M850 340 Q873 334 881 337 Q894 332 902 333V347Q871 340 845 344Z',c.grass);
    for(const a of [[-2,329,75,18],[11,328,58,14],[29,329,41,20],[45,331,25,22],[865,341,32,28],[882,339,50,24],[895,338,70,26],[907,340,65,21]])s+=reedClump(...a,c,true);
    s+=line('M7 334 Q34 330 52 335 M46 337 Q57 335 68 336 M857 344 Q870 342 881 344 M883 346 Q896 344 901 345',c.shine,1.5);
    return s;
  }
  function overlay(frame,c){
    const l=FX+STEP*frame,r=l+FW,b=FY+FH;
    let h=`<g data-optics="viewfinder"><path d="M0 0H900V360H0ZM${l} ${FY} V${b} H${r} V${FY}Z" fill="#172e35" fill-opacity=".31" fill-rule="evenodd"/>`;
    const corner=`M${l} ${FY+24}V${FY}H${l+30} M${r-30} ${FY}H${r}V${FY+24} M${r} ${b-24}V${b}H${r-30} M${l+30} ${b}H${l}V${b-24}`;
    h+=line(`M${l} ${FY}H${r}V${b}H${l}Z`,c.edge,1.4,'opacity=".63"');
    h+=line(corner,'#1c3238',6,'opacity=".56"')+line(corner,'#fff0c7',3.3);
    h+=line(`M${l+FW/2} ${FY}v7 M${l+FW/2} ${b}v-7 M${l} ${FY+FH/2}h7 M${r} ${FY+FH/2}h-7`,'#ffecbc',2.2);
    for(let i=0;i<5;i++){
      const active=i>=frame&&i<frame+3,x=XS[i];
      h+=`<g data-pile-label="${i+1}" transform="translate(${x} 339)"><rect x="-16.5" y="-14.4" width="33" height="28.8" rx="8" fill="${active?'#233c3c':'#31494a'}" stroke="${active?'#f1deb3':'#9aa99b'}" stroke-width="${active?1.85:1.1}"/><text x="0" y="1" dominant-baseline="central" text-anchor="middle" style="font: bold 22px monospace;fill:${active?'#fff0cd':'#d0d5bf'}">${i+1}</text></g>`;
    }
    return h+'</g>';
  }
  const valid=(birds,id)=>birds&&birds[id]&&Number.isInteger(birds[id].post)&&birds[id].post>=0&&birds[id].post<=4;
  function plate(data,photograph){
    const {birds,palette}=data||{};const f=clamp(data&&data.frame,0,2),t=clamp(data&&data.t,0,12),c=colors(palette),u=uid(),l=FX+STEP*f;
    const hit=id=>valid(birds,id)&&(!photograph||(birds[id].post>=f&&birds[id].post<f+3));
    const seen=BIRDS.filter(hit), desc=seen.map(id=>`${names[id]}: свая ${birds[id].post+1}, ${poses[idPose(birds[id].pose)]}`).join('; ');
    const title=(photograph?'Снимок':'Видоискатель')+`, сваи ${f+1}–${f+3}. `+(desc||'В кадре птиц нет.');
    const box=photograph?`${l} ${FY} ${FW} ${FH}`:`0 0 ${W} ${H}`;
    let s=`<svg xmlns="http://www.w3.org/2000/svg" data-marsh="${photograph?'print':'panorama'}" role="img" focusable="false" aria-labelledby="${u}-title" width="100%" viewBox="${box}" overflow="hidden" preserveAspectRatio="xMidYMid meet" style="display:block;max-width:100%" stroke-linecap="round" stroke-linejoin="round"><title id="${u}-title">${title}</title>${defs(u,c)}${landscape(u,c,palette,t)}`;
    for(let j=0;j<5;j++)if(!photograph||(j>=f&&j<f+3))s+=wood(XS[j],YS[j],c,j);
    for(const id of seen){const b=birds[id];s+=`<g data-bird="${id}" data-post="${b.post+1}" data-pose="${idPose(b.pose)}" transform="translate(${XS[b.post]} ${YS[b.post]})">${bird(id,b.pose)}</g>`;}
    s+=margins(c)+`<rect width="${W}" height="${H}" fill="url(#${u}-paper)" opacity=".26" pointer-events="none"/>`;
    if(!photograph)s+=overlay(f,c);
    return s+'</svg>';
  }
  function stamp(id,pose){
    const k=BIRDS.indexOf(id)>=0?id:'heron',p=idPose(pose),u=uid();
    // Species and pose-specific framing keeps the bill and fully opened primaries legible.
    const boxes={heron:{rest:'-54 -118 126 123',lean:'-55 -76 140 81',wing:'-78 -132 150 137'},king:{rest:'-73 -80 121 85',lean:'-95 -93 144 121',wing:'-73 -117 147 122'},wader:{rest:'-53 -76 132 81',lean:'-52 -91 140 101',wing:'-69 -113 148 118'}};
    return `<svg xmlns="http://www.w3.org/2000/svg" data-marsh="stamp" data-bird="${k}" data-pose="${p}" width="100%" viewBox="${boxes[k][p]}" role="img" focusable="false" aria-labelledby="${u}-title" preserveAspectRatio="xMidYMid meet" style="display:block;max-width:100%" stroke-linecap="round" stroke-linejoin="round"><title id="${u}-title">${names[k]}: ${poses[p]}</title>${bird(k,p)}</svg>`;
  }
  root.MarshArt=Object.freeze({panorama:data=>plate(data,false),print:data=>plate(data,true),stamp});
})(window);
