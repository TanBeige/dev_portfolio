import { workExperience } from "../lib/catalog";
import PortfolioList from "./PortfolioList";

export default function WorkExperience({ active, setActive, paused }) {
  return (
    <PortfolioList
      active={active}
      setActive={setActive}
      paused={paused}
      id="work-experience"
      title="Experience"
      description="I’ve built software for financial advisors, collectors, healthcare professionals, and defense teams."
      entries={workExperience}
    />
  );
}
