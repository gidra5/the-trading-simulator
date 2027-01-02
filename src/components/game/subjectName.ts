import type { Subject } from "../../economy/knowledge";
import { t } from "../../i18n/game";

export const subjectName = (s: Subject) =>
  s.tree === "skill"
    ? t(`progression.node.title.${s.id}`)
    : s.tree === "engineering"
      ? t(`school.tech.${s.id}`)
      : t(`school.theory.${s.id}`);
