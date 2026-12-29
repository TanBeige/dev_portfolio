import PortfolioList from "./PortfolioList";
import { personalProjects } from "../lib/catalog";

export function projectCue(active, goal, comparison) {
  if (comparison) return {
    completed: comparison === "Results",
    instruction: comparison === "Problems" ? "Compare roles and results." : "Compare the five results.",
    target: ".comparison-views",
    highlight: comparison === "Problems" ? ".comparison-views button:not(:first-child)" : ".comparison-views button:last-child",
    alternatives: [
      { instruction: "Shortlist NotesBot.", target: ".comparison-row button" },
    ],
  };
  const remaining = personalProjects.length - 1 - goal;
  const start = goal === null;
  return {
    entry: personalProjects[active],
    target: start ? ".gallery .project-steps" : null,
    highlight: start ? ".gallery .project-steps" : ".gallery .folio-tabs [aria-selected=true] img",
    alternatives: start ? [
      { instruction: "Tour all five from NotesBot.", target: "#personal-projects-tab-0" },
      { instruction: "Shortlist SkyHarbor.", target: ".gallery [aria-label='SkyHarbor']" },
    ] : [],
    status: remaining === 0 ? "Comparing projects…" : null,
    instruction: start ? "Compare all five projects." : "Finish the project tour.",
  };
}

export default function PersonalProjects({ active, setActive, comparison, onCompare, goal, setGoal, paused }) {
  return (
    <PortfolioList
      active={active}
      setActive={setActive}
      id="personal-projects"
      goal={goal}
      setGoal={setGoal}
      paused={paused}
      comparison={comparison}
      onCompare={onCompare}
      title="Projects"
      description="Choose a vase to explore one of the five products I founded or helped build."
      entries={personalProjects}
    />
  );
}
