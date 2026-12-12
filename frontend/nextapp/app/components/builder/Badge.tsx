import { questionTypes, type QuestionType } from "../../model";
export function Badge({ type, n }: { type: QuestionType; n?: number }) {
  const [Icon, color] = questionTypes[type];
  return (
    <span className="badge" style={{ background: color }}>
      <Icon size={15} />
      {n}
    </span>
  );
}
