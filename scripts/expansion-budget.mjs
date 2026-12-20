// Planning only. This module has no service clients, shell commands or network calls.
export const prices={cpu:0.0504,ram:0.0162,disk:0.000108,freeDisk:5,hours:730,starter:7,bandwidth:0.15}
export const defaults={sessions:1000,minutes:15,stored:2,launcher:0,overage:0,setup:30}

export function estimate(apps,values={},rates=prices){
  const input={...defaults,...values}
  if(Object.values(input).some(v=>!Number.isFinite(v)||v<0))throw Error("Use nonnegative numbers")
  const n=apps.length
  const totalHourly=apps.reduce((total,{resources:r})=>
    total+r.cpu*rates.cpu+r.memory*rates.ram+Math.max(0,r.disk-rates.freeDisk)*rates.disk,0)
  const perSession=n?totalHourly/n*input.minutes/60:0
  const usage=perSession*input.sessions
  const storage=n*input.stored*rates.disk*rates.hours
  const render=n?input.launcher+input.overage*rates.bandwidth:0
  const monthly=usage+storage+render
  const setup=totalHourly*input.setup/60
  const requiredHours=n?input.minutes*input.sessions/60:0
  return {n,perSession,usage,storage,render,monthly,setup,first:monthly+setup,
    requiredHours,averageSimultaneous:requiredHours/rates.hours,
    slots:Math.ceil(requiredHours/rates.hours),
    imageGiB:apps.reduce((sum,p)=>sum+(p.imageBytes||0),0)/2**30}
}
