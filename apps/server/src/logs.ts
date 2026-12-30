/** pnpm logs [YYYY-MM-DD]   how a day of playing went: ping and frames of each player, problems, the server itself. */
import { digest } from './systems/digest.ts';

const d = await digest(process.argv[2]);
if (!d) console.log('No log' + (process.argv[2] ? ' for that day.' : ' yet.'));
else {
  const n = (k: string) => d.counts[k] ?? 0;
  console.log(`${d.day}: ${n('join')} joined, ${n('drop')} connections cut, ${n('back')} came back, ${n('out')} knocked out, ${n('up')} revived, ${n('error')} server errors, ${n('problem')} problems on phones, ${n('slow')} slow steps`);
  if (d.players.length) console.table(d.players); else console.log('Nobody played for a whole minute.');
  if (d.server) console.log(`Server: at most ${d.server.most} players, step usually ${d.server.step} ms, slowest ${d.server.stepMax} ms of 50, memory ${d.server.memory} MB`);
  for (const p of d.problems) console.log(`\n${p.times}x ${p.message}\n   last ${p.last}, version ${p.build}, on ${p.devices.join(' / ')}\n   ${p.stack.replace(/\n/g, '\n   ')}`);
}
