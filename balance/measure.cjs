// 게임에 적힌 수치로 승률판의 기본 기록(base.js)을 새로 만든다: node balance/measure.cjs [바퀴 수]
// 인물·덱·수치를 게임 파일에서 바꿨을 때 돌린다. 한 바퀴는 덱마다 한 판이다.
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const sim = require('./sim.js');
if (!isMainThread) {
  for (const [pool, i] of workerData) parentPort.postMessage([pool, i, sim.play(pool, i)]);
} else {
  const laps = +process.argv[2] || 400, n = laps * sim.LAP, cores = require('node:os').availableParallelism();
  const jobs = Array.from({ length: n }, (_, i) => [['deck', i], ['team', i]]).flat(), out = { deck: [], team: [] };
  let live = cores;
  for (let k = 0; k < cores; k++)
    new Worker(__filename, { workerData: jobs.filter((_, i) => i % cores === k) })
      .on('message', ([pool, i, code]) => { out[pool][i] = code; })
      .on('error', e => { throw e; })
      .on('exit', () => {
        if (--live) return;
        const data = { patch: {}, deck: out.deck.join(''), team: out.team.join('') };
        require('node:fs').writeFileSync(require('node:path').join(__dirname, 'base.js'), `// measure.cjs 가 만든 파일 — 게임에 적힌 수치로 미리 치른 ${2 * n}판\nwindow.LAB_BASE = ${JSON.stringify(data)};\n`);
        console.log('OK', 2 * n, '판');
      });
}
