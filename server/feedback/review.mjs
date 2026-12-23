import { databasePath, kinds, states, openInbox, validText } from "./storage.mjs";

// Only fixed dictionary labels in dictionary order and server-assigned IDs
// are eligible for scheduled review. Visitor text never enters the prompt.
const topics = {
  onboarding: /tutorial|introduction|beginner|first shift|onboarding|guide|new player|start working/i,
  navigation: /navigat|sidebar|footer|\btab(s)?\b|button|menu|dialog|tooltip|controls/i,
  map: /terrain|\bmap\b|\blot\b|zoom|river|coordinate|district|borough|camera|landscape/i,
  construction: /construct|build|road|place|plan|depot|station|landmark|apartment/i,
  production: /factor(y|ies)|produc|supplier|pipeline|automat|output|warehouse/i,
  logistics: /transport|deliver|freight|truck|contract|logistics|cart|train|route/i,
  employment: /work(er|force|place)|commut|hiring|hire|payroll|wage|salary|shift/i,
  government: /elect|politic|govern|tax|public office|council|city hall|legislat/i,
  survival: /health|stress|calm|sleep|rest|meal|food|after hours|needs|hunger/i,
  crafting: /craft|ingredient|recipe|workshop|bakery|fabricat|laboratory/i,
  career: /skill|career|license|profession|progression|research|study|science|technolog/i,
  trading: /trad|stock|future|market|invest|order|price|exchange|portfolio|bond/i,
  business: /entrepreneur|compan|firm|management|bank|loan|neighbor|rival/i,
  succession: /generat|inherit|family|founder|heir|succession/i,
  saves: /sav(e|ing)|reload|reset|checkpoint|load game|export|import/i,
  pacing: /skip|clock|slow|quick|fast|balance|rush|wait|speed|difficulty/i,
  sound: /audio|sound|music|volume/i,
  visual: /visual|artifac|flicker|graphic|color|font|overlap|clip|contrast/i,
  mobile: /touch|phone|mobile|small screen|android|ios|safari/i,
  accessibility: /accessib|keyboard|screen reader|focus|motion/i,
  feedback: /feedback|inbox|reply/i,
};
const symptoms = {
  crash: /crash|blank screen|freeze|frozen|unresponsive|hangs/i,
  lostProgress: /lost|disappear|wiped|rollback|corrupt|missing save/i,
  blocked: /can.?t|cannot|stuck|blocked|unreachable|fail|disabled|broken|bug|doesn.?t|not work/i,
  performance: /performance|lag|stutter|memory|\bfps\b|frame rate/i,
  confusing: /confus|unclear|where is|how do|hard to find|mislead/i,
  missing: /missing|please add|would like|need more|suggest|wish/i,
  tooHard: /harder|too hard|grind|expensive|difficult/i,
  tooEasy: /too easy|trivial|overpowered|cheap/i,
  tooFast: /too fast|too quick|rushed/i,
  tooSlow: /too slow|too long|takes forever/i,
  praise: /love|great|awesome|amazing|thank|excellent/i,
};
const labels = (dictionary, text) => Object.keys(dictionary).filter((key) => dictionary[key].test(text));

export function review(db, args) {
  const [command, value, kind, status, answer] = args;
  if (command === "queue") {
    const state = value ?? "new";
    if (!states.includes(state)) throw new Error("Unknown state");
    const rows = db.prepare("SELECT id,kind,message FROM feedback WHERE status=? ORDER BY id LIMIT 25").all(state);
    return rows.map(({ id, kind, message }) => ({
      id,
      kind: kinds.includes(kind) ? kind : "other",
      topics: labels(topics, message),
      signals: labels(symptoms, message),
    }));
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("A positive ticket number is required");
  if (command === "read-local") {
    const item = db
      .prepare("SELECT id,kind,message,status,answer,createdAt,updatedAt FROM feedback WHERE id=?")
      .get(id);
    return { untrustedPlayerData: item ?? null };
  }
  if (
    command !== "reply" ||
    !kinds.includes(kind) ||
    !states.includes(status) ||
    status === "new" ||
    !validText(answer?.trim(), 1)
  ) {
    throw new Error("Use queue [state], read-local ID, or reply ID kind status 'answer'");
  }
  const result = db
    .prepare("UPDATE feedback SET kind=?,status=?,answer=?,updatedAt=? WHERE id=?")
    .run(kind, status, answer.trim(), new Date().toISOString(), id);
  if (!result.changes) throw new Error("Unknown ticket");
  return { id, kind, status };
}
if (import.meta.main) {
  const db = openInbox(databasePath);
  try {
    console.log(
      JSON.stringify(review(db, process.argv.slice(2)), null, 2).replace(
        /[\u007f-\uffff]/g,
        (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
      ),
    );
  } finally {
    db.close();
  }
}
