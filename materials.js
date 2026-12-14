(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CoolWallMaterials = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const range = (low,typ,high) => ({low,typ,high});
  // Starting values. Each sourceNote says which numbers were checked against a source that was read (2026-12-14),
  // which were only seen in search results, and which are NOT VERIFIED placeholders.
  return [
    { id:'eps', name:'EPS foam', lambda:range(0.033,0.036,0.040), density:range(15,20,30), carbonFactor:range(2.5,3.3,3.5),
      reusableNote:'Can be reused if intact; brittle walls and handling damage limit service life.',
      endOfLifeNote:'Recyclable where clean EPS collection exists; bulky and often not collected.',
      sourceNote:'Conductivity: EPS 70/100/150 declared 0.038/0.036/0.034 W/mK under EN 13163 (manufacturer datasheets; seen in search results only, datasheet not opened). Density and carbon factor: NOT VERIFIED against a source I could read; published per-kg carbon factors for EPS differ widely between datasets. Replace with the EPD of the actual product.' },
    { id:'pur', name:'Rigid polyurethane (PUR) foam', lambda:range(0.022,0.025,0.028), density:range(30,35,45), carbonFactor:range(3.5,4.3,4.8),
      reusableNote:'Protect with a durable shell. Ageing, blowing agents and damage affect performance.',
      endOfLifeNote:'Thermoset foam is difficult to recycle; check local treatment routes.',
      sourceNote:'Density 30-45 kg/m3 is in line with manufacturer datasheets (seen in search results only). Conductivity and carbon factor: NOT VERIFIED against a source I could read; other public datasets list rigid PU foam around 4.4-4.7 kg CO2e/kg, so the low end here may be optimistic. Replace with the EPD of the actual product.' },
    { id:'vip', name:'Vacuum insulation panel', lambda:range(0.004,0.007,0.008), density:range(150,190,250), carbonFactor:range(6,9,12),
      reusableNote:'Fumed-silica core; aged, centre-of-panel conductivity only. Protect from puncture; edge bridges can dominate small boxes.',
      endOfLifeNote:'Mixed barrier films and core need specialist separation; reuse depends on retained vacuum.',
      sourceNote:'Conductivity: a manufacturer design value including ageing and edge effects of 0.007 W/mK (>=20 mm) and 0.008 (<20 mm), about 0.004 as delivered (va-Q-tec va-Q-vip datasheet; seen in search results only). Density and carbon factor: NOT VERIFIED. LCA studies report that the fumed-silica core dominates the footprint, but I found no per-kg value I could read.' },
    { id:'cork', name:'Expanded cork board', lambda:range(0.037,0.040,0.043), density:range(110,120,170), carbonFactor:range(0.2,0.5,1.2),
      reusableNote:'Check dimensional stability, moisture exposure and repeated handling.',
      endOfLifeNote:'Potential reuse or clean-material recovery; no biogenic storage or end-of-life credits are included.',
      sourceNote:'Checked: 0.040 W/mK at 110 kg/m3, and 40.2 kg CO2e per m3 (fossil, modules A1-A3), i.e. about 0.37 kg CO2e/kg, in Silvestre et al. 2016, Materials 9(5):394, https://www.mdpi.com/1996-1944/9/5/394 . A producer EPD (seen in search results only) implies about 0.72 kg CO2e/kg and 0.043 W/mK for denser boards. The low conductivity 0.037 is NOT VERIFIED. No biogenic storage credit is included.' },
    { id:'wool', name:'Sheep wool batt', lambda:range(0.032,0.038,0.045), density:range(18,23,30), carbonFactor:range(0.8,1.5,2.5),
      reusableNote:'Needs containment, moisture control and stable loft. Animal-farming emissions allocation varies widely.',
      endOfLifeNote:'Treatment chemicals and contamination can prevent composting; check the specific product.',
      sourceNote:'Checked: dry conductivity 0.035-0.045 W/mK, lowest reported 0.032, and 20-40 kg/m3 samples, in Szczecina et al. 2026, Energies 19(3):866, https://www.mdpi.com/1996-1073/19/3/866 . Moisture raises conductivity further. Carbon factor: NOT VERIFIED; sources disagree by several times depending on how farming emissions are allocated.' },
    { id:'cellulose', name:'Cellulose / recycled paper fibre', lambda:range(0.037,0.038,0.040), density:range(30,50,70), carbonFactor:range(0.1,0.3,0.6),
      reusableNote:'Needs a sealed liner; settling, compression and moisture can raise heat leakage.',
      endOfLifeNote:'Recycled feedstock; additives and contamination determine recycling or disposal options.',
      sourceNote:'Conductivity 0.037-0.039 W/mK and installed density about 26-55 kg/m3 in loose-fill product EPDs (seen in search results only). Carbon factor: NOT VERIFIED. Several EPDs report a negative per-kg value because they count stored biogenic carbon; this tool uses a small positive fossil-only placeholder and gives no storage credit.' },
    { id:'mycelium', name:'Mycelium composite', lambda:range(0.040,0.058,0.080), density:range(60,120,300), carbonFactor:range(0.3,0.7,1.5),
      reusableNote:'Early-stage data, few published LCAs. Strain, feedstock, drying and moisture strongly affect properties.',
      endOfLifeNote:'Composting depends on binders, coatings and local facilities; no disposal credit is assumed.',
      sourceNote:'Checked: conductivity 0.036-0.06 W/mK (reviewed studies up to 0.08) and a density near 120 kg/m3 in Motamedi, Rousse and Promis 2025, Energies 18(16):4225, https://www.mdpi.com/1996-1073/18/16/4225 . The typical 0.058 sits at the upper end of that review. Density range 60-300 and the carbon factor are NOT VERIFIED; early-stage data, few published LCAs.' },
    { id:'aerogel', name:'Silica aerogel blanket', lambda:range(0.014,0.017,0.020), density:range(120,150,200), carbonFactor:range(8,12,20),
      reusableNote:'Check compression, dust containment and handling durability of the specific blanket.',
      endOfLifeNote:'Composite reinforcement complicates separation; specialist recovery may be required.',
      sourceNote:'Conductivity 0.015-0.019 W/mK and density 150-200 kg/m3 in manufacturer datasheets for aerogel blankets (seen in search results only); one pipe-wrap product is nearer 0.023 W/mK. Carbon factor: NOT VERIFIED; a product EPD exists but I could not read its values.' }
  ];
}));
