// Made by tools/build_practice.py from reference/ and practice/: do not edit.
// The right output for control-logs.jsonl. The names are spelled as in the output of the script.
(function (Course) {
  'use strict';

  Course.controlAnswer = {
    "report": [
      "ADM-011",
      "ADM-021",
      "ADM-030",
      "PC-101",
      "PC-104",
      "PC-107",
      "PC-113",
      "PC-118",
      "PC-121",
      "PC-124"
    ],
    "manual": [
      "ADM-012",
      "PC-110",
      "PC-116"
    ]
  };

  // What the script prints when the list is not used: the reader forgot --allowed, or it does not work.
  Course.controlWithoutList = {
    "report": [
      "ADM-01",
      "ADM-01.runo.example",
      "ADM-011",
      "ADM-02",
      "ADM-021",
      "ADM-030",
      "PC-101",
      "PC-104",
      "PC-107",
      "PC-113",
      "PC-118",
      "PC-121",
      "PC-124",
      "adm-01",
      "adm-03.runo.example"
    ],
    "manual": [
      "ADM-012",
      "ADM-02.runo.example",
      "ADM-03",
      "PC-110",
      "PC-116"
    ]
  };
})(globalThis.Course = globalThis.Course || {});
