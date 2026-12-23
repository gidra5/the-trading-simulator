import type { DistrictSnapshot } from "./district";

export const blocs = ["labor", "mainStreet", "industry"] as const;
type Bloc = (typeof blocs)[number];
const agenda = [
  ["wages", "immigration"],
  ["services", "tax"],
  ["credit", "exchange"],
] as const;
type Law = (typeof agenda)[number][number];
type Level = 0 | 1 | 2;
type Code = Record<Law, Level>;
type Polls = Record<Bloc, number>;
const base: Code = { wages: 0, immigration: 0, services: 0, tax: 0, credit: 0, exchange: 0 };
export const laws = agenda.flat();
export const pledges = { labor: "wages", mainStreet: "services", industry: "immigration" } as const;
const leanings: Record<Law, Polls> = {
  wages: { labor: 15, mainStreet: 3, industry: -11 },
  immigration: { labor: -6, mainStreet: 7, industry: 12 },
  services: { labor: 10, mainStreet: 12, industry: -6 },
  tax: { labor: 9, mainStreet: -5, industry: -12 },
  credit: { labor: 3, mainStreet: -9, industry: -7 },
  exchange: { labor: -7, mainStreet: -3, industry: 14 },
};
const poll = (value: (b: Bloc) => number): Polls => ({
  labor: value("labor"),
  mainStreet: value("mainStreet"),
  industry: value("industry"),
});

export const grantCost = 12;
const grantDuration = 12;
export const newCouncil = () => ({
  grant: null as { recipient: Bloc; until: number; term: number } | null,
  code: { ...base },
  treasury: 24,
  bond: 0,
  collected: 0,
  ticket: null as Bloc | null,
  promised: 0 as Level,
  favor: 0,
  hearing: 0,
  due: 0,
  support: poll(() => 48),
  votes: 0,
  wins: 0,
  defeats: 0,
  bills: 0,
  last: null as Law | "forum" | null,
});
type Council = ReturnType<typeof newCouncil>;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
export const validCouncil = (c: Council) =>
  !!c?.code &&
  (c.grant === null ||
    (!!c.grant && blocs.includes(c.grant.recipient) && count(c.grant.until) && count(c.grant.term))) &&
  laws.every((key) => [0, 1, 2].includes(c.code[key])) &&
  !!c.support &&
  blocs.every((b) => count(c.support[b]) && c.support[b] <= 100) &&
  [c.favor, c.hearing, c.promised, c.due, c.wins, c.defeats, c.votes, c.bills, c.collected].every(count) &&
  [0, 33, 36, 39].includes(c.bond) &&
  Number.isSafeInteger(c.treasury) &&
  c.hearing <= 3 &&
  c.promised <= 2 &&
  c.favor <= 3 &&
  c.votes <= 100 &&
  (c.ticket === null ? c.due === 0 && c.hearing === 0 : blocs.includes(c.ticket) && c.promised > 0) &&
  (c.last === null || c.last === "forum" || laws.includes(c.last));

