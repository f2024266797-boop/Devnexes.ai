// A format defines the data contract. Only user input and model/tool results supply the rows.
const groups = {
  Report: [
    'Research report|Section|Finding|Supporting detail|Limitations',
    'Market report|Segment|Observation|Evidence|Implication',
    'Project status report|Workstream|Status|Blocker|Next action',
    'Field report|Area|Observation|Context|Follow up',
    'Evaluation report|Criterion|Assessment|Evidence|Recommendation',
    'Impact report|Outcome|Observed change|Evidence|Caveat',
    'Technical report|Section|Finding|Explanation|Implication',
    'Experiment report|Stage|Result|Method|Uncertainty',
    'Audit report|Check|Finding|Evidence|Correction',
    'Monthly report|Focus|Result|Context|Next action'
  ],
  Timeline: [
    'Historical timeline|Date or era|Event|Significance',
    'Product history|Release|Change|Impact',
    'Delivery milestones|When|Milestone|Completion criteria',
    'Incident timeline|Time|Event|Response',
    'Career timeline|Period|Role|Contribution'
  ],
  Picks: [
    'Product shortlist|Product|Best use|Why it fits|Trade off',
    'Book recommendations|Book|Author|Why read it|Audience',
    'Destination guide|Place|Highlight|Best time|Practical tip',
    'Tool recommendations|Tool|Best for|Key feature|Limitation',
    'Design references|Example|Pattern|Why it works|How to adapt'
  ],
  Schedule: [
    'Study plan|Day|Topic|Practice|Time',
    'Meal plan|Day|Breakfast|Lunch|Dinner',
    'Workout plan|Day|Exercise|Sets or duration|Recovery',
    'Travel itinerary|Time|Place|Activity|Travel notes',
    'Revision timetable|Time slot|Subject|Revision task|Self-test',
    'Content calendar|Date|Channel|Topic|Call to action',
    'Meeting agenda|Minutes|Topic|Lead|Desired outcome',
    'Daily routine|Time|Activity|Duration|Purpose',
    'Lesson plan|Stage|Learning goal|Activity|Minutes',
    'Event schedule|Time|Session|Location|Host'
  ],
  Checklist: [
    'Packing list|Item|Quantity|Bag',
    'Shopping list|Product|Amount|Section',
    'Launch checklist|Action|Owner|Pass condition',
    'Onboarding checklist|Task|When|Contact',
    'QA checklist|Check|Expected result|Priority',
    'Moving checklist|Task|Deadline|Supplies',
    'Exam checklist|Preparation|Reason|When',
    'Travel checklist|Requirement|Where to get it|Timing',
    'Maintenance checklist|Inspection|Frequency|Action',
    'Habit tracker|Habit|Trigger|Target'
  ],
  Guide: [
    'Recipe|Step|Instructions|Ingredients and quantities|Time',
    'Learning roadmap|Milestone|Skills|Practice project|Exit criteria',
    'Project plan|Phase|Work|Deliverable|Dependency',
    'Troubleshooting guide|Symptom|Test|Next action',
    'Installation guide|Stage|Action|Verification',
    'Migration plan|Stage|Action|Rollback|Check',
    'Training program|Module|Demonstration|Exercise',
    'Experiment plan|Stage|Method|Observation|Control',
    'Decision tree|Question|If yes|If no',
    'Customer journey|Stage|User action|Friction|Improvement'
  ],
  Compare: [
    'Product comparison|Product|Strength|Limitation|Best for',
    'Feature matrix|Feature|First option|Second option|Difference',
    'Decision matrix|Option|Criteria|Trade-off|Verdict',
    'Vendor comparison|Vendor|Offering|Support|Constraints',
    'Pricing comparison|Plan|Price|Includes|Limits',
    'Before and after|Aspect|Before|After|Reason',
    'Cost benefit analysis|Option|Cost|Benefit|Uncertainty',
    'Alternative solutions|Approach|Effort|Advantage|Caveat',
    'Course comparison|Course|Prerequisites|Topics|Outcome',
    'Pros and cons|Choice|Pros|Cons|Suitable when'
  ],
  Learn: [
    'Glossary|Term|Definition|Example',
    'Interview questions|Question|Suggested answer|What it checks',
    'Practice test|Problem|Solution|Reasoning',
    'Vocabulary list|Word|Meaning|Sentence',
    'Frequently asked questions|Question|Answer|Next step',
    'Myth vs fact|Myth|Fact|Explanation',
    'Formula sheet|Formula|Meaning|Worked example',
    'Grammar exercises|Prompt|Correction|Rule',
    'Study notes|Concept|Explanation|Memory aid',
    'Reading guide|Question|Interpretation|Evidence'
  ],
  Brief: [
    'Executive summary|Finding|Impact|Recommendation',
    'Project brief|Requirement|Details|Acceptance criteria',
    'Creative brief|Element|Direction|Constraint',
    'Research brief|Question|Finding|Evidence|Uncertainty',
    'Meeting minutes|Topic|Decision|Follow-up|Owner',
    'Case study|Section|Observation|Lesson',
    'Business plan|Area|Strategy|Assumption',
    'Product requirements|Feature|User need|Success measure',
    'Incident report|Event|Evidence|Impact|Response',
    'Weekly report|Workstream|Progress|Blocker|Next step'
  ],
  Register: [
    'Risk register|Risk|Impact|Mitigation|Owner',
    'Bug report|Issue|Reproduction|Expected|Actual',
    'Test cases|Scenario|Input|Steps|Expected result',
    'Action items|Action|Owner|Due|Status',
    'Decision log|Decision|Reason|Date|Owner',
    'Issue tracker|Issue|Priority|Assignee|Resolution',
    'Inventory list|Item|Stock|Unit|Location',
    'Contact list|Name|Role|Contact|Organization',
    'Requirements matrix|Requirement|Source|Test|Status',
    'Reading list|Title|Author|Why read it|Level'
  ],
  Budget: [
    'Monthly budget|Category|Amount|Notes',
    'Travel budget|Expense|Amount|Assumption',
    'Expense report|Expense|Amount|Date|Purpose',
    'Project estimate|Work package|Amount|Scope',
    'Shopping budget|Item|Amount|Quantity',
    'Invoice breakdown|Line item|Amount|Description',
    'Event budget|Service|Amount|Supplier',
    'Savings plan|Period|Amount|Milestone',
    'Cost breakdown|Component|Amount|Basis',
    'Time budget|Activity|Hours|Goal'
  ],
  Strategy: [
    'SWOT analysis|Quadrant|Observation|Action',
    'PESTLE analysis|Factor|Trend|Implication',
    'Marketing plan|Channel|Audience|Message|Measure',
    'Competitor analysis|Competitor|Position|Gap|Opportunity',
    'User persona|Attribute|Detail|Design implication',
    'Business model canvas|Block|Description|Dependency',
    'Value proposition|Customer need|Benefit|Proof',
    'Content strategy|Pillar|Audience need|Format|Goal',
    'Stakeholder map|Stakeholder|Interest|Influence|Engagement',
    'Root cause analysis|Cause|Evidence|Corrective action'
  ],
  Writing: [
    'Email draft|Section|Text',
    'Cover letter|Paragraph|Draft',
    'Presentation outline|Slide|Headline|Key points|Visual',
    'Essay outline|Section|Argument|Support',
    'Story outline|Scene|Conflict|Resolution',
    'Storyboard|Shot|Visual|Dialogue|Duration',
    'Social captions|Platform|Caption|Tags',
    'Ad copy|Audience|Headline|Body|Call to action',
    'Newsletter|Section|Copy|Link text',
    'Resume bullets|Skill|Achievement|Evidence'
  ],
  Metrics: [
    'KPI dashboard|Metric|Value|Target|Period',
    'Progress report|Milestone|Completed|Total|Status',
    'Sales report|Product|Sales|Goal|Region',
    'Performance scorecard|Criterion|Score|Maximum|Evidence',
    'Resource allocation|Resource|Assigned|Capacity|Team',
    'Goal tracker|Goal|Current|Target|Deadline',
    'Attendance report|Group|Present|Enrolled|Period',
    'Survey results|Response|Votes|Total votes|Question',
    'Sprint report|Workstream|Done|Planned|Blocker',
    'Learning progress|Subject|Achieved|Possible|Next focus'
  ],
  Reference: [
    'Cheat sheet|Topic|Key rule|Example',
    'Data dictionary|Field|Type|Meaning|Constraint',
    'API reference|Endpoint|Purpose|Input|Result',
    'Release notes|Change|Impact|Migration note',
    'Accessibility audit|Barrier|Effect|Recommendation',
    'Design system|Element|Purpose|Usage|State',
    'Color palette|Color|Hex|Use|Pairing',
    'Style guide|Principle|Do|Avoid',
    'Translation table|Original|Translation|Context',
    'Unit conversions|Quantity|Equivalent|Conversion rule'
  ]
};

