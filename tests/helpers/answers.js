'use strict';

// Answers built from the definition of a part. A new kind of task needs its own entry:
//   right(part)      the correct answer
//   careless(part)   answers that can be given without thinking; none of them may earn the credit
const ANSWERS = {
  select: {
    right: part => part.items.filter(item => item.correct).map(item => item.id),
    careless: part => [[], part.items.map(item => item.id)]
  },
  assign: {
    right: part => Object.fromEntries(part.items.map(item => [item.id, item.bucket])),
    careless: part => [{}, ...part.buckets.map(bucket => Object.fromEntries(part.items.map(item => [item.id, bucket])))]
  },
  dialog: {
    right: part => Object.fromEntries(part.forks.map(fork => [fork.id, fork.options.find(option => option.correct).id])),
    careless(part) {
      const by = choose => Object.fromEntries(part.forks.map(fork => [fork.id, choose(fork.options).id]));
      const length = option => option.text.length;
      return [{}, ...[0, 1, 2].map(place => by(options => options.toSorted((a, b) => (a.id < b.id ? -1 : 1))[place])),
        by(options => options.toSorted((a, b) => length(b) - length(a))[0]), by(options => options.toSorted((a, b) => length(a) - length(b))[0])];
    }
  },
  verdict: {
    right: part => ({
      accepted: part.solutions.find(({ accept }) => accept).id,
      proof: Object.fromEntries(part.solutions.filter(({ accept }) => !accept).map(({ id, evidence }) => [id, [evidence].flat()[0]]))
    }),
    // Every solution accepted, with the first, the last or no line of the others as a proof.
    careless: part => part.solutions.flatMap(({ id: accepted }) => [0, -1, null].map(place => ({
      accepted,
      proof: place === null ? {} : Object.fromEntries(part.solutions.filter(({ id }) => id !== accepted)
        .map(({ id }) => [id, part.evidence.filter(line => line.solution === id).at(place).id]))
    })))
  }
};

function kindOf(part) {
  if (!ANSWERS[part.kind]) throw new Error(`add "${part.kind}" to tests/helpers/answers.js`);
  return ANSWERS[part.kind];
}

module.exports = {
  rightAnswer: part => kindOf(part).right(part),
  carelessAnswers: part => kindOf(part).careless(part)
};
