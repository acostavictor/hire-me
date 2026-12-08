export function phoneLinks(phone) {
  const raw=typeof phone==='string'?phone.trim():'';
  if(!raw)return null;
  // Restrict URI characters and avoid dialing extensions as part of the number.
  const match=raw.match(/^\s*(\+?[0-9(][0-9 .()\-]*)\s*$/);
  if(!match)return {display:raw,number:null};
  const number=match[1].replace(/[^\d+]/g,'');
  const digits=number.replace(/\D/g,'');
  return {display:raw,number:digits.length>=7&&digits.length<=15?number:null};
}
