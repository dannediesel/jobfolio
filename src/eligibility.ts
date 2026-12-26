// Treat remote as a constraint. JobSearch's "remote" boolean is phrase based,
// including negative mentions. A workplace code alone can also be wrong.
export const remoteModel = "L4T8_Z9y_DkN";
const rejectWorkplace = [
  /\bhybrid(?:arbete|lösning|modell|roll|tjänst|upplägg|kontor|jobb)?\b|\bon[- ]?site\b|office[- ]based|in[- ]person (?:attendance|work|presence)/i,
  /(?:on[- ]?site|office|physical) presence|(?:work|working) from (?:our|the) office|must be (?:located|based) in|(?:krav på|obligatorisk) fysisk närvaro|kontorsbaserad|kontoret (?:minst|varje)|resor (?:ingår|krävs)|(?:mandatory|required) travel/i,
  /(?:daily|mandatory|regular|required|weekly) (?:attendance|presence|visits?|office days?)|(?:office|in person) (?:attendance|presence) (?:is )?(?:mandatory|required)|must (?:attend|commute|work from (?:the|our) office)/i,
  /(?:does not|do not|not able to|unable to|cannot|cannot be|can't be)\s+(?:offer|work|done|performed|provided|carried out)\s+(?:fully )?remote|remote (?:isn’t|isn't|not|is unavailable)|(?:remote|distans)\s*[:–-]\s*(?:no\b|nej\b|0\s*%)/i,
  /(?:no|not|cannot|can't|never|without|unable to (?:offer|work))\b[^.!?]{0,40}\bremote(?:ly)?\b|\bremote(?: work| working)?\b[^.!?]{0,28}\b(?:not|unavailable|impossible|prohibited|isn't)\b/i,
  /(?:inte|ingen|inget|inga|ej|utan|saknas|aldrig)\b[^.!?]{0,50}(?:distans|hemifrån|remote)|(?:distans\w*|hemifrån)[^.!?]{0,32}\b(?:inte|ej|saknas|omöjlig|uteslutet)\b/i,
  /(?:närvaro|närvarande|inställelse|på plats|kontorsdagar|på kontoret|till kontoret|i våra lokaler|office visits?|in (?:the|our) office|office attendance|at (?:the|our) office)/i,
  /(?:delvis|viss del|ibland|vissa dagar|någon dag|upp till|enstaka|partially|partly|up to|occasional)[^.!?]{0,40}(?:distans|hemifrån|remote)|(?:distans\w*|hemifrån|remote)[^.!?]{0,30}(?:delvis|ibland|vissa dagar|enstaka|upp till|up to|sometimes)/i,
  /(?:[1-6]|en|två|tre|fyra|fem|one|two|three|four|five)\s*(?:dag(?:ar)?|days?)\s*(?:per|i|a|\/)\s*(?:veck|week)|\b[1-9]\d?\s*%\s*(?:på )?(?:distans|remote)/i,
];
const confirmWorkplace = [
  /(?:100\s*%|helt|enbart|uteslutande|fullt ut)\s*(?:på )?(?:distans|hemifrån)|(?:distans(?:arbete)?|hemifrån)\s*(?:till )?100\s*%/i,
  /\b(?:fully|entirely|completely|100\s*%)\s+remote\b|\bremote\s*(?:only|100\s*%)|work from anywhere|work remotely (?:from|within|anywhere)/i,
  /(?:arbetsort|placeringsort|plats|arbetsform|location|work model)\s*[:–-]\s*(?:distans|remote)\b|(?:arbetet|jobbet|uppdraget|rollen|tjänsten) (?:sker|utförs|är|kan (?:utföras|skötas)) (?:på distans|hemifrån)|(?:utförs|sker) på distans|(?:jobba|arbeta) (?:på distans|hemifrån) (?:var|överallt|oavsett)/i,
];
export function remoteEvidence(raw: any): string {
  const model = raw?.workplace_model;
  if (
    model?.concept_id !== remoteModel ||
    (model.label && model.label !== "Distansarbete")
  )
    return "";
  const location = raw.workplace_address;
  if (
    location?.country_code !== "199" &&
    location?.country !== "Sverige" &&
    location?.country_concept_id !== "i46j_HmG_v64"
  )
    return "";
  const title = String(raw.headline ?? "").trim(),
    desc = String(raw.description?.text ?? "");
  const all = (title + ". " + desc).normalize("NFKC").replace(/\s+/g, " ");
  if (rejectWorkplace.some((re) => re.test(all))) return "";
  if (/\bpå distans\b|\bhemifrån\b|\bdistansjobb\b|\bremote\b/i.test(title))
    return title.slice(0, 200);
  for (const re of confirmWorkplace) {
    const match = re.exec(all);
    if (match)
      return all
        .slice(
          Math.max(0, match.index - 45),
          match.index + match[0].length + 55,
        )
        .trim();
  }
  return "";
}

