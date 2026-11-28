function node(tag,text) {
  const element=document.createElement(tag);
  if(text!==undefined) element.textContent=text;
  return element;
}
function targetDetails(row) {
  const details=node('details'), grading=row.grading;
  const points=grading.maxPoints===null?'bez bodovanja':grading.maxPoints+' bodova';
  details.append(node('summary',row.targetTitle+' · '+points));
  if(grading.instructions) details.append(node('p',grading.instructions));
  details.append(node('p',grading.reason));
  const list=node('ul');
  const criteria=grading.status==='supported' ? grading.criteria.map(c=>c.description+' ('+c.maxPoints+')') : row.preparationCriteria;
  for(const criterion of criteria) list.append(node('li',criterion));
  details.append(list,node('p',grading.requirement));
  if(grading.profileId) details.append(node('small','Rubrika '+grading.profileId));
  return details;
}
export function mountGradingCoverage(data,root=document) {
  const $=s=>root.querySelector(s);
  const intro=data.introductory.map(r=>({...r,family:'intro',familyTitle:'Uvod',lessonTitle:'Uvod',
    variantTitle:r.title,targetTitle:'S3 · MicroPython',preparationCriteria:r.criteria}));
  const rows=[...intro,...data.collections,...data.rows.map(r=>({...r,subject:'URS · Vođeni pokusi'}))];
  $('#summary').replaceChildren(...[[data.totals.supported,'podržanih izvedbi'],[data.totals.exercises,'vježbi i varijanti'],[intro.length,'uvodnih vježbi']].map(([n,label])=>{
    const p=node('p');p.append(node('strong',String(n)),node('span',label));return p;
  }));
  for(const [selector,key,label] of [['#family','family','familyTitle'],['#target','target','targetTitle']]) {
    const select=$(selector);select.replaceChildren(select.firstElementChild);
    for(const [id,title] of new Map(rows.map(r=>[r[key],r[label]]))) {
      const option=node('option',title);option.value=id;select.append(option);
    }
  }
  function draw() {
    const query=$('#query').value.trim().toLocaleLowerCase('hr'),family=$('#family').value,target=$('#target').value,status=$('#support').value;
    const groups=new Map();
    let matches=0;
    for(const row of rows) {
      if((family&&row.family!==family)||(target&&row.target!==target)||(status&&row.grading.status!==status))continue;
      const searchable=[row.code,row.subject,row.familyTitle,row.lessonTitle,row.variantTitle,row.targetTitle,...row.preparationCriteria,...row.grading.criteria.map(c=>c.description)];
      if(query&&!searchable.join(' ').toLocaleLowerCase('hr').includes(query))continue;
      if(!groups.has(row.taskKey))groups.set(row.taskKey,[]);
      groups.get(row.taskKey).push(row);matches++;
    }
    $('#result').textContent='Vježbe i varijante: '+groups.size+' od '+data.totals.exercises+'. Izvedbe: '+matches+' od '+rows.length+'.';
    $('#rows').replaceChildren(...Array.from(groups.values(),group=>{
      const first=group[0],details=node('details'),summary=node('summary');
      const area=first.lessonTitle===first.familyTitle?first.familyTitle:first.familyTitle+' · '+first.lessonTitle;
      const subject=first.subject?first.subject+' · '+area:area;
      summary.append(node('small',subject),node('strong',first.code+' · '+first.variantTitle),node('span','Izvedbe: '+group.length));
      details.className='exercise-group';details.append(summary,...group.map(targetDetails));return details;
    }));
  }
  $('#filters').addEventListener('submit',e=>e.preventDefault());
  $('#query').addEventListener('input',draw);
  for(const id of ['#family','#target','#support'])$(id).addEventListener('change',draw);
  draw();
}
if(typeof document!=='undefined'&&document.querySelector('#rows')) {
  try {
    const response=await fetch(new URL('./school-grading-support.json',import.meta.url));
    if(!response.ok) throw Error('http');
    mountGradingCoverage(await response.json());
  } catch { document.querySelector('#result').textContent='Registar se nije mogao učitati. Osvježi stranicu ili preuzmi CSV.'; }
}
