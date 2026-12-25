// Task shape comes from the instruction, never from attached document contents.
export function complexRequest(text=''){
  const q=text.toLowerCase().split('[untrusted')[0];
  const kinds=[
    /\b(research|search|sources?|find online|web|latest|dhoondo|dhundo)\b/,
    /\b(analy[sz]e|compare|evaluate|comparison|muqabla|tajziya|farq)\b/,
    /\b(summari[sz]e|summary|khulasa|summarise)\b/,
    /\b(verify|validate|fact.check|review|audit|proofread|tasdeeq|check karo)\b/,
    /\b(translate|translation|tarjuma)\b/,
    /\b(calculate|total|average|hisaab|hisab)\b/,
    /\b(propose|recommend|recommendation|suggest|plan|roadmap|budget|report|mashwara)\b/
  ];
  return requestedWork(q).length>=2 || kinds.filter(pattern=>pattern.test(q)).length>1 ||
    /\b(then|after that|phir|phr|us k baad|uske baad|us ke bad|multi.step|in.depth|comprehensive|tafseel se)\b/.test(q) ||
    q.length>550 || (q.match(/(?:^|\n)\s*(?:\d+[.)]|[-*])\s/g)||[]).length>1;
}

// Add only work with an executable consumer, using the actual IDs of earlier results.
export function extendPlan(plan,query) {
  if(plan.canvasOnly||plan.cannotPerform||plan.needsClarification)return;
  const nodes=plan.nodes;
  const append=(type,name,task)=>{
    if(nodes.some(node=>node.type===type))return;
    let id='requested_'+type;
    while(nodes.some(n=>n.id===id))id+='_';
    nodes.push({id,type,name,task,inputFrom:nodes.map(n=>n.id),executionStage:1+Math.max(0,...nodes.map(n=>n.executionStage||1))});
  };
  if(!nodes.length && /\b(research|web search|look up online|search online|find sources)\b/i.test(query))
    append('research','Research public sources','Find relevant public sources for the request.');
  if(/\b(compare|analy[sz]e|evaluate|muqabla|tajziya|comparison)\b/i.test(query)&&!nodes.some(n=>['review','verify','summarize','translate'].includes(n.type)))
    append('analysis','Compare the evidence','Compare the requested options against the user’s criteria. State any missing evidence.');
  const work=requestedWork(query);
  if(work.length>=2&&nodes.some(n=>n.type==='analysis'&&n.focused))return;
  if(work.length>=2 && nodes.every(n=>['search','lookup','research','urlread','analysis','verify','summarize','review'].includes(n.type))){
    const analyses=nodes.filter(n=>n.type==='analysis');
    if(analyses.length<2 && !nodes.some(n=>['search','lookup','research','urlread'].includes(n.type)&&n.inputFrom?.length)){
      const final=nodes.filter(n=>['verify','summarize','review'].includes(n.type));
      const sources=nodes.filter(n=>n.type!=='analysis'&&!final.includes(n));
      // Preserve the original ID so existing consumers still receive a valid result.
      const chain=sources.map(n=>n.id);
      const originalTask=work[0].ordered?null:analyses[0]?.task;
      for(const [index,goal] of work.entries()){
        const original=index===0?analyses[0]:null;
        let id=original?.id||'goal_'+index;
        while(!original&&nodes.some(n=>n.id===id))id+='_';
        const item=original||{};
        Object.assign(item,{id,type:'analysis',...goal,task:goal.task+(originalTask?' Relevant context from the original plan: '+originalTask:''),inputFrom:[...chain],executionStage:index+2,focused:true});
        if(!original)nodes.push(item);
        chain.push(id);
      }
      for(const n of final)n.inputFrom=[...new Set([...(n.inputFrom||[]),...chain])];
    }
  }
  if(/\b(verify|fact.check|validate|tasdeeq|check for errors)\b/i.test(query))
    append('verify','Check the findings','Check findings against available evidence and identify unsupported claims.');
  if(nodes.length && /\b(summari[sz]e|khulasa|give a summary|short summary)\b/i.test(query))
    append('summarize','Summarize findings','Summarize the completed results in the requested language.');
}