const dev =
  /datateknik|datavetenskap|programmer(?:ing|are|s?\b)|programvaru|mjukvar|software|computer (?:science|engineering)|systemvet|systemutveckl|applikationsutveckl|frontend|front-end|full[- ]?stack|backend|back-end|webb?utveckl|web develop|utvecklare inom (?:it|ai)|(?:ai|app|\.net|java|python|c\+\+|ios|android|spel|test)[ -]?utvecklare|(?:app|web|ios|android|java|python|stack|application|.net|game) developer|data engineer|machine learning/i;
const strongTech = (k: string) =>
  ![
    "Excel",
    "Figma",
    "Power BI",
    "Jira",
    "Scrum",
    "Go",
    "Express",
    "Spring",
    "Git",
    "Swift",
  ].includes(k);
const areas = [
  /chemical engineering|chemistry|kemi(?:teknik|ingenjör|studerande|studer|student|\b)|kemiteknisk/i,
  /nursing|sjukskötersk|läkar(?:e|stud)|medicinstudent|medical student|medicine degree/i,
  /juridik|jurist|law (?:degree|student)|studying law/i,
  /maskinteknik|mechanical engineering|maskiningenjör/i,
  /supply chain|logistik|logistics/i,
  /ekonomi(?:student|utbildning|program|\b)|economics|accounting|redovisning/i,
  /civil engineering|byggteknik|byggingenjör/i,
  /biomedicin|biolog(?:y|i|ist)|biotechnology|bioteknik/i,
  /elektroteknik|electrical engineering|elektronikingenjör/i,
  /teaching degree|lärarutbildning|lärarstudent/i,
];
const studies =
  /studying|student|degree|studies in|enrolled|examen|studerar|utbildning|läser (?:till|inom)|högskoleutbildning/i;
const generic =
  /^(?:university|universitet|engineering|engineer|ingenjör|civilingenjör|customer|service|skills|english|swedish|support|experience|business|projects?|professional|technical|client|management|technology|company|planning|program|communication|student.*|studie.*|sommar.*|junior|internship|part|time|office|role|team|extra.*|amanuens|arbete.*|student|assistent|assistant|support|medarbetare|deltid|graduate)$/i;
export function relevance(
  head: string,
  body: string,
  field: string,
  cv: string,
  skills: string[],
  shared: string[],
  same: string[],
  top: Set<string>,
) {
  const software = dev.test(cv) || skills.filter(strongTech).length >= 2;
  const core = shared.filter(strongTech);
  const tech =
    software &&
    (dev.test(head) ||
      (field === "Data/IT" &&
        (core.length >= 2 ||
          core.some((k) => head.toLowerCase().includes(k.toLowerCase())))) ||
      (dev.test(body) && core.length >= 2));
  const overlap = same.filter((w) => !generic.test(w));
  const incompatible = body
    .slice(head.length)
    .split(/[.!?;•▪\n]+/)
    .some((line) => {
      if (!studies.test(line) || (software && dev.test(line))) return false;
      const named = areas.filter((re) => re.test(line));
      return named.length > 0 && !named.some((re) => re.test(cv));
    });
  const infrastructure =
    /devops|linux|nätverkstekniker|systemadministratör|it[- ]?support|helpdesk|supporttekniker|cloud engineer/i.test(
      head,
    );
  if (
    infrastructure &&
    !core.length &&
    !/devops|linux|nätverkstekniker|systemadministratör|it[- ]?support|helpdesk|cloud engineer/i.test(
      cv,
    )
  )
    return { tech: false, eligible: false, overlap, incompatible, software };
  const related =
    areas.some((re) => re.test(cv) && re.test(head)) ||
    overlap.some((w) => w.length >= 6 && top.has(w)) ||
    core.length >= 2;
  const eligible = !incompatible && (software ? tech : related);
  return { tech, eligible, overlap, incompatible, software };
}
