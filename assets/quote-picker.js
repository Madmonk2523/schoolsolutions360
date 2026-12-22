(() => {
  const catalog = window.SS360_CATALOG;
  const items = document.querySelector('#catalogItems');
  if (!items || !Array.isArray(catalog)) return;
  const make = (tag, text) => { const e = document.createElement(tag); if(text != null) e.textContent = text; return e; };
  const label = (title, input) => {const e=make('label',title);e.append(input);return e;};
  const number = () => {const x=make('input');x.type='number';x.min='0';x.max='1000000';x.step='1';x.inputMode='numeric';return x;};
  const choice = (a) => {const e=make('select');a.forEach(s=>{const o=make('option',s);o.value=s;e.append(o);});return e;};
  const cleanQty = x => Number.isSafeInteger(x.valueAsNumber) && x.valueAsNumber > 0 && x.valueAsNumber <= 1000000 ? x.valueAsNumber : 0;
  const kitOnly = row => /^Kit items\b/i.test(row.group || '') || /build your own student supply kit/i.test(row.name);
  const backpacks = catalog.filter(row => /^Backpacks$/i.test(row.group || ''));
  const ordered = []; const formReset=[];
  const bulkHair=document.querySelector('#bulkHair');
  ordered.push(()=>bulkHair?.checked?['Hair add-ons or bulk hair products (list items in Notes)']:[]);
  const cards = [];
  const sections = new Map();
  function detailsFor(row) {
    const d=make('details');d.className='item-detail';const s=make('summary',row.name);d.append(s);
    if (row.description) d.append(make('p',row.description));
    const notes=[row.unit,row.pack,row.minimum && 'Minimum: '+row.minimum,row.custom].filter(Boolean);
    if(notes.length){const p=make('p',notes.join(' · '));p.className='fine';d.append(p);}
    return d;
  }
  function appendLine(list,row,area) {
    const variant=make('div');variant.className='variant';
    const color=row.colors.length?choice(row.colors):null;
    if(color) variant.append(label('Color',color));
    const sizes=row.sizes.length?row.sizes:[row.unit||'Quantity'];
    const quantity=sizes.map(size=>{
      const q=number(), check=make('input');check.type='checkbox';q.disabled=true;
      const field=make('div');field.className='selection-qty';
      const caption=make('span',row.sizes.length?size:'Include item');
      const include=label('',check);include.className='select-quantity';include.append(caption);
      const count=label('Quantity',q);count.className='qty-count';
      check.addEventListener('change',()=>{q.disabled=!check.checked;if(check.checked){if(!cleanQty(q))q.value='1';}else q.value='';update();});
      formReset.push(()=>{q.disabled=!check.checked;});
      field.append(include,count);variant.append(field);return [size,q,check];
    });
    const remove=make('button','Remove row');remove.type='button';remove.className='text-link';
    remove.addEventListener('click',()=>{quantity.forEach(([,q])=>q.value='');variant.remove();update();});
    if(color)variant.append(remove);
    list.push(()=>quantity.flatMap(([s,q,check])=>check.checked&&cleanQty(q)?[row.name+(color?' · '+color.value:'')+(row.sizes.length?' · '+s:'')+': '+cleanQty(q)]:[]));
    area.append(variant);
  }
  for (const row of catalog.filter(row=>!kitOnly(row))) {
    if (!sections.has(row.category)) {
      const section=make('section');section.className='catalog-group';
      section.append(make('h3',row.category));items.append(section);sections.set(row.category,{section,groups:new Map()});
    }
    const {groups,section}=sections.get(row.category);
    if (!groups.has(row.group)) {const group=make('details');group.className='catalog-subgroup';group.append(make('summary',row.group||'Items'));section.append(group);groups.set(row.group,group);}
    const card=detailsFor(row), lines=make('div');card.append(lines);
    if (row.service) {
      const selected=make('input');selected.type='checkbox';lines.append(label('Include this service',selected));
      const q=row.quantityLabel?number():null;if(q)lines.append(label(row.quantityLabel,q));
      ordered.push(()=>selected.checked?[row.name+(q&&cleanQty(q)?' · '+row.quantityLabel+': '+cleanQty(q):'')]:[]);
    } else appendLine(ordered,row,lines);
    if(row.colors.length){const add=make('button','Add another color');add.type='button';add.className='text-link';add.addEventListener('click',()=>{appendLine(ordered,row,lines);lines.lastElementChild.querySelector('select')?.focus();});card.append(add);}
    if(/pack of 24 as quoted/i.test(row.pack)){const q=number(), check=make('input');check.type='checkbox';q.disabled=true;const pick=make('div');pick.className='selection-qty';const l=label('Include assorted 24-packs',check);l.className='select-quantity';pick.append(l,label('Number of packs',q));card.append(pick);check.addEventListener('change',()=>{q.disabled=!check.checked;q.value=check.checked?'1':'';update();});formReset.push(()=>{q.disabled=!check.checked;});ordered.push(()=>check.checked&&cleanQty(q)?[row.name+' · '+row.pack+': '+cleanQty(q)+' pack(s)']:[]);}
    groups.get(row.group).append(card);
    cards.push([card,row]);
  }
  const grades=['Pre-K','Kindergarten','1st–2nd Grade','3rd–5th Grade','Middle School','High School'];
  const kits=document.querySelector('#kitBuilder');
  const kitRows=catalog.filter(row => /^Kit items\b/i.test(row.group||''));
  for(const grade of grades){
    const outer=make('details');outer.className='grade-kit';outer.append(make('summary',grade));
    const n=number(), use=make('input');use.type='checkbox';outer.append(label('Include this grade',use),label('Number of students',n));
    const kitOptions=make('div');kitOptions.hidden=true;outer.append(kitOptions);
    const choices=[];
    for(const group of [...new Set(kitRows.map(r=>r.group))]){
      const inner=make('details');inner.className='catalog-subgroup';inner.append(make('summary',group.replace(/^Kit items\s*[–—:-]?\s*/i,'')||'Kit items'));kitOptions.append(inner);
      for(const row of kitRows.filter(r=>r.group===group)){
        const card=detailsFor(row),q=number();card.append(label('How many per kit',q));inner.append(card);
        const options=(row.pack||'').replace(/\s*\(buyer picks\)/i,'').split(/\s+or\s+/i);
        const pack=options.length>1?choice(options):null;if(pack)card.append(label('Pack size',pack));
        choices.push(()=>cleanQty(q)?[row.name+(pack?' · '+pack.value:'')+': '+cleanQty(q)+' per kit']:[]);
      }
    }
    const bag=choice(['No backpack',...backpacks.map(r=>r.name)]);kitOptions.append(label('Optional backpack',bag));
    use.addEventListener('change',()=>{kitOptions.hidden=!use.checked;n.required=use.checked;n.min=use.checked?'1':'0';});
    kits.append(outer);
    ordered.push(()=>use.checked?[grade+' · '+cleanQty(n)+' students',...choices.flatMap(fn=>fn()),...(bag.selectedIndex>0?['Backpack: '+bag.value]:[])]:[]);
  }
  const form=items.closest('form'), search=document.querySelector('#catalogSearch');

  const review = document.querySelector('#quoteReview');
  const output = document.querySelector('#quoteReviewLines');
  const openCatalog = document.querySelector('[data-start=catalog]');
  const openUpload = document.querySelector('[data-start=upload]');
  const panel = document.querySelector('#picker');
  if (panel) panel.open = location.hash === '#picker';
  function expandCatalog() { if (panel) panel.open = true; requestAnimationFrame(() => search.focus({preventScroll:true})); }
  openCatalog?.addEventListener('click', expandCatalog);
  window.addEventListener('hashchange', () => { if (location.hash === '#picker') expandCatalog(); });
  openUpload?.addEventListener('click', () => requestAnimationFrame(() => document.querySelector('#listFile').focus({preventScroll:true})));
  function renderReview(lines) {
    if(!review || !output) return;
    const list=make('ul');
    lines.forEach(line=>list.append(make('li',line)));
    if(!lines.length) list.append(make('li','No items selected. You can still upload a list or describe what you need.'));
    output.replaceChildren(list);
    review.querySelector('summary').textContent=lines.length?'Review selected items ('+lines.length+')':'Review selected items';
  }
  function filter(){
    const needle=search.value.toLowerCase().trim();let count=0;
    const terms=needle.split(/\s+/).filter(Boolean);
    for(const [card,row] of cards){const hay=[row.name,row.category,row.group,row.description,row.pack].join(' ').toLowerCase();card.hidden=!terms.every(t=>hay.includes(t));if(!card.hidden)count++;}
    for(const {section,groups} of sections.values()){
      for(const group of groups.values()){group.hidden=!group.querySelector('.item-detail:not([hidden])');if(needle&&!group.hidden)group.open=true;}
      section.hidden=!section.querySelector('.catalog-subgroup:not([hidden])');
    }
    document.querySelector('#catalogCount').textContent=count+' catalog items'+(needle?' match.':'.');
  }
  function selected(){return ordered.flatMap(fn=>fn()).join('\n');}
  function update(){const lines=ordered.flatMap(fn=>fn());const count=lines.length;renderReview(lines);document.querySelector('#quoteCount').textContent=count?count+' quote line'+(count===1?'':'s')+' added.':'';}
  search.addEventListener('input',filter);form.addEventListener('input',update);form.addEventListener('reset',()=>setTimeout(()=>{formReset.forEach(fn=>fn());filter();update();for(const card of document.querySelectorAll('.grade-kit')){card.querySelector('input[type=checkbox]').dispatchEvent(new Event('change'));}},0));
  window.ss360Selections=selected;
  filter();update();
})();
