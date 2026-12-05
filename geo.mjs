// Straight-line distance between latitude/longitude points.
export function distanceMiles(a,b) { const rad=n=>n*Math.PI/180, dlat=rad(b[0]-a[0]), dlon=rad(b[1]-a[1]); const x=Math.sin(dlat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dlon/2)**2; return 3958.8*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x)); }
