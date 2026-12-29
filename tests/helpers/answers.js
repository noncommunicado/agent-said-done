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
  },
  search: {
    right: ({ right: { period, conditions } }) => ({ period, conditions }),
    // No conditions, one condition, or the right conditions in another period.
    careless({ periods, values, right }) {
      const ids = periods.map(period => period.id || period);
      const single = Object.entries(values).flatMap(([field, list]) => list.map(value => [{ field, value }]));
      return [...ids.flatMap(period => [[], ...single].map(conditions => ({ period, conditions }))),
        ...ids.filter(id => id !== right.period).map(period => ({ period, conditions: right.conditions }))];
    }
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
