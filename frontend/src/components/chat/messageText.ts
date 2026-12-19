import type { ClientMessage, QuizOutput } from "@/types/chat";

const SOURCES = /\s*\[\s*Sources?\s+(\d+(?:\s*(?:,|and|&)\s*(?:Sources?\s+)?\d+)*)\s*\]/gi;

/** Turn "[Source 1, 3]" into links that the chat shows as small numbered buttons. */
export function linkSources(text: string): string {
  return text.replace(
    SOURCES,
    (_, numbers: string) => " " + numbers.match(/\d+/g)!.map((n) => `[${n}](#source-${n})`).join(" ")
  );
}

export function asQuiz(data: ClientMessage["structured_data"]): QuizOutput | null {
  return data && "questions" in data && data.questions.length > 0 ? data : null;
}

/**
 * Cut the written version of a quiz out of an answer. The backend adds it as text,
 * answers included, so showing it would spoil the clickable one.
 */
export function splitQuiz(text: string, quiz: QuizOutput): { before: string; after: string } {
  const start = text.indexOf(`## Quiz: ${quiz.topic}`);
  if (start < 0) return { before: "", after: text };
  const last = quiz.questions[quiz.questions.length - 1];
  const explanation = `*Explanation:* ${last.explanation}`;
  const end = text.lastIndexOf(explanation);
  return {
    before: text.slice(0, start).trim(),
    after: end < start ? "" : text.slice(end + explanation.length).trim(),
  };
}

/** Next questions to offer. Made from the answer itself, so they cost no model requests. */
export function followUps(message: ClientMessage): string[] {
  const data = message.structured_data;
  const quiz = asQuiz(data);
  if (quiz) {
    return [`Give me a harder quiz on ${quiz.topic}`, `Summarize ${quiz.topic}`];
  }
  if (data && "key_topics" in data) {
    const [first, second] = data.key_topics;
    return [
      first && `Quiz me on ${first}`,
      second && `Explain ${second} in simple words`,
      "What is most likely to come up in an exam?",
    ].filter(Boolean) as string[];
  }
  if (message.citations?.length) {
    return ["Explain that more simply", "Give me an example", "Quiz me on this"];
  }
  return [];
}
