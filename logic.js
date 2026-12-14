(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CoolWallLogic = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const LATENT_HEAT = 334000; // J/kg, ice only
  const MAX_THICKNESS = 0.5; // m
  const INPUT_RULES = {
    length: [1, 500], width: [1, 500], height: [1, 500],
    inside: [-50, 60], outside: [-50, 80], ice: [0, 1000], hours: [0, 8760],
    reuses: [1, 10000], distance: [0, 40000], freight: [0, 10], hi: [0.1, 100], ho: [0.1, 100]
  };
  const PROPERTY_RULES = { lambda: [0.0001, 5], density: [0.1, 20000], carbonFactor: [0, 1000] };
  function validateInputs(job) {
    const errors = {};
    for (const [key, [min, max]] of Object.entries(INPUT_RULES)) {
      const value = job[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
        errors[key] = `Enter a number from ${min} to ${max}.`;
    }
    if (!errors.reuses && !Number.isInteger(job.reuses)) errors.reuses = 'Enter a whole number of uses.';
    if (!errors.inside && !errors.outside && job.outside < job.inside)
      errors.outside = 'Outside must be at least as warm as inside for this cooling model.';
    if (typeof job.singleUse !== 'boolean') errors.singleUse = 'Choose reusable or single-use.';
    return errors;
  }
  function validateMaterial(material) {
    const errors = {};
    for (const [key, [min, max]] of Object.entries(PROPERTY_RULES)) {
      const r = material[key];
      if (!r || !['low','typ','high'].every(k => typeof r[k] === 'number' && Number.isFinite(r[k]) && r[k] >= min && r[k] <= max))
        errors[key] = `Enter values from ${min} to ${max}.`;
      else if (r.low > r.typ || r.typ > r.high) errors[key] = 'Use low ≤ typical ≤ high.';
    }
    for (const key of ['id','name','reusableNote','endOfLifeNote','sourceNote']) {
      if (typeof material[key] !== 'string' || !material[key].trim() || material[key].length > 2000)
        errors[key] = 'Enter text (1–2,000 characters).';
    }
    return errors;
  }
  function assertJob(job) {
    if (Object.keys(validateInputs(job)).length) throw new RangeError('Invalid job inputs.');
  }
  function geometry(job, thickness) {
    const [l,w,h] = [job.length,job.width,job.height].map(v => v / 100);
    const [lo,wo,ho] = [l,w,h].map(v => v + 2 * thickness);
    return {
      innerArea: 2 * (l*w + l*h + w*h), outerArea: 2 * (lo*wo + lo*ho + wo*ho),
      innerVolume: l*w*h, outerVolume: lo*wo*ho,
      insulationVolume: lo*wo*ho - l*w*h
    };
  }
  function heatFlow(job, thickness, lambda) {
    const g = geometry(job, thickness);
    return Math.sqrt(g.innerArea * g.outerArea) * (job.outside - job.inside) /
      (1 / job.hi + thickness / lambda + 1 / job.ho);
  }
  // null means no heat load (unbounded hold in this idealised model), never Infinity.
  function holdTime(job, thickness, lambda) {
    const q = heatFlow(job, thickness, lambda);
    return q === 0 ? null : job.ice * LATENT_HEAT / q / 3600;
  }
  // Ao = Ai + 8*(l+w+h)*t + 24*t²; divide heatFlow's numerator and
  // denominator by t: Q tends to sqrt(24*Ai)*lambda*dT as t grows.
  function holdCeiling(job, lambda) {
    const dT = job.outside - job.inside;
    if (dT === 0) return null;
    return job.ice * LATENT_HEAT / (Math.sqrt(24 * geometry(job,0).innerArea) * lambda * dT) / 3600;
  }
  function solveThickness(job, lambda) {
    assertJob(job);
    if (!Number.isFinite(lambda) || lambda < PROPERTY_RULES.lambda[0] || lambda > PROPERTY_RULES.lambda[1])
      throw new RangeError('Invalid thermal conductivity.');
    if (job.outside === job.inside)
      return { status:'ok', thickness:0, maxHours:null, peakThickness:0, noHeatLoad:true };
    // Ao = c + b*t + 24*t². The sign of d(hold)/dt is the sign of
    // (2c - lambda*r*b) + (b - 48*lambda*r)*t. Thus there is at most
    // one stationary point. Find the maximum before bracketing the first root.
    const c = geometry(job,0).innerArea;
    const b = 8 * (job.length + job.width + job.height) / 100;
    const kr = lambda * (1 / job.hi + 1 / job.ho);
    const slope = b - 48 * kr;
    const candidates = [0,MAX_THICKNESS];
    const peak = slope === 0 ? -1 : (kr*b - 2*c) / slope;
    if (slope < 0 && peak > 0 && peak < MAX_THICKNESS) candidates.push(peak);
    let peakThickness = 0, maxHours = holdTime(job,0,lambda);
    for (const t of candidates) {
      const hours = holdTime(job,t,lambda);
      if (hours > maxHours) { maxHours = hours; peakThickness = t; }
    }
    const base = {maxHours,peakThickness,noHeatLoad:false};
    if (holdTime(job,0,lambda) >= job.hours) return {...base,status:'ok',thickness:0};
    if (maxHours < job.hours) return {...base,status:'unreachable',thickness:null};
    let lo = 0, hi = peakThickness;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (holdTime(job,mid,lambda) >= job.hours) hi = mid;
      else lo = mid;
    }
    return {...base,status:'ok',thickness:hi};
  }
  function wallMetrics(job, thickness, properties) {
    const g = geometry(job,thickness);
    const mass = g.insulationVolume * properties.density;
    return {...g,mass,embodiedCarbon:mass * properties.carbonFactor};
  }
  function carbonPerTrip(embodiedCarbon, mass, reuses, distance, freight, singleUse) {
    return singleUse ? embodiedCarbon : embodiedCarbon / reuses + mass / 1000 * distance * freight;
  }
  // null means never. A reusable trip includes one empty return, even at n=1.
  function breakEven(embodiedCarbon, returnCarbon, baselineCarbon) {
    if (embodiedCarbon === 0 && returnCarbon <= baselineCarbon) return 1;
    if (returnCarbon >= baselineCarbon) return null;
    const ratio = embodiedCarbon / (baselineCarbon - returnCarbon);
    const n = Math.max(1,Math.ceil(ratio));
    // Correct a possible floating-point over-rounding at an exact integer.
    return n > 1 && embodiedCarbon / (n-1) + returnCarbon <= baselineCarbon ? n-1 : n;
  }
  function indices(p) {
    return {M1:p.lambda * p.density,M2:p.lambda * p.density * p.carbonFactor};
  }
  function evaluateMaterial(job, material) {
    assertJob(job);
    if (Object.keys(validateMaterial(material)).length) throw new RangeError('Invalid material properties.');
    const result = {id:material.id,name:material.name};
    for (const [scenario,key] of [['best','low'],['typ','typ'],['worst','high']]) {
      const p = {lambda:material.lambda[key],density:material.density[key],carbonFactor:material.carbonFactor[key]};
      const solution = solveThickness(job,p.lambda);
      const index = indices(p);
      if (solution.status !== 'ok') {
        result[scenario] = {...solution,...index,mass:null,outerVolume:null,insulationVolume:null,embodiedCarbon:null,returnCarbon:null,carbonPerTrip:null};
      } else {
        const metrics = wallMetrics(job,solution.thickness,p);
        result[scenario] = {...solution,...metrics,...index,
          returnCarbon:metrics.mass / 1000 * job.distance * job.freight,
          carbonPerTrip:carbonPerTrip(metrics.embodiedCarbon,metrics.mass,job.reuses,job.distance,job.freight,job.singleUse)};
      }
    }
    return result;
  }
  return {LATENT_HEAT,MAX_THICKNESS,INPUT_RULES,PROPERTY_RULES,validateInputs,validateMaterial,
    geometry,heatFlow,holdTime,holdCeiling,solveThickness,wallMetrics,carbonPerTrip,breakEven,indices,evaluateMaterial};
}));
