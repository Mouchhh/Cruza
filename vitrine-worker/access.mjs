const decode = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
const json = value => JSON.parse(new TextDecoder().decode(decode(value)));

export async function hasAccess(request, env) {
  try {
    const issuer = env.CRM_ACCESS_ISSUER;
    const audience = env.CRM_ACCESS_AUD;
    const emails = (env.CRM_ACCESS_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || new Set(emails).size !== 2) return false;
    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!token || token.length > 12000) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [head, body, signature] = parts;
    const header = json(head), claims = json(body);
    const now = Date.now()/1000;
    if (header.alg !== 'RS256' || claims.iss !== issuer ||
      !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
      !Number.isFinite(claims.exp) || claims.exp <= now ||
      (claims.nbf && claims.nbf > now) || !emails.includes(String(claims.email).toLowerCase())) return false;
    const response = await fetch(issuer+'/cdn-cgi/access/certs', {cf:{cacheTtl:300,cacheEverything:true}});
    if (!response.ok) return false;
    const {keys} = await response.json();
    const jwk = keys.find(k => k.kid === header.kid);
    if (!jwk) return false;
    const algorithm = {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
    const key = await crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify']);
    return await crypto.subtle.verify(algorithm,key,decode(signature),new TextEncoder().encode(head+'.'+body));
  } catch { return false; }
}