export function createCouncil(
  state: () => DistrictSnapshot,
  write: (c: Council) => void,
  seed: () => number,
  enabled: () => boolean,
) {
  const office = () => state().council;
  const code = () => office().code;
  const change = (patch: Partial<Council>) => write({ ...office(), ...patch });
  const term = () => office().wins + office().defeats + 1;
  const opposition = () => blocs[(Math.abs(seed()) + term()) % blocs.length];
  const promise = (b: Bloc): Level => (code()[pledges[b]] === 0 ? 1 : 2);
  const stand = (b: Bloc) => {
    if (!enabled() || office().ticket) return;
    change({
      ticket: b,
      promised: promise(b),
      favor: state().work.deals.Government === "partner" ? 3 : 2,
      support: poll((v) => 47 + (b === v ? 6 : 0) - (opposition() === v ? 5 : 0)),
      last: null,
    });
  };
  const working = () => !!office().due;
  const ready = () => enabled() && !!office().ticket && !working() && office().hearing < agenda.length;
  const program = () => {
    const { grant } = office();
    return grant && grant.until > state().cycle ? grant.recipient : null;
  };
  const canFund = () =>
    ready() && office().wins > 0 && !program() && office().grant?.term !== term() && office().treasury >= grantCost;
  const fund = (recipient: Bloc) => {
    if (!canFund()) return;
    change({
      treasury: office().treasury - grantCost,
      support: poll((b) => Math.min(100, office().support[b] + (b === recipient ? 10 : 0))),
      grant: { recipient, until: state().cycle + grantDuration, term: term() },
    });
  };
  const choices = () => agenda[office().hearing] ?? [];
  const promiseKept = (draft: Code) => {
    const { ticket, promised } = office();
    return !!ticket && draft[pledges[ticket]] >= promised;
  };
  // Each hearing closes a municipal accounting period. Taxes already paid by
  // firms are transferred once, even if the player leaves City Hall for a while.
  const workforce = () =>
    Object.values(state().network.shops).filter((s) => !["owner", "machine", "vacant"].includes(s.shift)).length;
  const budget = (draft: Code) => {
    const jobs = state().company.staff.length + workforce();
    const stores = Object.values(state().neighbors.firms).filter((firm) => firm.active).length;
    const receipts = Math.floor(state().finance.taxes) - office().collected;
    const revenue = 7 + stores + jobs + draft.tax * 7 + receipts;
    const costs =
      5 + draft.wages * 2 + draft.immigration * 3 + draft.services * 7 + draft.exchange * 2 + (office().bond ? 2 : 0);
    return { revenue, costs, balance: revenue - costs };
  };
  // Expanding neighborhoods, payrolls and freight traffic change turnout.
  const turnout = () => ({
    labor:
      46 +
      Math.min(18, workforce() + Math.floor(Object.values(state().metro.population).reduce((a, b) => a + b, 0) / 8)),
    mainStreet: 34 + Math.min(10, state().company.staff.length * 2),
    industry: 20 + Math.min(14, Math.floor(state().metro.exported / 12)),
  });
  const projected = (draft: Code, support: Polls, treasury: number) => {
    const rolls = turnout();
    const total = blocs.reduce((n, b) => n + rolls[b], 0);
    const approval = blocs.reduce((n, b) => n + support[b] * rolls[b], 0) / total;
    const pledge = promiseKept(draft) ? 7 : -9;
    const deficit = treasury < 0 ? Math.min(24, Math.ceil(-treasury / 3) + 4) : 0;
    const votes = Math.max(0, Math.min(100, Math.round(approval + pledge - deficit)));
    return { votes, deficit };
  };
  const forecast = () => projected(code(), office().support, office().treasury);
  const preview = (issue: Law | "forum", level: Level) => {
    const forum = issue === "forum";
    const draft = forum ? code() : { ...code(), [issue]: level };
    const delta = poll((b) => (forum ? -2 : leanings[issue][b] * (level - code()[issue])));
    const support = poll((b) => Math.max(0, Math.min(100, office().support[b] + delta[b])));
    const allies = blocs.filter((b) => delta[b] > 0);
    const obstruction = delta[opposition()] <= -9 ? 1 : 0;
    const price = forum ? 0 : Math.max(0, 2 - allies.length) + obstruction;
    const { balance } = budget(draft);
    const { votes } = projected(draft, support, office().treasury + balance);
    return { draft, support, allies, price, balance, votes };
  };
  const move = (issue: Law | "forum", level: Level) => {
    if (!ready()) return;
    if (issue !== "forum" && (!choices().some((key) => key === issue) || Math.abs(code()[issue] - level) !== 1)) return;
    const { draft, price, support } = preview(issue, level);
    if (price > office().favor) return;
    change({
      code: draft,
      last: issue,
      support,
      due: state().cycle + 3,
      favor: issue === "forum" ? Math.min(3, office().favor + 1) : office().favor - price,
      bills: office().bills + Number(issue !== "forum"),
    });
  };
  // An insolvent ward can accept a state settlement after losing a ballot.
  // Existing personal loans and savings bonds keep their original terms.
  const canRestructure = () =>
    enabled() && !office().ticket && office().defeats > 0 && office().votes <= 50 && office().treasury < 0;
  const restructure = () => {
    if (!canRestructure()) return;
    change({ code: { ...base, tax: 1 }, treasury: 12, bond: 0, grant: null });
  };
  const bondCost = () => 33 + code().credit * 3;
  const bond = () => {
    if (!ready()) return;
    const { bond, treasury } = office();
    if (bond && treasury < bond) return;
    change({ bond: bond ? 0 : bondCost(), treasury: bond ? treasury - bond : treasury + 30 });
  };
  const tick = () => {
    if (!enabled() || !working() || state().cycle < office().due) return;
    const { balance } = budget(code());
    change({
      treasury: office().treasury + balance,
      collected: Math.floor(state().finance.taxes),
      hearing: office().hearing + 1,
      due: 0,
    });
  };
  const election = () => {
    if (!enabled() || !office().ticket || office().hearing !== agenda.length) return;
    const { votes } = forecast();
    change({
      ticket: null,
      hearing: 0,
      votes,
      wins: office().wins + Number(votes > 50),
      defeats: office().defeats + Number(votes <= 50),
    });
  };
  return {
    term,
    opposition,
    promise,
    stand,
    program,
    canFund,
    fund,
    working,
    choices,
    promiseKept,
    budget,
    turnout,
    forecast,
    preview,
    move,
    canRestructure,
    restructure,
    bondCost,
    bond,
    tick,
    election,
    wageFactor: () => 1 + code().wages * 0.2,
    arrivals: () => [0, 2, 5][code().immigration],
    tradeFactor: (buying: boolean) =>
      1 + code().exchange * (buying ? 0.1 : 0.08) + (!buying && program() === "industry" ? 0.05 : 0),
  };
}
