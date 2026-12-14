'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
let L;
try { L = require('../logic.js'); } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
const job = { length:25, width:20, height:15, inside:0, outside:30, ice:1.5, hours:24, reuses:20, distance:300, freight:0.1, hi:8, ho:10, singleUse:false };
const p = { lambda:0.036, density:20, carbonFactor:3.3 };
const material = { id:'eps', name:'EPS', lambda:{low:0.033,typ:0.036,high:0.040}, density:{low:15,typ:20,high:30}, carbonFactor:{low:2.5,typ:3.3,high:3.5}, reusableNote:'Check', endOfLifeNote:'Check', sourceNote:'Check' };
function near(actual, expected, tolerance=1e-9) { assert.ok(Math.abs(actual-expected)<=tolerance, `${actual} vs ${expected}`); }
test('pure calculation module is available', () => assert.ok(L, 'logic.js must export its calculation API'));
test('conduction includes both air films and geometric mean area', () => {
  // 1 m cube, 0.1 m walls: Ai=6, Ao=8.64, mean=7.2; R=2.725; Q=144/2.725.
  const j={...job,length:100,width:100,height:100,outside:20};
  near(L.heatFlow(j,0.1,0.04),52.844036697247706);
  near(L.holdTime(j,0.1,0.04),2.6335358796296296);
});
test('bisection returns minimum thickness and reproduces target within 0.5%', () => {
  const r=L.solveThickness(job,0.036); assert.equal(r.status,'ok');
  assert.ok(r.thickness>0 && r.thickness<0.5);
  assert.ok(Math.abs(L.holdTime(job,r.thickness,0.036)/job.hours-1)<0.005);
  assert.ok(L.holdTime(job,r.thickness-0.0001,0.036)<job.hours);
});
test('normal operating range: thicker lasts longer; lower conductivity needs less wall', () => {
  assert.ok(L.holdTime(job,0.08,0.036)>L.holdTime(job,0.04,0.036));
  assert.ok(L.solveThickness(job,0.025).thickness<L.solveThickness(job,0.036).thickness);
});
test('hold ceiling agrees with direct hold time at 50 m within one percent', () => {
  for (const m of require('../materials.js')) {
    const ceiling=L.holdCeiling(job,m.lambda.typ);
    assert.ok(Math.abs(L.holdTime(job,50,m.lambda.typ)/ceiling-1)<0.01,m.name);
  }
  // Ai=6 for a 1 m cube: sqrt(24*6)=12; Qlimit=12*0.04*20=9.6 W.
  near(L.holdCeiling({...job,length:100,width:100,height:100,outside:20},0.04),14.496527777777779);
});
test('hold ceiling scales inversely with conductivity and ignores air films', () => {
  near(L.holdCeiling(job,0.02),2*L.holdCeiling(job,0.04));
  near(L.holdCeiling({...job,hi:1,ho:2},0.04),L.holdCeiling(job,0.04));
});
test('hold ceiling is null for zero temperature difference and zero for no ice under heat load', () => {
  assert.equal(L.holdCeiling({...job,outside:0},0.036),null);
  assert.equal(L.holdCeiling({...job,outside:0,ice:0},0.036),null);
  assert.equal(L.holdCeiling({...job,ice:0},0.036),0);
});
test('unreachable target is explicit and carries maximum achievable hours', () => {
  const r=L.solveThickness({...job,hours:48},0.036);
  assert.equal(r.status,'unreachable'); assert.equal(r.thickness,null);
  assert.ok(r.maxHours>45 && r.maxHours<47);
});
test('solver handles a non-monotone region caused by area growth and large film resistance', () => {
  const j={...job,length:1,width:1,height:100,hi:1,ho:1,ice:0.01,outside:10,hours:6};
  const r=L.solveThickness(j,0.01);
  assert.equal(r.status,'ok'); assert.ok(r.thickness<0.5);
  near(L.holdTime(j,r.thickness,0.01),6,0.005);
  assert.ok(L.holdTime(j,0.01,0.01)<L.holdTime(j,0,0.01));
});
test('volume, insulation mass and embodied carbon use the full outer dimensions', () => {
  const r=L.wallMetrics(job,0.05,p);
  near(r.innerVolume,0.0075); near(r.outerVolume,0.02625);
  near(r.insulationVolume,0.01875); near(r.mass,0.375); near(r.embodiedCarbon,1.2375);
});
test('carbon per trip converts kg to tonnes and single use removes returns', () => {
  near(L.carbonPerTrip(10,2,20,300,0.1,false),0.56);
  near(L.carbonPerTrip(10,2,20,300,0.1,true),10);
});
test('break-even is the smallest integer, including equality, never and zero', () => {
  assert.equal(L.breakEven(10,0.1,1),12);
  assert.equal(L.breakEven(10,0,2),5);
  assert.equal(L.breakEven(10,1,1),null);
  assert.equal(L.breakEven(10,2,1),null);
  assert.equal(L.breakEven(0,1,1),1);
  assert.equal(L.breakEven(0,0,0),1);
  assert.equal(L.breakEven(1,0,0),null);
});
test('range scenarios enclose typical thickness, mass, volume and carbon', () => {
  const r=L.evaluateMaterial(job,material);
  for (const key of ['thickness','mass','outerVolume','embodiedCarbon','carbonPerTrip']) {
    assert.ok(r.best[key]<=r.typ[key],key); assert.ok(r.typ[key]<=r.worst[key],key);
  }
});
test('partly unreachable ranges preserve available values without invented bounds', () => {
  const r=L.evaluateMaterial({...job,hours:48},material);
  assert.equal(r.best.status,'ok'); assert.equal(r.typ.status,'unreachable');
  assert.equal(r.worst.status,'unreachable'); assert.equal(r.typ.mass,null);
  assert.doesNotMatch(JSON.stringify(r),/NaN|Infinity/);
});
test('zero heat load and zero coolant have explicit outcomes', () => {
  assert.equal(L.solveThickness({...job,outside:0},0.036).thickness,0);
  assert.equal(L.holdTime({...job,outside:0},0,0.036),null);
  assert.equal(L.solveThickness({...job,ice:0},0.036).status,'unreachable');
  assert.equal(L.solveThickness({...job,hours:0},0.036).thickness,0);
});
test('input validation rejects missing, nonfinite, negative, out-of-bound and fractional reuse inputs', () => {
  assert.deepEqual(L.validateInputs(job),{});
  for (const [key,value] of [['length',0],['width',''],['height',501],['ice',-1],['outside',-1],['hi',0],['reuses',1.5],['distance',Infinity],['hours',NaN],['freight',-1]]) {
    assert.ok(L.validateInputs({...job,[key]:value})[key],key);
  }
  assert.ok(L.validateInputs({...job,singleUse:'false'}).singleUse);
  assert.deepEqual(L.validateInputs({...job,ice:0,hours:0,distance:0}),{});
});
test('invalid material ranges are caught before numerical work', () => {
  assert.deepEqual(L.validateMaterial(material),{});
  assert.ok(L.validateMaterial({...material,lambda:{low:0.04,typ:0.03,high:0.05}}).lambda);
  assert.ok(L.validateMaterial({...material,density:{low:0,typ:20,high:30}}).density);
  assert.ok(L.validateMaterial({...material,carbonFactor:{low:0,typ:NaN,high:3}}).carbonFactor);
  assert.throws(()=>L.evaluateMaterial({...job,hi:0},material),RangeError);
});
test('Ashby indices use conductivity times density and carbon factor', () => {
  const r=L.indices(p); near(r.M1,0.72); near(r.M2,2.376);
});
test('all eight supplied materials evaluate without nonfinite values', () => {
  const materials=require('../materials.js'); assert.equal(materials.length,8);
  for(const m of materials) {
    assert.deepEqual(L.validateMaterial(m),{});
    const r=L.evaluateMaterial({...job,hours:48},m);
    function check(o) { for(const v of Object.values(o)) { if(typeof v==='number') assert.ok(Number.isFinite(v)); else if(v && typeof v==='object') check(v); } }
    check(r);
  }
});

