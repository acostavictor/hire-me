export function shareUrl(id, origin, path='/') {
  return new URL(path,origin).href.split('#')[0].split('?')[0]+'#/apply/'+encodeURIComponent(id);
}
