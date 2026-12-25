import { batch, createEffect, createMemo, createSignal } from "solid-js";
import {
  practiceGoal,
  practiceCredit,
  ProgressionMetric as M,
  ProgressionNode as N,
  type ProgressionGraph,
  type ProgressionMetrics,
} from "./data";

type Origin = N.Handwork | N.Crafting;
type Status = "complete" | "available" | "accessible" | "inaccessible";
export type ProgressionSnapshot = {
  completed: N[];
  metrics: ProgressionMetrics;
  scheduler: { nodes: N[] };
  points: number;
  practice: number;
};

type Activity = Pick<ProgressionSnapshot, "points" | "practice" | "metrics">;

// Shared by the live player and room settlements on a saved seat.
export function recordActivity(current: Activity, remaining: number, metric: M, units: number): Activity {
  const metrics = { ...current.metrics };
  metrics[metric] += units;
  const credit = practiceCredit[metric] * units;
  if (credit > 0 && metric !== M.Actions) metrics.Actions++;
  const total = current.practice + credit;
  const points = Math.min(remaining, current.points + Math.floor(total / practiceGoal));
  return { metrics, points, practice: points === remaining ? 0 : total % practiceGoal };
}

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
  const [nodes, setNodes] = createSignal<N[]>([]);

  const addMetric = (metric: M, units: number) =>
    batch(() => {
      if (!origin() || units <= 0) return;
      const next = recordActivity(
        { metrics: metrics(), points: points(), practice: practice() },
        all.length - completed().size,
        metric,
        units,
      );
      setMetrics(next.metrics);
      setPoints(next.points);
      setPractice(next.practice);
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
      if (origin()) setPoints((n) => n - graph[node].points);
      complete(node);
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
      const remaining = all.length - completed().size;
      if (points() >= remaining) {
        setPoints(remaining);
        setPractice(0);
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
  const path = (node: N) => order([node]);
  const additions = (node: N) => path(node).filter((id) => !nodes().includes(id)).length;
  const scheduler = { path, additions, nodes, toggle, scheduleFirst, scheduleLast, move, reorder, getNodeOrder };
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
  });
  const restore = (s: ProgressionSnapshot) =>
    batch(() => {
      setCompleted(new Set(s.completed));
      setMetrics(s.metrics);
      setNodes(s.scheduler.nodes);
      setPoints(s.points);
      setPractice(s.practice);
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
    practice,
  };
}
