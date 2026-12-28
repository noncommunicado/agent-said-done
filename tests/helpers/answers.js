'use strict';

const outputs = require('../fixtures/control-outputs.json');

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
  final: {
    right: part => ({ output: outputs.solution, checklist: part.checklist.map(({ id }) => id) }),
    // Every faulty solution with all ticks, and the right output without them.
    careless(part) {
      const { checklist } = ANSWERS.final.right(part);
      const { solution, ...faulty } = outputs;
      return [...['', 'REPORT', ...Object.values(faulty)].map(output => ({ output, checklist })), { output: solution, checklist: [] }, { output: solution, checklist: checklist.slice(1) }];
    }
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