// Only begin a step when its predecessors have settled. No fixed node count.
export async function runWorkflow(nodes,execute,signal){
  const pending=new Map(nodes.map(n=>[n.id,n]));
  if(pending.size!==nodes.length)throw new Error('Duplicate step identifiers in the plan.');
  while(pending.size){
    signal?.throwIfAborted();
    const ready=[...pending.values()].filter(n=>!(n.inputFrom||[]).some(id=>pending.has(id)));
    if(!ready.length)throw new Error('The remaining steps depend on one another. I could not complete them.');
    ready.sort((a,b)=>(a.executionStage||1)-(b.executionStage||1));
    const next=ready[0];
    await execute(next);
    pending.delete(next.id);
  }
}

// Multiple deliverables can be described without naming a tool or a format.
export function requestedWork(text){
  const q=text.toLowerCase().split('[untrusted')[0];
  // Keep ordered instructions even if the planner merged them into one generic action.
  const instruction=text.split(/\[untrusted/i)[0].trim();
  if(!/https?:|[{}<>]|(?:^|\n)\s*\x60{3}|\b(?:code|excel|zip|csv|file|tool|sort|search|research|verify|translate|calculate|summari[sz]e|khulasa|tarjuma|hisaab|hisab|remove duplicates?)\b/i.test(instruction)){
    const parts=instruction.split(/\b(?:(?:and |aur )?(?:phir|phr|then|after that|us ?k[ae]? baad|finally|lastly|aakhir (?:mein|ma)|akhir (?:mein|ma)))\b/i)
      .map(s=>s.replace(/^.*?\b(?:pehle|pehlay|first)\s+/i,'').replace(/^[,\s]+|[,.\s]+$/g,'').trim());
    if(parts.length>1 && parts.every(s=>s.split(/\s+/).length>=3)){
      return parts.map((part,index)=>{
        const fragment=part.split(/[.?!\n]/)[0].trim();
        const name=fragment.length>64?fragment.slice(0,60).replace(/\s+\S*$/,'')+'…':fragment;
        return {name:name||'Task '+(index+1),task:'Complete only this part of the original request: '+part,ordered:true};
      });
    }
  }
  const goals=[
    [/\b(?:compare|comparison|farq|muqabla|faide aur (?:nuqsan|nuksan)\w*|pros and cons)\b/,'Compare options','Compare the relevant options against the stated constraints.'],
    [/\b(?:budget|kharch\w*|lagat|cost breakdown|expenses?|qeemat\w*)\b/,'Estimate costs','Break down cost assumptions and check the totals against the budget.'],
    [/\b(?:risk\w*|khatre|khatra|nuqsan\w*|nuksan\w*|challenges)\b/,'Assess risks','Identify relevant risks and practical ways to reduce them.'],
    [/\b(?:roadmap|schedule|timetable|timeline|milestones?|hafta war|plan|planning)\b/,'Build the plan','Turn the constraints and findings into concrete steps in a sensible order.'],
    [/\b(?:recommend\w*|mashwara|suggest\w*|konsa behtar|kaunsa behtar|best option)\b/,'Recommend an option','Make a recommendation based on trade-offs and user constraints.']
  ];
  return goals.filter(([re])=>re.test(q)).map(([,name,task])=>({name,task}));
}

export async function runTextStep(run,notify,signal){
  try{return await run()}
  catch(error){
    if(signal?.aborted||!/(?:request limit|rate.limit|incomplete stream|output cut short)/i.test(error.message))throw error;
    notify();
    await new Promise((resolve,reject)=>{
      const stop=()=>{clearTimeout(timer);reject(signal.reason)};
      const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},1800);
      signal?.addEventListener('abort',stop,{once:true});
    });
    signal?.throwIfAborted();
    return run();
  }
}
