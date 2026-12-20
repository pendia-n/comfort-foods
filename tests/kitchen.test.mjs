import test from 'node:test'
import assert from 'node:assert/strict'
import { createRun, current, scoreRun, readTool, scrambleDoneness, startAction, moveTool, commitAction } from '../src/game/cooking/kitchen-rules.ts'

for (const dish of ['coffee','fruit','toast','cezve','steak']) {
  test(dish + ' can earn above 90 with measured actions', () => {
    let now = 5000
    const run = createRun('test', dish, now, 0)
    while (current(run)) {
      const step = current(run)
      if (step.action === 'prompt') assert.equal(commitAction(run, now), true)
      else if (step.action === 'choice') assert.equal(commitAction(run, now, {choice:'sand-like'}), true)
      else if (step.action === 'heat') assert.equal(commitAction(run, now, {choice:'low'}), true)
      else {
        assert.equal(startAction(run, now), true)
        if(step.action==='foam'){
          for(let i=0;i<31;i++)moveTool(run,now+=200,{flow:1});
          moveTool(run,now,{flow:0});for(let i=0;i<10;i++)moveTool(run,now+=200,{flow:0});
        }else if(step.action==='pour'){
          moveTool(run,now,{flow:1});
          assert.equal(commitAction(run,now+160),false);
          for(let i=0;i<14;i++)moveTool(run,now+=200,{flow:1});
          moveTool(run,now+=200,{flow:0});
          now+=1000;
        }else if(step.action==='hold'||step.action==='grind'){
          const input=i=>step.action==='hold'?{flow:1}:{point:[i%2?.72:.28,.54]};
          moveTool(run,now,input(0));
          assert.equal(commitAction(run,now+160),false);
          for(let i=1;i<=Math.ceil((step.target+1)/.2);i++){
            moveTool(run,now+=200,input(i));
            if(step.action==='grind'&&i===74){
              assert.equal(step.target,15)
              assert.equal(commitAction(run,now),false)
            }
          }
          if(step.action==='hold')moveTool(run,now,{flow:0});
        } else if (step.action === 'timer' || step.action === 'stir') {
          if (step.id === 'bloom-wait') assert.equal(commitAction(run, now + 29999), false)
          if (step.action === 'stir') {
            for(let i=0;i<=Math.ceil(step.target/.2);i++) moveTool(run,now+=200,{point:[i%2?.72:.28,.54]})
          } else now += 1000 * step.target
        } else if (step.action === 'aim' || step.action === 'amount') {
          let best=1e9, elapsed=160
          for(let t=160;t<=3600;t+=1){
            const error=Math.abs(readTool(run,now+t)-step.target)
            if(error<best){best=error;elapsed=t}
          }
          now+=elapsed
        } else if (step.action === 'arrange') {
          for(const point of [[.32,.34],[.67,.34],[.5,.74]]) moveTool(run, now+=160, {point})
        } else if (step.action === 'brew') {
          for(let i=0;i<74;i++){
            const a=i*2*Math.PI/8
            moveTool(run,now+=250,{flow:.5,point:[.5+Math.cos(a)*.20,.5+Math.sin(a)*.20]})
          }
        } else if (step.action === 'spread') {
          for(const point of [[.15,.36],[.85,.36],[.2,.59]]) moveTool(run,now+=160,{point})
        }
        assert.equal(commitAction(run,now),true,step.id)
      }
      now += 400
    }
    const score=scoreRun(run)
    assert.ok(score.total>90,JSON.stringify(score))
  })
}

test('a delayed kitchen commit keeps the visible knife stopping point', () => {
  const run = createRun('tap-test', 'toast', 1000, 4)
  assert.equal(startAction(run, 1000), true)
  const observedAt = 1300
  const expected = .035 + readTool(run, observedAt) * .825
  assert.equal(commitAction(run, 4300, { observedAt }), false)
  assert.equal(commitAction(run, 1580, { observedAt }), true)
  assert.equal(run.measures[0].amount, expected)
})


test('eggs stop progressing while the utensil is idle',()=>{
 const run=createRun('active-eggs','toast',1000,0);run.index=0;
 while(current(run)&&current(run).id!=='heat-phase')run.index++;
 assert.equal(current(run)?.id,'heat-phase');startAction(run,1000);
 const before=scrambleDoneness(run,1000);
 assert.equal(scrambleDoneness(run,31000),before);
 for(let i=0;i<12;i++)moveTool(run,32000+i*200,{point:[i%2?.7:.3,.5]});
 const after=scrambleDoneness(run,34400);assert.ok(after>before);
 assert.equal(scrambleDoneness(run,60000),after);
});
test('a ten millilitre brew cannot become a full coffee cup',()=>{
 const run=createRun('short-brew','coffee',1000,0);
 run.index=0;while(current(run)&&current(run).id!=='brew')run.index++;
 startAction(run,1000);run.volume=10;assert.equal(commitAction(run,2000),true);assert.match(run.failed,/Too little coffee/);
});
