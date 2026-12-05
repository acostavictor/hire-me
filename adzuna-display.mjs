export function adzunaPay(job, spanish=false) {
  const min=typeof job.salaryMin==='number' && Number.isFinite(job.salaryMin) && job.salaryMin>0 ? job.salaryMin : null;
  const max=typeof job.salaryMax==='number' && Number.isFinite(job.salaryMax) && job.salaryMax>0 ? job.salaryMax : null;
  if(min===null && max===null) return spanish?'Pago no indicado':'Pay not listed';
  const currency=n=>new Intl.NumberFormat(spanish?'es-US':'en-US',{style:'currency',currency:'USD',maximumFractionDigits:Number.isInteger(n)?0:2}).format(n);
  const unit=job.salaryType==='annual'?(spanish?' / año':' / year'):job.salaryType==='hourly'?(spanish?' / hora':' / hour'):'';
  if(min!==null && max!==null && max>min) return `${currency(min)} – ${currency(max)}${unit}`;
  if(min!==null && max!==null && max===min) return `${currency(min)}${unit}`;
  if(min!==null) return `${spanish?'Desde':'From'} ${currency(min)}${unit}`;
  return `${spanish?'Hasta':'Up to'} ${currency(max)}${unit}`;
}
export function adzunaLocation(job, spanish=false) {
  return [job.city,job.state].filter(x=>typeof x==='string' && x.trim()).join(', ') || (spanish?'Ubicación no indicada':'Location not listed');
}
export function adzunaSummary(description, limit=160) {
  if (typeof description !== 'string') return '';
  const clean=description.replace(/\\[nr]/g,' ').replace(/\b(?:full\s+)?job\s+description\b\s*[:\-–—]?\s*/gi,' ').replace(/\s+/g,' ').replace(/^[\s:–—-]+/,'').trim();
  return clean.length>limit ? clean.slice(0,limit).trimEnd()+'…' : clean;
}