test('browser UMD exports produce the same usable calculation API without CommonJS', () => {
  const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
  const context=vm.createContext({});
  for(const file of ['logic.js','materials.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  assert.equal(context.CoolWallMaterials.length,8);
  const r=context.CoolWallLogic.evaluateMaterial(job,context.CoolWallMaterials[0]);
  assert.equal(r.typ.status,'ok');
  near(r.typ.thickness,L.evaluateMaterial(job,material).typ.thickness);
});

test('all eight 24-hour designs meet the same target and give minimal finite break-even counts', () => {
  const materials=require('../materials.js');
  const baseline=L.evaluateMaterial(job,materials[0]).typ.embodiedCarbon;
  for(const m of materials) {
    const r=L.evaluateMaterial(job,m).typ;
    assert.equal(r.status,'ok',m.name);
    assert.ok(Math.abs(L.holdTime(job,r.thickness,m.lambda.typ)/24-1)<0.005,m.name);
    const n=L.breakEven(r.embodiedCarbon,r.returnCarbon,baseline);
    if(n!==null) {
      assert.ok(r.embodiedCarbon/n+r.returnCarbon<=baseline,m.name);
      if(n>1)assert.ok(r.embodiedCarbon/(n-1)+r.returnCarbon>baseline,m.name);
    } else assert.ok(r.returnCarbon>=baseline,m.name);
  }
});
