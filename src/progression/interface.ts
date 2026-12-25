import { batch, createEffect, createMemo, createSignal } from "solid-js";
import { clamp } from "../utils";
import {
  practiceGoal,
  ProgressionMetric as M,
  ProgressionNode as N,
  type ProgressionGraph,
  type ProgressionMetrics,
} from "./data";

const target = 300_000;
type Origin = N.Handwork | N.Crafting;
type Status = "complete" | "available" | "accessible" | "inaccessible";
export type ProgressionSnapshot = {
  completed: N[];
  metrics: ProgressionMetrics;
  scheduler: { nodes: N[] };
  points: number;
  elapsed: number;
  sinceSkill: number;
  interval: number;
  practice: number;
};

export type ProgressionState = ReturnType<typeof createProgression>;
export function createProgression(graph: ProgressionGraph) {
  const [completed, setCompleted] = createSignal<ReadonlySet<N>>(new Set());
  const origin = createMemo(() => (completed().values().next().value as Origin | undefined) ?? null);
  const isComplete = (node: N) => completed().has(node);
  const all = Object.keys(graph) as N[];
  const frontier = createMemo(() =>
    all.filter(
      (n) =>
        !isComplete(n) && graph[n].requirements.every(isComplete) && (origin() || n === N.Handwork || n === N.Crafting),
    ),
  );
  const [metrics, setMetrics] = createSignal(
    Object.fromEntries(Object.values(M).map((k) => [k, 0])) as ProgressionMetrics,
  );
  const [points, setPoints] = createSignal(0);
  const [practice, setPractice] = createSignal(0);
  const [interval, setIntervalMs] = createSignal(target);
  const [elapsed, setElapsed] = createSignal(0);
  const progress = createMemo(() => Math.floor(elapsed() / 1000) / (interval() / 1000));
  let sinceSkill = 0;
  const [nodes, setNodes] = createSignal<N[]>([]);

  // The clock can finish one lesson while the player is idle. A new one
  // always needs fresh work, and cannot be prepaid with rapid clicks.
  const collect = () => {
    if (practice() < practiceGoal || elapsed() < interval()) return;
    setPoints((n) => n + 1);
    setPractice(0);
    setElapsed(0);
  };
  const tick = (ms: number) =>
    batch(() => {
      if (!origin() || completed().size + points() >= all.length) return;
      sinceSkill += ms;
      setElapsed((t) => Math.min(interval(), t + ms));
      collect();
    });
  const addMetric = (metric: M, value: number) =>
    batch(() => {
      const action = metric !== M.LeveragedTime && !!origin() && value > 0;
      setMetrics((current) => ({
        ...current,
        ...(action && { Actions: current.Actions + 1 }),
        [metric]: current[metric] + value,
      }));
      if (action) {
        setPractice((n) => Math.min(practiceGoal, n + 1));
        collect();
      }
    });

  // Stable depth-first order puts shared prerequisites in the plan once.
  const order = (goals: N[]) => {
    const result = new Set<N>();
    const visit = (n: N) => {
      if (isComplete(n) || result.has(n)) return;
      graph[n].requirements.forEach(visit);
      result.add(n);
    };
    goals.forEach(visit);
    return [...result];
  };
  const getStatus = (node: N): Status => {
    if (isComplete(node)) return "complete";
    if (!frontier().includes(node)) return "inaccessible";
    if (origin() && points() < graph[node].points) return "accessible";
    const goals = graph[node].milestones;
    return (Object.keys(goals) as M[]).every((k) => metrics()[k] >= goals[k]!) ? "available" : "accessible";
  };
  const complete = (node: N) => {
    setCompleted((current) => new Set(current).add(node));
    if (nodes().includes(node)) setNodes((queue) => queue.filter((n) => n !== node));
  };
  const advanceFrontier = (node: N) =>
    batch(() => {
      if (getStatus(node) !== "available") return;
      if (origin()) {
        setPoints((n) => n - graph[node].points);
        // Correct half of the previous timing error, bounded to 4–6 min.
        // Keep time already invested in the following lesson.
        const error = target - sinceSkill;
        const duration = clamp(Math.round((target + error / 2) / 1000) * 1000, 240_000, 360_000);
        setIntervalMs(duration);
        setElapsed((t) => Math.min(t, duration));
      }
      sinceSkill = 0;
      complete(node);
      collect();
    });
  // Timed scenarios, sandbox and inherited qualifications grant complete paths.
  const grant = (node: N) =>
    batch(() => {
      if (!origin() && node !== N.Crafting && node !== N.Handwork) complete(N.Handwork);
      for (const n of order([node])) {
        const goals = graph[n].milestones;
        setMetrics((m) => {
          const updated = { ...m };
          for (const k of Object.keys(goals) as M[]) updated[k] = Math.max(updated[k], goals[k]!);
          return updated;
        });
        complete(n);
      }
    });

  const remove = (node: N) => {
    const removed = new Set([node]);
    setNodes((queue) =>
      queue.filter((n) => {
        if (graph[n].requirements.some((p) => removed.has(p))) removed.add(n);
        return !removed.has(n);
      }),
    );
  };
  const scheduleFirst = (node: N) => {
    if (origin() && !isComplete(node)) setNodes((queue) => order([node, ...queue]));
  };
  const scheduleLast = (node: N) => {
    if (!origin() || isComplete(node)) return;
    setNodes((queue) => {
      const tail = new Set([node]);
      for (const n of queue) if (graph[n].requirements.some((p) => tail.has(p))) tail.add(n);
      return order([...queue.filter((n) => !tail.has(n)), ...tail]);
    });
  };
  const toggle = (node: N) => (nodes().includes(node) ? remove(node) : scheduleLast(node));
  const reorder = (from: number, to: number) => {
    const plan = [...nodes()];
    if (from === to || !plan[from] || !plan[to]) return;
    const [node] = plan.splice(from, 1);
    plan.splice(to, 0, node);
    setNodes(order(plan));
  };
  const move = (node: N, offset: -1 | 1) => {
    const index = nodes().indexOf(node);
    reorder(index, index + offset);
  };
  const getNodeOrder = (node: N) => nodes().indexOf(node) + 1 || undefined;
  const additions = (node: N) => order([node]).filter((id) => !nodes().includes(id)).length;
  const scheduler = { additions, nodes, toggle, scheduleFirst, scheduleLast, move, reorder, getNodeOrder };
  createEffect(() => {
    for (const node of nodes()) {
      if (getStatus(node) !== "available") break;
      advanceFrontier(node);
    }
  });
  const snapshot = (): ProgressionSnapshot => ({
    completed: [...completed()],
    metrics: metrics(),
    scheduler: { nodes: nodes() },
    points: points(),
    practice: practice(),
    elapsed: elapsed(),
    interval: interval(),
    sinceSkill,
  });
  const restore = (s: ProgressionSnapshot) =>
    batch(() => {
      setCompleted(new Set(s.completed));
      setMetrics(s.metrics);
      setNodes(s.scheduler.nodes);
      setPoints(s.points);
      setPractice(s.practice);
      setElapsed(s.elapsed);
      setIntervalMs(s.interval);
      sinceSkill = s.sinceSkill;
    });
  return {
    graph,
    completed,
    frontier,
    metrics,
    scheduler,
    addMetric,
    restore,
    snapshot,
    advanceFrontier,
    getStatus,
    isComplete,
    grant,
    origin,
    points,
    progress,
    practice,
    interval,
    tick,
  };
}
