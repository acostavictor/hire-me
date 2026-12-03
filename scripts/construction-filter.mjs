/* Conservative relevance rules: ambiguous titles need jobsite context. */
const titles = {
  'Carpenter / Woodworker': /\b(carpenter|carpentry)\b/i,
  'Framer': /\b(framer|framing)\b/i,
  'Painter': /\b(painter|painting)\b/i,
  'Electrician': /\b(electrician|electrical apprentice)\b/i,
  'Plumber': /\b(plumber|plumbing)\b/i,
  'Welder': /\b(welder|welding)\b/i,
  'Drywall Installer': /\b(drywall|drywaller|sheetrock)\b/i,
  'Roofer': /\b(roofer|roofing)\b/i,
  'Concrete Finisher': /\bconcrete\b/i,
  'Heavy Equipment Operator': /\b(heavy equipment|excavator|bulldozer|earthmoving)\b/i,
  'Mason': /\b(mason|masonry|bricklayer|blocklayer)\b/i,
  'General Laborer': /\b(laborer|labourer|labor|labour)\b/i,
  'HVAC Technician': /\b(hvac|heating and air|air conditioning)\b/i,
  'Ironworker': /\b(ironworker|iron worker|structural steel)\b/i
};
const excluded = /\b(automotive|autobody|auto body|auto paint|car painter|vehicle|dealership|body repair|fiberglass|bakery|food production|speech language|pathologist|registered nurse|\brn\b|landfill|waste management|billboard|training program)\b/i;
const siteContext = /\b(construction|job\s?site|worksite|building|commercial roofing|residential roofing|drywall|carpentry|concrete|masonry|structural steel|excavation|earthwork|civil construction|roadwork|renovation|remodel(?:ing|ling)?)\b/i;

export function isConstructionJob(job, trade) {
  if (!job || !titles[trade]) return false;
  const title = String(job.title || '');
  const description = String(job.description || '');
  if (!titles[trade].test(title) || excluded.test(title)) return false;
  // These trade names also describe factory, artistic, or non-construction work.
  if (['Painter', 'Welder', 'Framer', 'Mason', 'General Laborer', 'Heavy Equipment Operator'].includes(trade)) {
    return siteContext.test(title + ' ' + description);
  }
  return true;
}
