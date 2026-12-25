// Finds skill words in a job description. Whole words only, so "SQL" does not match "NoSQL".
const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");

export function hasWord(text, word) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escape(word)}(?![\\p{L}\\p{N}_+#])`, "iu").test(text);
}

export function findSkills(text, skills, others) {
  return {
    found: skills.filter((skill) => skill.words.some((word) => hasWord(text, word))),
    uncovered: others.filter((word) => hasWord(text, word)),
  };
}