export const formats = Object.entries(groups).flatMap(([family,items])=>items.map(item=>{
  const [name,...fields]=item.split('|');
  return {id:name.toLowerCase().replaceAll(' ','-'),name,family,fields};
}));
export const byId = new Map(formats.map(f=>[f.id,f]));
const aliases = [
  [/\b(?:bag|suitcase|safar|trip|backpack)\b.*\b(?:kya.{0,18}(?:rakh\w*|le jau\w*|le ja\w*)|pack kar\w*|samaan)\b/,'packing-list'],
  [/\b(?:ghoom\w*|ghum\w*|dekhn\w*)\b.*\b(?:jagah\w*|jaga\w*|maqamat|spots)\b/,'destination-guide'],
  [/\b(?:kitab\w*|kitaab\w*|books)\b.*\b(?:batao|btao|batayen|btaen|mashwara)\b/,'book-recommendations'],
  [/\b(?:nasht\w*|khana|lunch|dinner|pakau\w*|chai|biryani|roti)\b.*\b(?:kaise ban\w*|kaisy ban\w*|kya bana\w*|kya paka\w*|banane ka tareeqa)\b/,'recipe'],

  [/\b(?:market|industry|bazaar)\b.*\breport\b/,'market-report'],
  [/\b(?:report|tafseeli jaiza)\b.*\b(?:banao|bana|bnao|tayyar|likho|on|about|prepare|chahiye|chahye|do)\b|\b(?:write|make|prepare|create|detailed|comprehensive|draft|give|ki|ka|par|pe)\b.*\breport\b/,'research-report'],
  [/\b(?:milestones|milestone plan)\b/,'delivery-milestones'],
  [/\b(?:chronology|chronological order|timeline|waqt ke sath)\b/,'historical-timeline'],
  [/\b(?:suggest|recommend|best|achi|achhi|behtareen)\b.*\b(?:books|novels|kitabein|kitaben)\b|\b(?:books|kitabein)\b.*\b(?:recommend|suggest)\b/,'book-recommendations'],
  [/\b(?:best|recommend|suggest|behtareen|ache|achay)\b.*\b(?:tools|apps|softwares|plugins)\b|\b(?:apps|tools)\b.*\b(?:recommend|suggest)\b/,'tool-recommendations'],
  [/\b(?:places to visit|ghoomne ki jagah|tourist spots)\b/,'destination-guide'],
  [/\b(?:best|recommend|suggest|shortlist)\b.*\b(?:phones|laptops|headphones|cameras|tablets)\b/,'product-shortlist'],

  [/\b(?:expenses|kharch(?:a|ay|e|on)?|budget|income|salary|tankhwa)\b.*\b(?:rent|food|groceries|savings|bijli|khana|kiraya|monthly|mahine|mahana|allocate|divide)\b|\b(?:monthly|mahine|mahana)\b.*\b(?:salary|kharch\w*|income)\b/,'monthly-budget'],
  [/\b(?:study|learn|seekh\w*|sikh\w*|parhai|padhai|parhna|parhne)\b.*\b(?:days?|weeks?|months?|din|haft\w*|hours?|schedule|daily|roz|mahine)\b|\b(?:din|days?|weeks?|roz|mahine)\b.*\b(?:study|learn|seekh\w*|sikh\w*|padhai|parhai|parhna)\b/,'study-plan'],
  [/\b(?:pack for|what (?:to|should i) pack|saman.*(?:safar|trip)|trip.*(?:le jana|packing|saman))\b/,'packing-list'],
  [/\b(?:meals?|nashta|lunch|dinner|khana)\b.*\b(?:week|days?|din|roz|hafte|schedule)\b|\b(?:haft\w*|days?|din|week)\b.*\b(?:meals?|nashta|lunch|dinner|diet)\b/,'meal-plan'],
  [/\b(?:interview prep|interview ke sawal|interview questions?|mock interview)\b/,'interview-questions'],
  [/\b(?:presentation|slides?|slide deck)\b.*\b(?:outline|bana\w*|plan|prepare|points|structure)\b|\b(?:prepare|plan|make|write|draft)\b.*\b(?:slides?|presentation)\b/,'presentation-outline'],
  [/\b(?:todo list|to do list|kaam ki list|action list|tasks? with deadlines?)\b/,'action-items'],
  [/\b(?:trip|visit|tour|safar|travel)\b.*\b(?:days?|din|itinerary|schedule|plan)\b|\b(?:days?|din)\b.*\b(?:trip|visit|tour|travel|safar)\b/,'travel-itinerary'],
  [/\b(?:steps to fix|troubleshoot|diagnostic steps)\b/,'troubleshooting-guide'],
  [/\b(?:advantages and disadvantages|faide aur nuqsan|fayde aur nuksan)\b/,'pros-and-cons'],
  [/\b(?:business strategy|startup plan|karobar ka plan)\b/,'business-plan'],
  [/\b(?:checklist for launch|release checklist|go live checklist)\b/,'launch-checklist'],
  [/\b(?:compare|vs|versus|farq|difference between)\b.*\b(?:price|pricing|subscription|plans)\b/,'pricing-comparison'],
  [/\b(?:study schedule|study timetable|parhai ka (?:plan|schedule)|padhai ka plan|study routine)\b/,'study-plan'],
  [/\b(?:diet plan|meal prep|khane ka plan)\b/,'meal-plan'],
  [/\b(?:gym plan|workout routine)\b/,'workout-plan'],
  [/\b(?:itinerary|trip plan|travel plan|safar ka plan)\b/,'travel-itinerary'],
  [/\b(?:faq|faqs)\b/,'frequently-asked-questions'],
  [/\b(?:grocery list|groceries)\b/,'shopping-list'],
  [/\b(?:roadmap|learning path|seekhne ka plan)\b/,'learning-roadmap'],
  [/\b(?:monthly expenses|mahine ka budget|mahana budget)\b/,'monthly-budget'],
  [/\b(?:swot)\b/,'swot-analysis'],
  [/\b(?:compare|comparison|vs|versus|farq|muqabla)\b/,'feature-matrix'],
  [/\b(?:tareeqa|tarika)\b.*\b(?:pakane|banane)\b/,'recipe']
];
export function plainRequested(q) {
  if(/\b(?:bas|sirf)\b.*\bnaam\b/i.test(q))return true;
  if(/^(?:what (?:is|are|does)|define|meaning of|why)\b|\b(?:kya hai|kya hota hai)\??$/i.test(q.trim())&&!/\b(?:compare|difference between|vs|farq|muqabla|pack|table|chart|diagram|timeline|with examples|detailed|in detail)\b/i.test(q))return true;
  return /\b(?:plain text|simple words|seedha jawab|sirf naam|sirf text|cards? (?:mat|nahi)|table (?:mat|nahi)|one liner|keep it short|briefly|in short|mukhtasar|short mein|short ma|bas naam|in a paragraph|just tell me|no table|no cards|one sentence|one word|sirf ek (?:jumla|line)|no formatting|without formatting|just the answer|short answer|sirf jawab|simple text|no chart|no lists?|just text|one line|no format|in a sentence|in \d+ (?:words?|lines?))\b/i.test(q);
}
export function chooseFormat(input) {
  const q=input.toLowerCase().split('[untrusted')[0].replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim();
  if (plainRequested(q) || /\b(?:quiz|flashcards?|mind map|kanban|poll|flowchart|bar chart|pie chart)\b/.test(q)) return null;
  if (/^(what (is|are|does)|define|meaning of|how (do|can) i|why)\b/.test(q)&&!/\b(?:compare|vs|farq|muqabla|difference between|what (?:to|should i) pack)\b/.test(q)||/\b(?:kya hota|kya hai|meaning of)\b/.test(q)&&!/\b(?:farq|compare|muqabla)\b/.test(q)) return null;
  if (/\b(?:build|make|create|develop|write|banao|bnao|likho)\b/i.test(q)&&/\b(?:code|app|website|webpage|function|component|script|html|program|software)\b/i.test(q.replace(/training program/g,''))) return null;
  const words=' '+q.replace(/[^a-z0-9 ]/g,' ')+' ';
  const exact=formats.find(f=>words.includes(' '+f.name.toLowerCase()+' '));
  if(!exact&&/\b(?:compare|vs|versus|farq|muqabla|difference between)\b/.test(q)){
    if((q.match(/\b(?:vs|versus)\b/g)||[]).length>1||(!/\b(?:vs|versus)\b/.test(q)&&/\b(?:compare|comparison)\b[^.?!]*,.+\band\b/.test(q)))return byId.get('product-comparison');
    if(!/\b(?:pricing|price|subscription)\b/.test(q)||/\b(?:price|pricing)\s*(?:,|and |aur )/.test(q))return byId.get('feature-matrix');
  }
  return exact || byId.get(aliases.find(([pattern])=>pattern.test(q))?.[1]) || null;
}
export function normalizeSheet(input) {
  const format=byId.get(input?.format);
  if (!format || !Array.isArray(input.rows)) return null;
  const clean=value=>['number','string','boolean'].includes(typeof value) ? String(value).replace(/\s+/g,' ').trim() : '';
  const rows=input.rows.slice(0,60).map(row=>format.fields.map((field,i)=>clean(Array.isArray(row)?row[i]:row?.[field]??row?.[field.toLowerCase()])))
    .filter(row=>row[0] && row.slice(1).some(v=>v && v!=='—'));
  const seen=new Set();
  const distinct=!['Compare','Checklist','Picks'].includes(format.family)?rows:rows.filter(row=>{
    const key=JSON.stringify(row);
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  if(!distinct.length)return null;
  const summary=clean(input.summary).slice(0,350);
  return {type:'sheet',...(summary&&summary!==clean(input.title)?{summary}:{}),format:format.id,title:clean(input.title).slice(0,112)||format.name,unit:clean(input.unit).slice(0,15),rows:distinct};
}
export function sheetText(block) {
  const spec=byId.get(block.format);
  const pair=block.format==='feature-matrix'&&block.title.split(/\s+(?:vs\.?|versus)\s+/i);
  const fields=pair?.length===2?[spec.fields[0],...pair,spec.fields[3]]:spec.fields;
  return [block.title, ...(block.summary?[block.summary]:[]), ...block.rows.map(row=>row.map((cell,i)=>cell ? fields[i]+' — '+cell : '').filter(Boolean).join(' · '))].join('\n');
}
