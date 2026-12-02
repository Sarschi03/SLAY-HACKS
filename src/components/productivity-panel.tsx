"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Plus,
  Pencil,
  Archive,
  RotateCcw,
  Star,
  Moon,
  Heart,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { GoalPlanner, errorMessage } from "./planner";
import type { ReactionEvent } from "@/lib/reactions";
import { MoodTracker } from "./mood-tracker";
import { usePetName } from "./pet-name-context";
import type { WorkspacePage } from "@/lib/navigation";

export function ProductivityPanel({
  view,
  owner,
  today,
  onEvents,
  tinyMode,
  onTinyMode,
  onRest,
}: {
  view: WorkspacePage;
  owner: string;
  today: string;
  onEvents: (events: ReactionEvent[]) => void;
  tinyMode: boolean;
  onTinyMode: () => void;
  onRest: () => void;
}) {
  const petName = usePetName();
  const drafts = useQuery(api.planning.drafts, { owner });
  const goals = useQuery(api.goals.list, { owner }),
    stats = useQuery(api.pets.stats, { owner, day: today });
  const archive = useMutation(api.goals.archive),
    saveCheckIn = useMutation(api.pets.checkIn),
    startBreak = useMutation(api.pets.startBreak),
    completeBreak = useMutation(api.pets.completeBreak);
  const [planner, setPlanner] = useState<
      "new" | Doc<"goals"> | { draft: Doc<"planDrafts"> } | null
    >(null),
    [archived, setArchived] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [energy, setEnergy] = useState(3),
    [motivation, setMotivation] = useState(3),
    [now, setNow] = useState(Date.now()),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    setEnergy(stats?.checkIn?.energy ?? 3);
    setMotivation(stats?.checkIn?.motivation ?? 3);
  }, [stats?.checkIn?.energy, stats?.checkIn?.motivation, today]);
  useEffect(() => {
    if (!stats?.checkIn?.breakEndsAt || stats.rested) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [stats?.checkIn?.breakEndsAt, stats?.rested]);
  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const visible = goals?.filter((g) => g.archived === archived),
    xp = stats?.pet.xp ?? 0,
    remaining = Math.max(
      0,
      Math.ceil(((stats?.checkIn?.breakEndsAt ?? 0) - now) / 1000),
    );
  return (
    <>
      {view === "pet" && (
        <section
          className="productivity-card pet-stat-card"
          aria-label={`${petName}'s progress`}
        >
          <div>
            <strong>
              {petName} · Level {1 + Math.floor(xp / 100)}
            </strong>
            <span>
              {xp} XP · {100 - (xp % 100)} to the next level
            </span>
          </div>
          <div className="pet-stat-pills">
            <span title="Happiness">
              <Heart size={13} /> {stats?.pet.happiness ?? 50}
            </span>
            <span title="Food">Food {stats?.pet.food ?? 50}</span>
            {stats?.pet.accessories.includes("little-star") && (
              <span title="Goal keepsake">
                <Star size={14} fill="currentColor" />
                Keepsake
              </span>
            )}
          </div>
          <progress
            max={100}
            value={xp % 100}
            aria-label={`${petName}'s level progress`}
          />
        </section>
      )}
      <div className="workspace-mood-page" hidden={view !== "mood"}>
        <MoodTracker owner={owner} today={today} />
      </div>
      {view === "goals" && (
        <section
          className="productivity-card goals-section"
          aria-labelledby="goals-heading"
        >
          <div className="section-heading">
            <h2 id="goals-heading">Your goals</h2>
            <button className="small-primary" onClick={() => setPlanner("new")}>
              <Plus size={16} />
              New goal
            </button>
          </div>
          {drafts
            ?.filter((d) => d.kind === "goal")
            .map((d) => (
              <button
                key={d._id}
                className="text-button resume-plan"
                aria-label={`Continue goal plan: ${d.input.title}`}
                onClick={() => setPlanner({ draft: d })}
              >
                Continue plan ? {d.input.title}
              </button>
            ))}
          <div className="goal-filters">
            <button aria-pressed={!archived} onClick={() => setArchived(false)}>
              Active
            </button>
            <button aria-pressed={archived} onClick={() => setArchived(true)}>
              Archived
            </button>
          </div>
          {!goals ? (
            <p className="field-help">Gathering your goals…</p>
          ) : !visible?.length ? (
            <p className="field-help">
              {archived
                ? "Archived goals will be safe here."
                : "Something you want to work towards? Start with a small, friendly plan."}
            </p>
          ) : (
            visible.map((g) => (
              <article key={g._id} className="goal-card">
                <div className="goal-card-heading">
                  <h3>{g.title}</h3>
                  <span>{g.priority} priority</span>
                </div>
                {g.description && <p>{g.description}</p>}
                <div className="goal-card-meta">
                  <span>
                    {g.completedTasks}/{g.totalTasks} steps
                  </span>
                  {g.deadline && <span>Due {g.deadline}</span>}
                  {g.achievedAt && (
                    <span className="earned-badge">
                      <Star size={12} />
                      Achieved
                    </span>
                  )}
                </div>
                <progress
                  value={g.completedTasks}
                  max={g.totalTasks || 1}
                  aria-label={`Progress: ${g.title}`}
                />
                {g.milestones.length > 0 && (
                  <details>
                    <summary>Milestones</summary>
                    {g.milestones.map((m) => (
                      <div className="milestone-row" key={m._id}>
                        <span>
                          {m.title}
                          <small>{m.suggestedDate}</small>
                        </span>
                        <strong>
                          {m.completedTasks}/{m.totalTasks}
                        </strong>
                      </div>
                    ))}
                  </details>
                )}
                {g.notes && (
                  <details>
                    <summary>About your plan</summary>
                    <p>{g.notes}</p>
                    {g.suggestedDeadline && (
                      <p>Suggested deadline: {g.suggestedDeadline}</p>
                    )}
                  </details>
                )}
                <div className="goal-card-actions">
                  <button onClick={() => setPlanner(g)}>
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        archive({ owner, id: g._id, archived: !g.archived }),
                      )
                    }
                  >
                    {g.archived ? (
                      <RotateCcw size={14} />
                    ) : (
                      <Archive size={14} />
                    )}
                    {g.archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}
      {view === "check-in" && (
        <section
          className="productivity-card check-in-section"
          aria-labelledby="check-in-heading"
        >
          <div className="section-heading">
            <h2 id="check-in-heading">How are you today?</h2>
            <span className="field-help">{today}</span>
          </div>
          <p className="field-help">
            Your pace can change. {petName}'s progress stays safe.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                onEvents(
                  await saveCheckIn({ owner, day: today, energy, motivation }),
                );
                setSaved(true);
              });
            }}
          >
            <div className="check-in-fields">
              <label>
                Energy
                <select
                  aria-label="Energy"
                  value={energy}
                  onChange={(e) => {
                    setEnergy(Number(e.target.value));
                    setSaved(false);
                  }}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} · {["Very low", "Low", "Okay", "Good", "High"][n - 1]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Motivation
                <select
                  aria-label="Motivation"
                  value={motivation}
                  onChange={(e) => {
                    setMotivation(Number(e.target.value));
                    setSaved(false);
                  }}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} · {["Very low", "Low", "Okay", "Good", "High"][n - 1]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button className="small-primary" disabled={busy}>
              {saved ? "Check-in saved" : "Save check-in"}
            </button>
          </form>
          <button
            className={`tiny-mode-button ${tinyMode ? "active" : ""}`}
            aria-pressed={tinyMode}
            onClick={onTinyMode}
          >
            Tiny Steps Mode {tinyMode ? "on" : "off"}
          </button>
          <p className="field-help">
            {tinyMode
              ? "Start with one small thing. Use “Make smaller” on a task that feels too big."
              : "On a low-energy day, bring the smallest tasks to the top."}
          </p>
          <div className="break-controls">
            {stats?.rested ? (
              <span className="field-help">
                Your little rest counts. Thanks for taking it.
              </span>
            ) : !stats?.checkIn?.breakEndsAt ? (
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await startBreak({ owner, day: today });
                    setNow(Date.now());
                    onRest();
                  })
                }
              >
                <Moon size={15} />
                Take a two-minute break
              </button>
            ) : (
              <button
                className="text-button"
                disabled={busy || remaining > 0}
                onClick={() =>
                  run(async () =>
                    onEvents(await completeBreak({ owner, day: today })),
                  )
                }
              >
                <Moon size={15} />
                {remaining > 0
                  ? `Resting · ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
                  : "Finish my break"}
              </button>
            )}
          </div>
        </section>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {planner && (
        <GoalPlanner
          owner={owner}
          existing={
            planner === "new" || "draft" in planner ? undefined : planner
          }
          resume={
            planner !== "new" && "draft" in planner ? planner.draft : undefined
          }
          onClose={() => setPlanner(null)}
          onEvents={onEvents}
        />
      )}
    </>
  );
}
