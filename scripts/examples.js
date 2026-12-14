'use strict';
const L = require('../logic.js');
const materials = require('../materials.js');
const job = {length:25,width:20,height:15,inside:0,outside:30,ice:1.5,hours:24,reuses:20,distance:300,freight:0.1,hi:8,ho:10,singleUse:false};
const names = ['EPS','PUR','VIP','Cork','Wool','Cellulose','Mycelium','Aerogel'];
const number = (value,scale=1) => value===null?'—':(value*scale).toFixed(3);
function exampleTable(hours) {
  const example = {...job,hours};
  const results = materials.map(m=>L.evaluateMaterial(example,m).typ);
  const baseline = results[0];
  const rows = results.map((r,i)=> {
    const count = r.status==='ok' && baseline.status==='ok' ? L.breakEven(r.embodiedCarbon,r.returnCarbon,baseline.embodiedCarbon) : 'Not available';
    return `| ${names[i]} | ${r.status==='ok'?number(r.thickness,100):'Not reachable'} | ${number(r.mass)} | ${number(r.embodiedCarbon)} | ${number(r.carbonPerTrip)} | ${count===null?'Never':count} | ${number(L.holdCeiling(example,materials[i].lambda.typ))} | ${number(r.maxHours)} |`;
  });
  return ['| Material | Wall (cm) | Mass (kg) | Embodied (kg CO₂e) | Per trip (kg CO₂e) | EPS break-even (uses) | Ceiling (h) | Best within 50 cm (h) |',
    '|---|---:|---:|---:|---:|---|---:|---:|',...rows].join('\n');
}
if (require.main === module) {
  for (const hours of [24,48]) console.log(`${hours} h example\n${exampleTable(hours)}\n`);
}
module.exports = {exampleTable};
