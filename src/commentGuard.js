// Shared guard for the Instagram comment webhook and recovery sweep.
const normalize = (value) => String(value || "").trim().replace(/^@/, "").toLowerCase();
const sameAuthor = (a, b) => Boolean(
  (a?.id && b?.id && String(a.id) === String(b.id)) ||
  (normalize(a?.username) && normalize(a.username) === normalize(b?.username))
);
function ownAuthor(from, accountId = process.env.IG_ACCOUNT_ID) {
  return Boolean((from?.id && accountId && String(from.id) === String(accountId)) ||
    normalize(from?.username) === "dr.sergioquintero" ||
    (process.env.IG_USERNAME && normalize(from?.username) === normalize(process.env.IG_USERNAME)));
}
function complaint(text) {
  return /(?:deja|dejad|dejen|dejes|dejad ya|dejen ya) (?:ya )?de (?:contestar|responder|escribir|enviar)|no (?:me |nos )?(?:contestes|contest[eé]is|contesten|respondas|respond[aá]is|respondan|escribas|escrib[aá]is|escriban|envi[eé]is|mand[eé]is|env[ií]en|manden)|no quiero.{0,50}(?:privad|mensajes?|dm)|no.{0,30}(?:por privado|mensaje privado)|(?:por qu[eé]|para qu[eé]|siempre|todo|otra vez|de nuevo|cada vez).{0,55}(?:privad|mensajes?|dm)|(?:privad|mensajes?|dm).{0,55}(?:otra vez|de nuevo|cada vez|siempre|molest|pesad)|ya.{0,40}(?:respondido|contestado|enviado|mandado|dicho|escrito|preguntado)|bloquear|notificaciones|parec[eé]is bots|sois bots|cada d[ií]a|qu[eé] pesado|pesad[oa]s|spam|privacidad|confidencialidad|etiquet|perfil de (?:la |el |una |un )?paciente|stop (?:replying|messaging|sending)|don.t (?:reply|message|send)|why.{0,45}(?:private|dm)|(?:queja|reclamaci[oó]n|decepcionad[oa]|molest[oa])/iu.test(String(text || ""));
}
function requestsPrivateReply(text) {
  // A commercial question by itself is not a request for a private message.
  return !complaint(text) &&
    /(?:env[ií][aeé]|m[aá]nda|escr[ií]b|contact|send|message|dm|p[aá]sa).{0,60}(?:privad[oa]|directo|\bdm\b|\bpm\b|private)|(?:por privado|por dm|mensaje privado|private message|\bdm me\b)[?! .]*$/iu.test(String(text || ""));
}
function scopeKey(mediaId, username) {
  const name = normalize(username);
  return mediaId && name ? String(mediaId) + ":" + name : null;
}
function findEligibleRoot(comments, commentId, accountId = process.env.IG_ACCOUNT_ID) {
  const root = comments.find((entry) => String(entry.id) === String(commentId));
  if (!root || !normalize(root.from?.username) || ownAuthor(root.from, accountId)) return null;
  const replies = (entry) => entry.replies?.data || [];
  // If the API exposes flattened replies, never treat one as a new root.
  if (root.parent_id || root.parentId ||
      comments.some((entry) => replies(entry).some((r) => String(r.id) === String(commentId)))) return null;
  if (replies(root).length || root.replies?.paging?.next) return null;
  // Respect prior conversations on this publication, including replies created
  // before the durable ledger was deployed and any existing complaints.
  if (comments.some((entry) => String(entry.id) !== String(commentId) &&
      sameAuthor(entry.from, root.from) &&
      (complaint(entry.text) || replies(entry).length || entry.replies?.paging?.next))) return null;
  if (comments.some((entry) => replies(entry).some((r) => sameAuthor(r.from, root.from)))) return null;
  return root;
}
module.exports = { normalize, ownAuthor, complaint, requestsPrivateReply, scopeKey, findEligibleRoot };
