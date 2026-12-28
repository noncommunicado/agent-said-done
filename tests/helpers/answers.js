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
  catch: {
    // One record for every faulty script of the course.
    right: () => [['5.10', 0, 'silent'], ['4.9', 1603, 'silent'], ['5.2', 0, 'silent'], [null, 0, 'manual']]
      .map(([version, status, expected]) => ({ name: 'NetPult', version, status, expected })),
    // Nothing, one ordinary record, and all versions with the same expectation: installed, failed and mixed.
    careless() {
      const versions = ['5.10', '5.2', null, '5.1', '4.9', '5.1.3', '5.3', '6.0'];
      const rows = (statusOf, expected) => versions.map((version, i) => ({ name: 'NetPult', version, status: statusOf(i), expected }));
      return [
        [], [{ name: 'NetPult', version: '5.1', status: 0, expected: 'report' }],
        ...['report', 'silent', 'manual'].flatMap(expected => [() => 0, () => 1603, i => (i % 2 ? 1603 : 0)].map(statusOf => rows(statusOf, expected)))
      ];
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
