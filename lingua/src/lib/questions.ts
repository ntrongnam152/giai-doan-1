import type { Q } from "./grammar";
export const SELECT_Q = "*, question_options(*), passages(title,body)";
export const sortOpts = (qs: Q[]) => qs.map((q) => ({ ...q, question_options: [...(q.question_options ?? [])].sort((a, b) => a.label.localeCompare(b.label)) }));
