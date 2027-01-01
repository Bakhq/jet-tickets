// Gross is in rubles, commission and result in kopecks.
export function budget(rows,costs,percent){
 const seats=rows.reduce((n,r)=>n+Number(r.qty),0)
 const net=rows.reduce((n,r)=>n+r.price*r.qty*(100-percent),0)
 const expenses=costs.reduce((n,c)=>n+Number(c)*100,0)
 return {balance:net-expenses,needed:!expenses?0:net<expenses?null:Math.ceil(expenses/(net/seats)-1e-10)}
}
