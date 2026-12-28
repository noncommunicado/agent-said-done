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
