// Display only. The server calculates the balance and applies the discount.
export function progress(card){
 const {points,silver,gold}=card
 const level=points>=gold?'gold':points>=silver?'silver':'start'
 const next=level==='gold'?null:level==='silver'?'gold':'silver'
 const goal=next?card[next]:gold
 return {level,next,goal,missing:Math.max(0,goal-points),percent:Math.min(100,Math.floor(points*100/goal))}
}
export function preview(rules,total){
 const {silver,gold,silver_pct,gold_pct}=rules
 if(![silver,gold,silver_pct,gold_pct,total].every(n=>Number.isSafeInteger(n)&&n>0)||
    silver>=gold||gold>100000||silver_pct>=gold_pct||gold_pct>50||total>1000000)return null
 return [silver_pct,gold_pct].map(rate=>Math.floor(total*rate/100))
}
