const send = result=>parent.postMessage({kind:'lab-run', ...result},'*')
try{
 let s=Game.newGame('QA')
 s.credits=5000;s.fleet.drones=2
 if(!Game.buyDrone(s))throw Error()
 let before=s.credits
 Game.tick(s,1)
 let delta=s.credits-before
 Game.tick(s,1)
 let reward=!!s.achieved.dronefl
 document.querySelector('#btn-new-game').click()
 document.querySelector('[data-tab=science]').click()
 send({reward,delta,next:s.credits-before,count:document.querySelectorAll('#tabs .tab').length,active:document.querySelectorAll('#tabs .active[data-tab=science]').length})
}catch(e){send({err:true})}
