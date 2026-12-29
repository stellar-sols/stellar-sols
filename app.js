(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const grid = $('#projectGrid');
  const modal = $('#projectModal');
  let config;
  let lastFocus = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const safeUrl = value => {
    try { const url = new URL(value, location.href); return ['http:','https:'].includes(url.protocol) ? url.href : '#'; }
    catch { return '#'; }
  };
  function safeAsset(value) {
    const path = String(value || '');
    if (/^(https?:\/\/|\/)/i.test(path)) return safeUrl(path);
    return path.split('/').some(part => part === '..') ? '' : path;
  }

  function applyConfig(data) {
    config = data;
    const site = data.site || {};
    const colors = data.theme?.colors || {};
    const fonts = data.theme?.fonts || {};
    const root = document.documentElement;
    const tokens = {configuredNavy:colors.navy,configuredCream:colors.cream,configuredOrange:colors.orange,configuredNeutral:colors.neutral,configuredPaper:colors.paper,configuredCardText:colors.cardText};
    for (const [key,value] of Object.entries(tokens)) if (value) root.style.setProperty(`--${key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}`, value);
    if (fonts.display) root.style.setProperty('--display', fonts.display);
    if (fonts.body) root.style.setProperty('--body', fonts.body);
    if (fonts.mono) root.style.setProperty('--mono', fonts.mono);
    if (fonts.googleFonts) {
      const link = document.createElement('link'); link.rel='stylesheet';
      link.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(fonts.googleFonts).replace(/%3A/g,':').replace(/%26/g,'&').replace(/%3D/g,'=')+'&display=swap';
      document.head.append(link);
    }
    document.title = `${site.title || site.name || 'Portfolio'} — ${site.name || 'Open source'}`;
    $('meta[name="description"]').content = site.description || 'Open-source projects and field notes.';
    $('meta[name="theme-color"]').content = colors.navy || '#0C1827';
    $('#brandName').innerHTML = `${esc(site.name || 'YOUR NAME')} <i>/</i> OPEN SOURCE`;
    const title = String(site.title || 'STARK SOLUTIONS').trim();
    const splitAt = title.search(/\s/);
    $('#heroTitle').innerHTML = splitAt < 0 ? `${esc(title)} <span>SOLUTIONS</span>` : `${esc(title.slice(0,splitAt))} <span>${esc(title.slice(splitAt).trim())}</span>`;
    $('#heroCopy').innerHTML = `<strong>${esc(site.motto || 'Build boldly. Share everything.')}</strong><br>${esc(site.description || '')}`;
    $('#heroStatus').textContent = site.status || 'OPEN-SOURCE ENGINEERING';
    $('#heroFootStatus').textContent = `${site.name || 'INDEPENDENT DEVELOPER'} · OPEN SOURCE`;
    $('#footerName').textContent = `${site.name || 'YOUR NAME'} · OPEN-SOURCE ENGINEERING`;
    $('#navGithub').href = safeUrl(site.githubUsername ? `https://github.com/${site.githubUsername}` : site.website || 'https://example.com');
    const logo = safeAsset(data.assets?.wordmark || data.assets?.primaryLogo); if (logo) $('#brandLogo').src = logo;
    const favicon = safeAsset(data.assets?.favicon); if (favicon) $('link[rel="icon"]').href = favicon;
  }
  function renderProjectCard(project, index) {
    const name = project.name || (project.repo || '').split('/').pop() || `Project ${index+1}`;
    const description = project.description || project.summary || 'Open this project to read its README and explore the repository.';
    const article = document.createElement('button');
    article.className='project-card'; article.type='button'; article.dataset.project=String(index);
    article.setAttribute('aria-label',`Open ${name} project details`);
    article.innerHTML=`<span class="card-top"><span class="card-index">PROJECT / ${String(index+1).padStart(2,'0')}</span><span class="card-arrow" aria-hidden="true">↗</span></span><h3>${esc(name)}</h3><p>${esc(description)}</p><span class="card-meta"><span>${esc(project.language || 'OPEN SOURCE')}</span><span>${project.featured ? '★ FEATURED' : 'READ README'}</span></span>`;
    article.addEventListener('click',()=>openProject(project,name,article));
    return article;
  }
  function animateCardToModal(card) {
    if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dialog=$('.dialog');
    const from=card.getBoundingClientRect();
    const to=dialog.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const ghost=card.cloneNode(true);
    ghost.removeAttribute('data-project');
    ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{position:'fixed',zIndex:'101',left:`${from.left}px`,top:`${from.top}px`,width:`${from.width}px`,height:`${from.height}px`,margin:'0',pointerEvents:'none',transition:'left .42s cubic-bezier(.2,.75,.25,1),top .42s cubic-bezier(.2,.75,.25,1),width .42s cubic-bezier(.2,.75,.25,1),height .42s cubic-bezier(.2,.75,.25,1),border-radius .42s cubic-bezier(.2,.75,.25,1),opacity .16s ease .28s'});
    document.body.append(ghost);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      Object.assign(ghost.style,{left:`${to.left}px`,top:`${to.top}px`,width:`${to.width}px`,height:`${to.height}px`,borderRadius:'12px',opacity:'0'});
    }));
    setTimeout(()=>ghost.remove(),480);
  }
  function repoUrl(project) {
    if (project.url) return safeUrl(project.url);
    if (project.repo && /^[\w.-]+\/[\w.-]+$/.test(project.repo)) return `https://github.com/${project.repo}`;
    return '#';
  }
  function readmeUrl(project) {
    if (project.readmeUrl) return safeUrl(project.readmeUrl);
    if (project.readme) return safeUrl(project.readme);
    const repo = project.repo;
    if (repo && /^[\w.-]+\/[\w.-]+$/.test(repo)) {
      const branch = encodeURIComponent(project.branch || 'main');
      return `https://raw.githubusercontent.com/${repo}/${branch}/README.md`;
    }
    return '';
  }
  async function openProject(project,name,trigger) {
    lastFocus=trigger;
    $('#modalTitle').textContent=name;
    $('#modalKicker').textContent=project.category || 'PROJECT NOTES';
    const link=$('#modalRepo'); link.href=repoUrl(project); link.textContent='Visit project ↗'; link.hidden=link.href.endsWith('#');
    const content=$('#modalContent');
    content.innerHTML='<p>Opening project transmission…</p>';
    modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); document.body.classList.add('modal-open'); $('#modalClose').focus();
    animateCardToModal(trigger);
    const url=readmeUrl(project);
    if (!url) { content.innerHTML='<div class="load-error"><strong>No README source configured.</strong><p>Add a <code>readmeUrl</code> or <code>repo</code> to this project in <code>config.json</code>.</p></div>'; return; }
    try {
      const response=await fetch(url,{headers:{Accept:'text/plain'}});
      if (!response.ok) throw new Error(`README request returned ${response.status}`);
      const markdown=await response.text();
      if (!modal.classList.contains('open') || $('#modalTitle').textContent!==name) return;
      const rendered=window.marked ? marked.parse(markdown,{gfm:true,breaks:false}) : `<pre>${esc(markdown)}</pre>`;
      content.innerHTML=window.DOMPurify ? DOMPurify.sanitize(rendered,{USE_PROFILES:{html:true}}) : rendered;
      content.querySelectorAll('a').forEach(a=>{a.href=safeUrl(a.getAttribute('href'));a.target='_blank';a.rel='noopener noreferrer'});
      content.querySelectorAll('img').forEach(img=>{img.loading='lazy';img.referrerPolicy='no-referrer'});
    } catch(error) {
      content.innerHTML=`<div class="load-error"><strong>Couldn’t load this README.</strong><p>${esc(error.message)}. Check the URL, repository visibility, and network/CORS availability. You can still open the repository directly.</p></div>`;
    }
  }
  function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); document.body.classList.remove('modal-open'); if(lastFocus?.isConnected) lastFocus.focus(); }
  function renderBlog(posts=[]) {
    blogGrid.replaceChildren();
    if (!posts.length) { blogGrid.innerHTML='<div class="blog-empty">No field notes yet. Add a Markdown file in <code>blog/</code>, then list its <code>file</code>, <code>title</code>, <code>date</code>, and optional <code>excerpt</code> in <code>config.json</code>.</div>'; return; }
    for (const [index,post] of posts.entries()) {
      const card=document.createElement('a'); card.className='blog-card'; card.href='#';
      const date=post.date ? `<span class="blog-date">${esc(post.date)}</span>` : '<span class="blog-date">FIELD NOTE</span>';
      card.innerHTML=`${date}<h3>${esc(post.title || post.file || `Field note ${index+1}`)}</h3><p>${esc(post.excerpt || '')}</p><span class="blog-read">Read transmission ↗</span>`;
      card.addEventListener('click',async event=>{event.preventDefault();lastFocus=card;await openBlog(post,card)});
      blogGrid.append(card);
    }
  }
  async function openBlog(post,trigger) {
    lastFocus=trigger;const title=post.title || post.file || 'Field note';
    $('#modalKicker').textContent=post.date || 'FIELD NOTE';$('#modalTitle').textContent=title;$('#modalRepo').hidden=true;
    const content=$('#modalContent');content.innerHTML='<p>Loading field note…</p>';
    modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');$('#modalClose').focus();
    const file=String(post.file || '');
    if(!file || file.split('/').includes('..')){content.innerHTML='<div class="load-error">This post needs a valid Markdown <code>file</code> path in <code>config.json</code>.</div>';return;}
    try{const response=await fetch(`blog/${file.split('/').map(encodeURIComponent).join('/')}`);if(!response.ok)throw new Error(`Post request returned ${response.status}`);const md=await response.text();if(!modal.classList.contains('open')||$('#modalTitle').textContent!==title)return;const html=window.marked?marked.parse(md,{gfm:true}):`<pre>${esc(md)}</pre>`;content.innerHTML=window.DOMPurify?DOMPurify.sanitize(html,{USE_PROFILES:{html:true}}):html;content.querySelectorAll('a').forEach(a=>{a.href=safeUrl(a.getAttribute('href'));a.target='_blank';a.rel='noopener noreferrer'});content.querySelectorAll('img').forEach(img=>{img.loading='lazy'})}
    catch(error){content.innerHTML=`<div class="load-error"><strong>Couldn’t load this field note.</strong><p>${esc(error.message)}. Confirm the file exists under <code>blog/</code> and run the site through a local web server.</p></div>`;}
  }
  async function start() {
    $('#modalClose').addEventListener('click',closeModal);
    modal.addEventListener('click',event=>{if(event.target===modal)closeModal()});
    document.addEventListener('keydown',event=>{
      if(!modal.classList.contains('open'))return;
      if(event.key==='Escape'){closeModal();return;}
      if(event.key==='Tab'){
        const focusable=[...modal.querySelectorAll('button:not([disabled]),a[href]:not([hidden])')].filter(el=>el.getClientRects().length);
        if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
      }
    });
    try{
      const response=await fetch('config.json',{cache:'no-store'});if(!response.ok)throw new Error(`config.json request returned ${response.status}`);
      const data=await response.json();applyConfig(data);
      let projects=Array.isArray(data.projects)?data.projects:[];
      if(data.behavior?.showForks===false)projects=projects.filter(p=>!p.fork);
      projects=projects.slice(0,Math.max(0,Number(data.behavior?.repositoryLimit)||100));
      grid.replaceChildren();
      if(!projects.length){grid.innerHTML='<div class="empty-state"><div><b>Ready for liftoff.</b><p>Add selected repositories to the <code>projects</code> array in <code>config.json</code>. Use a <code>repo</code> like <code>username/repository</code>; only entries in that list appear here.</p></div></div>';}
      else projects.forEach((project,index)=>grid.append(renderProjectCard(project,index)));
      $('#repoState').textContent=`${projects.length} SELECTED ${projects.length===1?'PROJECT':'PROJECTS'} · CURATED IN CONFIG.JSON`;
    }catch(error){grid.innerHTML=`<div class="empty-state"><div><b>Configuration not available.</b><p>${esc(error.message)}. Run this folder from a local HTTP server (not by opening index.html directly) and check that config.json is valid JSON.</p></div></div>`;}
  }
  start();
})();