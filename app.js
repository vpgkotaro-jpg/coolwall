(function () {
  'use strict';
  const L = window.CoolWallLogic;
  const DEFAULT_MATERIALS = window.CoolWallMaterials;
  const STORAGE_KEY = 'coolwall.v1';
  const EXAMPLE = {length:25,width:20,height:15,inside:0,outside:30,ice:1.5,hours:24,reuses:20,distance:300,freight:0.1,hi:8,ho:10,singleUse:false};
  const clone = value => JSON.parse(JSON.stringify(value));
  const $ = id => document.getElementById(id);
  const escape = value => String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = (value,digits=2) => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}) : 'Not available';
  const colors = ['#225da9','#7f4398','#007b78','#9a4c16','#536d1c','#824c65','#695b42','#414c9f'];
  let job = clone(EXAMPLE), materials = clone(DEFAULT_MATERIALS), selected = 'vip', baseline = 'eps';
  let results = [], sortKey = 'carbonPerTrip', sortDirection = 1, storageAvailable = true;
  let restored = false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      let saved;
      try { saved = JSON.parse(raw); } catch (_) { saved = null; }
      if (saved && saved.version === 1 && saved.job && !Object.keys(L.validateInputs(saved.job)).length &&
          Array.isArray(saved.materials) && saved.materials.length === 8 &&
          saved.materials.every(m => m && !Object.keys(L.validateMaterial(m)).length) &&
          new Set(saved.materials.map(m => m.id)).size === 8) {
        job = saved.job; materials = saved.materials;
        selected = materials.some(m => m.id === saved.selected) ? saved.selected : materials[0].id;
        baseline = materials.some(m => m.id === saved.baseline) ? saved.baseline : materials[0].id;
        restored = true;
      } else $('storage-status').textContent = 'Saved data was not valid. Defaults are loaded.';
    }
  } catch (_) { storageAvailable = false; }
  if (!$('storage-status').textContent) $('storage-status').textContent = !storageAvailable ? 'Browser storage is unavailable. You can still use every calculation; changes last for this page session.' : restored ? 'Restored your saved job and material notebook. Changes are saved on this device.' : 'Works offline. Valid inputs and material edits are saved on this device.';

  const fields = [
    ['length','Length','cm','dimension-fields'],['width','Width','cm','dimension-fields'],['height','Height','cm','dimension-fields'],
    ['inside','Inside','°C','thermal-fields'],['outside','Outside','°C','thermal-fields'],['ice','Ice / coolant','kg','thermal-fields'],['hours','Required hold','hours','thermal-fields'],
    ['reuses','Total uses','including first','reuse-fields'],['distance','Empty return','km','reuse-fields'],
    ['hi','Inside air film','W/m²K','assumption-fields'],['ho','Outside air film','W/m²K','assumption-fields'],['freight','Freight factor','kg CO₂e/t-km','assumption-fields']
  ];
  for (const [id,label,unit,parent] of fields) {
    const [min,max] = L.INPUT_RULES[id];
    $(parent).insertAdjacentHTML('beforeend',`<div class="field"><label for="${id}">${label}${parent==='dimension-fields'?'':` <span class="unit">(${unit})</span>`}</label><input id="${id}" name="${id}" type="number" min="${min}" max="${max}" step="${id==='reuses'?'1':'any'}" inputmode="decimal" required aria-describedby="error-${id}"><p class="error" id="error-${id}"></p></div>`);
  }
  function fillInputs() {
    for (const [id] of fields) $(id).value = job[id];
    $('singleUse').checked = job.singleUse;
    updateDisabledInputs();
  }
  function updateDisabledInputs() {
    const single = $('singleUse').checked;
    $('reuses').disabled = single; $('distance').disabled = single;
    $('reuses').value = single ? 1 : job.reuses;
    if (single) $('distance').value = job.distance;
  }
  function fillSelectors() {
    for (const id of ['selected-material','baseline-material']) {
      $(id).innerHTML = materials.map(m => `<option value="${escape(m.id)}">${escape(m.name)}</option>`).join('');
      $(id).value = id === 'selected-material' ? selected : baseline;
    }
  }
  function buildMaterialEditor() {
    $('material-editor').innerHTML = materials.map((m,i) => `<details class="material-details"><summary><span id="editor-heading-${i}">${escape(m.name)}</span><span class="summary-note">Properties, reuse and source notes</span></summary>
      <div class="editor-texts">
        ${['id','name'].map(key=>`<div class="editor-text"><label for="m-${i}-${key}">${key==='id'?'Material ID (unique)':'Material name'}</label><input type="text" id="m-${i}-${key}" data-material="${i}" data-key="${key}" value="${escape(m[key])}" maxlength="2000" aria-describedby="error-m-${i}-${key}"><p class="error" id="error-m-${i}-${key}"></p></div>`).join('')}
      </div><div class="material-properties">${[['lambda','Conductivity λ (W/mK)'],['density','Density ρ (kg/m³)'],['carbonFactor','Carbon factor c (kg CO₂e/kg)']].map(([key,label])=>`<fieldset class="property-group"><legend>${label}</legend><div class="property-range">${[['low','Low'],['typ','Typical'],['high','High']].map(([part,title])=>`<div class="field"><label for="m-${i}-${key}-${part}">${title}</label><input type="number" step="any" min="${L.PROPERTY_RULES[key][0]}" max="${L.PROPERTY_RULES[key][1]}" required id="m-${i}-${key}-${part}" data-material="${i}" data-key="${key}" data-part="${part}" value="${m[key][part]}" aria-describedby="error-m-${i}-${key}"></div>`).join('')}</div><p class="error" id="error-m-${i}-${key}"></p></fieldset>`).join('')}</div>
      <div class="editor-texts">${[['reusableNote','Reuse and durability'],['endOfLifeNote','End of life'],['sourceNote','Verification status and sources']].map(([key,label])=>`<div class="editor-text ${key==='sourceNote'?'full':''}"><label for="m-${i}-${key}">${label}</label><textarea id="m-${i}-${key}" data-material="${i}" data-key="${key}" maxlength="2000" aria-describedby="error-m-${i}-${key}">${escape(m[key])}</textarea><p class="error" id="error-m-${i}-${key}"></p></div>`).join('')}</div></details>`).join('');
  }
  function persist() {
    if (!storageAvailable) return;
    try { localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,job,materials,selected,baseline})); }
    catch (_) { storageAvailable = false; $('storage-status').textContent = 'Browser storage is unavailable or full. Changes last for this page session.'; }
  }
  function readAndValidate() {
    const draft = {...job,singleUse:$('singleUse').checked};
    for (const [id] of fields) {
      if (draft.singleUse && ['reuses','distance'].includes(id)) continue;
      draft[id] = $(id).value === '' ? NaN : Number($(id).value);
    }
    const inputErrors = L.validateInputs(draft);
    for (const [id] of fields) {
      $('error-'+id).textContent = inputErrors[id] || '';
      $(id).setAttribute('aria-invalid',String(Boolean(inputErrors[id])));
    }
    const nextMaterials = clone(materials);
    document.querySelectorAll('[data-material]').forEach(el => {
      const m = nextMaterials[Number(el.dataset.material)], key = el.dataset.key;
      if (el.dataset.part) m[key][el.dataset.part] = el.value === '' ? NaN : Number(el.value);
      else m[key] = el.value;
    });
    let badMaterials = false;
    nextMaterials.forEach((m,i) => {
      const errors = L.validateMaterial(m);
      if (nextMaterials.some((other,k) => k !== i && other.id === m.id)) errors.id = 'Each material needs a unique ID.';
      for (const key of ['id','name','lambda','density','carbonFactor','reusableNote','endOfLifeNote','sourceNote']) {
        $(`error-m-${i}-${key}`).textContent = errors[key] || '';
        document.querySelectorAll(`[data-material="${i}"][data-key="${key}"]`).forEach(el=>el.setAttribute('aria-invalid',String(Boolean(errors[key]))));
      }
      badMaterials ||= Boolean(Object.keys(errors).length);
    });
    const invalid = Boolean(Object.keys(inputErrors).length) || badMaterials;
    $('input-status').textContent = invalid ? 'Fix the highlighted inputs or material properties to update the comparison.' : '';
    if (invalid) { clearResults(); return false; }
    const selectedIndex = materials.findIndex(m=>m.id===selected), baselineIndex = materials.findIndex(m=>m.id===baseline);
    job = draft; materials = nextMaterials;
    selected = materials[Math.max(0,selectedIndex)].id; baseline = materials[Math.max(0,baselineIndex)].id;
    materials.forEach((m,i) => { $(`editor-heading-${i}`).textContent = m.name; });
    fillSelectors();
    return true;
  }
  function clearResults() {
    results = [];
    $('feasible-count').textContent = 'Check inputs';
    $('best-summary').textContent = 'Results are paused until the highlighted values are valid.';
    $('results-context').textContent = '';
    $('results-body').innerHTML = '<tr><td colspan="9">Correct the inputs above or in the material notebook below. No outdated results are shown.</td></tr>';
    clearChart('trade-chart'); clearChart('reuse-chart'); clearChart('hold-chart');
    $('hold-summary').textContent = 'Chart paused: check inputs.';
    $('hold-data').innerHTML = '';
    $('trade-notes').textContent = 'Chart paused: check inputs.';
    $('break-even-summary').textContent = 'Chart paused: check inputs.';
    $('reuse-data').innerHTML = '';
  }
  function recalculate(save=true) {
    if (!readAndValidate()) return;
    results = materials.map(m=>L.evaluateMaterial(job,m));
    renderResults(); renderHoldChart(); renderTradeChart(); renderReuseChart();
    if (save) persist();
  }
  function bandCell(r,key,scale=1,digits=2) {
    const main = r.typ[key] === null ? '<span class="unreachable">Not available</span>' : `<strong>${number(r.typ[key]*scale,digits)}</strong>`;
    const best = r.best[key] === null ? 'not reachable' : number(r.best[key]*scale,digits);
    const worst = r.worst[key] === null ? 'not reachable' : number(r.worst[key]*scale,digits);
    if (key === 'thickness' && r.typ.status !== 'ok') {
      const m = materials.find(m=>m.id===r.id);
      return `<span class="unreachable">Not reachable (ceiling ${number(L.holdCeiling(job,m.lambda.typ),1)} h, best within 50 cm ${number(r.typ.maxHours,1)} h)</span><span class="range">(${best}–${worst})</span>`;
    }
    return `${main}<span class="range">(${best}–${worst})</span>`;
  }
  function breakEvenFor(r) {
    const b = results.find(x=>x.id===baseline);
    if (!b || b.typ.status !== 'ok' || r.typ.status !== 'ok') return 'Not available';
    const n = L.breakEven(r.typ.embodiedCarbon,r.typ.returnCarbon,b.typ.embodiedCarbon);
    return n === null ? 'Never' : number(n,0);
  }
  function winner(items,key) {
    const min = Math.min(...items.map(r=>r.typ[key]));
    const ties = items.filter(r=>Math.abs(r.typ[key]-min)<=Math.max(1e-12,Math.abs(min)*1e-10));
    return ties.length === items.length && ties.length>1 ? 'All feasible materials (tie)' : ties.map(r=>r.name).join(' / ');
  }
  function renderResults() {
    const feasible = results.filter(r=>r.typ.status==='ok');
    $('feasible-count').textContent = `${feasible.length} of ${materials.length} meet the job`;
    if (feasible.length) $('best-summary').innerHTML = `<p><strong>Best for this job:</strong> ${escape(winner(feasible,'mass'))} for the lightest wall (${number(Math.min(...feasible.map(r=>r.typ.mass)))} kg); ${escape(winner(feasible,'thickness'))} for the thinnest wall (${number(Math.min(...feasible.map(r=>r.typ.thickness))*100)} cm); ${escape(winner(feasible,'carbonPerTrip'))} for the lowest carbon per trip (${number(Math.min(...feasible.map(r=>r.typ.carbonPerTrip)),3)} kg CO₂e).</p><p class="hint">Based on typical values among materials that meet the target. Durability, safety and uncertain properties can change the choice.</p>`;
    else $('best-summary').textContent = 'No material meets this job at typical properties within 50 cm. Try more coolant, a shorter hold time or a lower outside temperature.';
    const b = results.find(r=>r.id===baseline);
    const baselineNote = b.typ.status === 'ok' ? `Break-even baseline: ${b.name}, ${number(b.typ.embodiedCarbon)} kg CO₂e per single-use box.` : `${b.name} cannot meet this thermal job at typical properties. Break-even is not available; choose a feasible baseline or change the job.`;
    $('results-context').textContent = `${number(job.hours,1)} h target · ${number(job.outside-job.inside,1)} °C temperature difference · ${job.singleUse?'Single use, no return':`${job.reuses} total uses, ${number(job.distance,0)} km empty return per trip`}. ${baselineNote}${job.inside!==0?' The 334 kJ/kg assumption is for ice melting at 0 °C; using another inside temperature is only a sensitivity scenario, not a calibrated coolant model.':''}${job.outside===job.inside?' No temperature difference: zero inward heat load and zero thermal insulation requirement in this idealised model.':''}`;
    const sorted = [...results].sort((a,b) => {
      const x = a.typ[sortKey], y = b.typ[sortKey];
      if (x === null) return y === null ? 0 : 1;
      if (y === null) return -1;
      return (x-y)*sortDirection;
    });
    $('results-body').innerHTML = sorted.map(r => {
      const index=materials.findIndex(m=>m.id===r.id);
      return `<tr><th scope="row"><span class="material-name"><span class="material-marker">${index+1}</span><span>${escape(r.name)}</span></span></th><td>${bandCell(r,'thickness',100,2)}</td><td>${bandCell(r,'mass')}</td><td>${bandCell(r,'outerVolume',1000,1)}</td><td>${bandCell(r,'embodiedCarbon')}</td><td>${bandCell(r,'carbonPerTrip',1,3)}</td><td>${breakEvenFor(r)}</td><td>${bandCell(r,'M1',1,3)}</td><td>${bandCell(r,'M2',1,3)}</td></tr>`;
    }).join('');
    document.querySelectorAll('[data-sort]').forEach(button=> {
      const active = button.dataset.sort === sortKey;
      button.closest('th').setAttribute('aria-sort',active?(sortDirection===1?'ascending':'descending'):'none');
      const unit = {thickness:'cm',mass:'kg',embodiedCarbon:'kg CO₂e',carbonPerTrip:'kg CO₂e'}[button.dataset.sort];
      button.querySelector('span').textContent = `${unit} ${active?(sortDirection===1?'↑':'↓'):'↕'}`;
    });
  }
  function clearChart(id) { $(id).querySelectorAll('g').forEach(g=>g.remove()); }
  function draw(id,content) {
    clearChart(id);
    $(id).insertAdjacentHTML('beforeend',`<g>${content}</g>`);
  }
  const line = (x1,y1,x2,y2,attrs='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs}/>`;
  const text = (x,y,label,attrs='') => `<text x="${x}" y="${y}" ${attrs}>${escape(label)}</text>`;
  function ticks(max) { return Array.from({length:5},(_,i)=>max*i/4); }
  function axisFormat(v) { return v===0?'0':v<0.01?v.toExponential(1):number(v,v<1?3:v<10?2:1); }
  function renderHoldChart() {
    const chosen=materials.find(m=>m.id===selected);
    const ceiling=L.holdCeiling(job,chosen.lambda.typ);
    const hours=value=>value===null?'Unbounded (no heat load)':number(value);
    $('hold-data').innerHTML = materials.map((m,i)=>`<tr><th scope="row">${i+1}. ${escape(m.name)}</th><td>${hours(L.holdCeiling(job,m.lambda.typ))}</td>${[0.05,0.1,0.2,0.5].map(t=>`<td>${hours(L.holdTime(job,t,m.lambda.typ))}</td>`).join('')}</tr>`).join('');
    $('hold-summary').textContent = `Target: ${number(job.hours)} h. Selected reusable material: ${chosen.name}; ceiling: ${hours(ceiling)}${ceiling===null?'':' h'}.`;
    if (ceiling===null) {
      draw('hold-chart',text(60,100,'No temperature difference: all eight hold times are unbounded.')+text(60,130,'No finite curves or ceiling line. Read the values in the table below.'));
      return;
    }
    const curves=materials.map(m=>Array.from({length:101},(_,i)=>L.holdTime(job,i/200,m.lambda.typ)));
    const maxY=Math.max(1,job.hours,ceiling,...curves.flat())*1.1;
    const x=cm=>75+cm/50*420, y=h=>335-h/maxY*270;
    let content='';
    ticks(maxY).forEach(v=>{content+=line(75,y(v),495,y(v),'stroke="#dbe5ed"')+text(65,y(v)+4,axisFormat(v),'text-anchor="end"');});
    [0,10,20,30,40,50].forEach(cm=>{content+=text(x(cm),360,cm,'text-anchor="middle"');});
    content+=line(75,65,75,335,'stroke="#8ba0b3"')+line(75,335,495,335,'stroke="#8ba0b3"');
    content+=text(75,25,'Hold time (h)','class="axis-label"')+text(285,392,'Wall thickness (cm)','class="axis-label" text-anchor="middle"');
    content+=line(75,y(job.hours),495,y(job.hours),'stroke="#172e47" stroke-width="2" stroke-dasharray="7 5"');
    content+=line(75,y(ceiling),495,y(ceiling),'stroke="#172e47" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"');
    const order=curves.map((values,i)=>({i,end:values[100]})).sort((a,b)=>b.end-a.end);
    curves.forEach((values,i)=> {
      const color=colors[i], ly=75+order.findIndex(r=>r.i===i)*35;
      const label=materials[i].name.length>28?materials[i].name.slice(0,27)+'…':materials[i].name;
      content+=`<polyline points="${values.map((h,k)=>`${x(k/2)},${y(h)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2"><title>${escape(materials[i].name)}</title></polyline>`;
      content+=`<polyline points="495,${y(values[100])} 525,${ly} 540,${ly}" fill="none" stroke="${color}" stroke-opacity="0.7"/>`;
      content+=text(548,ly+4,`${i+1}. ${label}`,'class="point-label"');
    });
    draw('hold-chart',content);
  }
  function renderTradeChart() {
    const feasible=results.filter(r=>r.typ.status==='ok');
    const available=results.flatMap(r=>[r.best,r.typ,r.worst]).filter(r=>r.status==='ok');
    if (!feasible.length) {
      draw('trade-chart',text(50,100,'No typical-value solution. See the table for ranges and maximum hold times.'));
      $('trade-notes').textContent = results.map(r=>`${r.name}: not reachable under 50 cm.`).join(' '); return;
    }
    const maxX=Math.max(1,...available.map(r=>r.thickness*100))*1.1;
    const maxY=Math.max(0.01,...available.map(r=>r.carbonPerTrip))*1.12;
    const x=v=>70+v/maxX*425, y=v=>325-v/maxY*270;
    let content='';
    ticks(maxY).forEach(v=> { content+=line(70,y(v),495,y(v),'stroke="#dbe5ed"'); content+=text(60,y(v)+4,axisFormat(v),'text-anchor="end"'); });
    ticks(maxX).forEach(v=> {content+=line(x(v),325,x(v),330,'stroke="#8ba0b3"'); content+=text(x(v),350,axisFormat(v),'text-anchor="middle"');});
    content+=line(70,55,70,325,'stroke="#8ba0b3"')+line(70,325,495,325,'stroke="#8ba0b3"');
    content+=text(70,25,'Carbon per trip (kg CO₂e)','class="axis-label"')+text(280,378,'Wall thickness (cm)','class="axis-label" text-anchor="middle"');
    const labelOrder=[...feasible].sort((a,b)=>b.typ.carbonPerTrip-a.typ.carbonPerTrip);
    feasible.forEach(r=> {
      const i=results.indexOf(r), color=colors[i], tx=x(r.typ.thickness*100),ty=y(r.typ.carbonPerTrip);
      const bx=x(r.best.thickness*100),by=y(r.best.carbonPerTrip);
      const wx=r.worst.status==='ok'?x(r.worst.thickness*100):tx;
      const wy=r.worst.status==='ok'?y(r.worst.carbonPerTrip):ty;
      content+=line(bx,ty,wx,ty,`stroke="${color}" stroke-width="1.5"`)+line(tx,by,tx,wy,`stroke="${color}" stroke-width="1.5"`);
      for(const v of [bx,wx]) content+=line(v,ty-4,v,ty+4,`stroke="${color}"`);
      for(const v of [by,wy]) content+=line(tx-4,v,tx+4,v,`stroke="${color}"`);
      const ly=70+labelOrder.indexOf(r)*Math.min(35,240/Math.max(1,feasible.length-1));
      content+=`<polyline points="${tx},${ty} 515,${ly} 532,${ly}" fill="none" stroke="${color}" stroke-opacity="0.55"/>`;
      content+=`<circle cx="${tx}" cy="${ty}" r="6" fill="${color}" stroke="white" stroke-width="1.5"><title>${escape(r.name)}: ${number(r.typ.thickness*100)} cm, ${number(r.typ.carbonPerTrip,3)} kg CO₂e per trip</title></circle>`;
      content+=text(540,ly+4,`${i+1}. ${r.name.length>25?r.name.slice(0,24)+'…':r.name}`,'class="point-label"');
    });
    draw('trade-chart',content);
    $('trade-notes').innerHTML = results.map((r,i)=>r.typ.status!=='ok'?`<p><strong>${i+1}. ${escape(r.name)}:</strong> no typical point; ${r.best.status==='ok'?`best case ${number(r.best.thickness*100)} cm, ${number(r.best.carbonPerTrip,3)} kg CO₂e/trip`:'even the best case is not reachable'}.</p>`:r.worst.status!=='ok'?`<p><strong>${i+1}. ${escape(r.name)}:</strong> upper whiskers unavailable; the worst case is not reachable.</p>`:'').join('');
  }
  function renderReuseChart() {
    const r=results.find(x=>x.id===selected), b=results.find(x=>x.id===baseline);
    if (!r || !b) return;
    if (r.typ.status!=='ok' || b.typ.status!=='ok') {
      draw('reuse-chart',text(60,100,'No valid comparison for this thermal job.'));
      $('break-even-summary').textContent = `${r.typ.status!=='ok'?r.name:b.name} cannot meet the job at typical properties. Choose a feasible reusable material and baseline, or adjust the thermal job. Break-even is not available.`;
      $('reuse-data').innerHTML = '<tr><td colspan="3">Not available: a thermally feasible candidate and baseline are required.</td></tr>'; return;
    }
    const at=n=>r.typ.embodiedCarbon/n+r.typ.returnCarbon;
    const base=b.typ.embodiedCarbon;
    const maxY=Math.max(0.01,at(1),base)*1.1;
    const x=n=>75+(n-1)/49*645, y=v=>265-v/maxY*210;
    let content='';
    ticks(maxY).forEach(v=>{content+=line(75,y(v),720,y(v),'stroke="#dbe5ed"')+text(65,y(v)+4,axisFormat(v),'text-anchor="end"');});
    [1,10,20,30,40,50].forEach(n=>{content+=text(x(n),287,n,'text-anchor="middle"');});
    content+=text(75,25,'Carbon per trip (kg CO₂e)','class="axis-label"')+text(400,315,'Total uses (including the first)','class="axis-label" text-anchor="middle"');
    content+=line(75,55,75,265,'stroke="#8ba0b3"')+line(75,265,720,265,'stroke="#8ba0b3"');
    content+=line(75,y(base),720,y(base),'stroke="#a6521e" stroke-width="2" stroke-dasharray="7 5"');
    content+=`<polyline points="${Array.from({length:50},(_,i)=>`${x(i+1)},${y(at(i+1))}`).join(' ')}" fill="none" stroke="#195cc3" stroke-width="3"/>`;
    const n=L.breakEven(r.typ.embodiedCarbon,r.typ.returnCarbon,base);
    if (n!==null && n<=50) {
      content+=line(x(n),55,x(n),265,'stroke="#146b56" stroke-dasharray="3 4"');
      content+=`<circle cx="${x(n)}" cy="${y(at(n))}" r="5" fill="#146b56"/>`;
      content+=text(Math.min(630,x(n)+8),48,`Break-even: ${n}`,'class="point-label"');
    }
    draw('reuse-chart',content);
    const result=n===null?'Never: the return-shipping carbon alone meets or exceeds the single-use baseline, with embodied carbon still to repay.':`Break-even: ${number(n,0)} total use${n===1?'':'s'}${n>50?' (beyond this chart’s 50-use window)':''}.`;
    $('break-even-summary').textContent = `${result} Blue: ${r.name}. Dashed brown: single-use ${b.name} at ${number(base,3)} kg CO₂e/trip. The reusable return adds ${number(r.typ.returnCarbon,3)} kg CO₂e/trip. At 20 uses: ${number(at(20),3)}; at 50: ${number(at(50),3)} kg CO₂e/trip.`;
    $('reuse-data').innerHTML = Array.from({length:50},(_,i)=>`<tr><th scope="row">${i+1}</th><td>${number(at(i+1),3)}</td><td>${number(base,3)}</td></tr>`).join('');
  }
  $('job-form').addEventListener('submit',event=>event.preventDefault());
  $('job-form').addEventListener('input',event=> {
    if (event.target.id==='singleUse') updateDisabledInputs();
    recalculate();
  });
  $('material-editor').addEventListener('input',()=>recalculate());
  $('results-table').addEventListener('click',event=> {
    const button=event.target.closest('[data-sort]'); if (!button) return;
    if (sortKey===button.dataset.sort) sortDirection*=-1; else {sortKey=button.dataset.sort;sortDirection=1;}
    if (results.length) renderResults();
  });
  $('selected-material').addEventListener('change',()=> {selected=$('selected-material').value;if(results.length){renderHoldChart();renderReuseChart();}persist();});
  $('baseline-material').addEventListener('change',()=> {baseline=$('baseline-material').value;if(results.length){renderResults();renderReuseChart();}persist();});
  function loadExample(hours) {
    job={...EXAMPLE,hours};fillInputs();recalculate();
    $('storage-status').textContent=`${hours} h ${hours===24?'example':'stress case'} loaded: a nominal 5 °C payload, using a 0 °C melting-ice boundary. Your material edits and baseline selection are kept.`;
  }
  $('load-example').addEventListener('click',()=>loadExample(24));
  $('load-stress').addEventListener('click',()=>loadExample(48));
  $('reset-materials').addEventListener('click',()=> {materials=clone(DEFAULT_MATERIALS);selected='vip';baseline='eps';buildMaterialEditor();fillSelectors();recalculate();$('storage-status').textContent='All material properties and notes have been restored to the starting ranges.';});
  $('reset-all').addEventListener('click',()=> {
    try {localStorage.removeItem(STORAGE_KEY);} catch (_) {storageAvailable=false;}
    job=clone(EXAMPLE);materials=clone(DEFAULT_MATERIALS);selected='vip';baseline='eps';sortKey='carbonPerTrip';sortDirection=1;
    fillInputs();buildMaterialEditor();fillSelectors();recalculate(false);
    $('storage-status').textContent='Saved CoolWall data cleared. The default example and material ranges are restored.';
  });
  fillInputs();buildMaterialEditor();fillSelectors();recalculate(false);
}());
