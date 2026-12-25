const groups = {
  good: /^(?:pros?|advantages?|benefits?|strengths?|positive (?:points?|aspects?)|positives?|what works|wins?|success(?:es)?|faide|faida|fayde|fayda|fawaid|khoobiyan|ach[aiy]+ (?:baat(?:ein)?|points?)|فوائد|فائدے|خوبیاں)$/,
  bad: /^(?:cons?|disadvantages?|drawbacks?|downsides?|weakness(?:es)?|limitations?|negative (?:points?|aspects?)|negatives?|errors?|failures?|problems?|issues?|blockers?|nu[kq]sa+n(?:at)?|kamzoriyan|khamiyan|nuksanat|نقصانات|خامیاں)$/,
  caution: /^(?:risks?|warnings?|cautions?|caveats?|things to watch|important|trade[- ]?offs?|ehtiyat|khatra|khatre|احتیاط|خطرات)$/,
  info: /^(?:tips?|notes?|recommendations?|next steps?|suggestions?|solutions?|mashwara|mashware|hal|agla qadam|مشورہ|نوٹ)$/
};
export function labelTone(value=''){
  const label=String(value).trim().toLowerCase().replace(/[:：۔.!]\s*$/,'').trim();
  return Object.keys(groups).find(key=>groups[key].test(label));
}
export function valueTone(value='',field=''){
  const s=String(value).trim().toLowerCase();
  if(/^(?:completed|passed|success(?:ful)?|resolved|approved|working|kamyaab|mukammal|مکمل)$/.test(s))return 'good';
  if(/^(?:failed|blocked|rejected|not working|error|nakam|nakaam|ناکام)$/.test(s))return 'bad';
  if(/^(?:in progress|waiting|pending|at risk|needs review|incomplete)$/.test(s))return 'caution';
  return labelTone(field);
}
