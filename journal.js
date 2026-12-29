(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const safeUrl = value => { try { const url=new URL(value,location.href); return ['http:','https:'].includes(url.protocol)?url.href:'#'; } catch { return '#'; } };
  let posts=[];
  let activePost=null;

  function applyTheme(data) {
    const site=data.site||{}, colors=data.theme?.colors||{}, fonts=data.theme?.fonts||{};
    const root=document.documentElement;
    for(const [key,value] of Object.entries({configuredNavy:colors.navy,configuredCream:colors.cream,configuredOrange:colors.orange,configuredPaper:colors.paper,configuredCardText:colors.cardText})) if(value) root.style.setProperty(`--${key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}`,value);
    if(fonts.display) root.style.setProperty('--display',fonts.display);
    if(fonts.body) root.style.setProperty('--body',fonts.body);
    if(fonts.mono) root.style.setProperty('--mono',fonts.mono);
    if(fonts.googleFonts){const link=document.createElement('link');link.rel='stylesheet';link.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(fonts.googleFonts).replace(/%3A/g,':').replace(/%26/g,'&').replace(/%3D/g,'=')+'&display=swap';document.head.append(link);}
    document.title=`Journal — ${site.title||'Open source'}`;
    $('meta[name="theme-color"]').content=colors.navy||'#0C1827';
    $('#brandName').innerHTML=`${esc(site.name||'YOUR NAME')} <i>/</i> OPEN SOURCE`;
    $('#footerName').textContent=`${site.name||'YOUR NAME'} · FIELD NOTES`;
    $('#authorName').textContent=site.name||'Your name';
    const avatar=data.assets?.socialAvatar;if(avatar)$('#authorAvatar').src=avatar;
    const logo=data.assets?.wordmark||data.assets?.primaryLogo;if(logo)$('#brandLogo').src=logo;
    $('#navGithub').href=safeUrl(site.githubUsername?`https://github.com/${site.githubUsername}`:site.website||'https://example.com');
  }
  function readTime(text){return Math.max(1,Math.ceil(String(text).trim().split(/\s+/).length/220));}
  function formatDate(value){if(!value)return 'Field notes';const d=new Date(`${value}T12:00:00`);return Number.isNaN(d.valueOf())?value:new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric'}).format(d);}
  function renderList(){
    const list=$('#postList');list.replaceChildren();
    $('#postCount').textContent=`TRANSMISSION LOG / ${String(posts.length).padStart(2,'0')}`;
    if(!posts.length){list.innerHTML='<div class="empty">No stories yet. Add Markdown files under <code>blog/</code> and list them in <code>config.json</code>.</div>';return;}
    posts.forEach((post,index)=>{
      const row=document.createElement('article');row.className='post-row';row.style.setProperty('--row-delay',`${Math.min(index,7)*85}ms`);
      const title=post.title||post.file||`Story ${index+1}`;
      const thumb=post.cover?`<img src="${esc(post.cover)}" alt="" loading="lazy">`:`<span aria-hidden="true">${String(index+1).padStart(2,'0')}</span>`;
      row.innerHTML=`<div class="post-main"><div class="author"><span class="author-mark">${esc((post.author||$('#authorName').textContent).trim().slice(0,1).toUpperCase())}</span><span>${esc(post.author||$('#authorName').textContent)}</span><span class="date">· ${esc(formatDate(post.date))}</span></div><a class="post-title" href="?post=${encodeURIComponent(post.slug||post.file||String(index+1))}">${esc(title)}</a><p class="post-excerpt">${esc(post.excerpt||'A story from the workbench.')}</p><div class="post-meta"><span>${readTime(post.excerpt||title)} MIN READ</span>${post.category?`<span>· ${esc(post.category)}</span>`:''}</div></div><div class="post-thumb">${thumb}</div>`;
      row.querySelector('.post-title').addEventListener('click',event=>{event.preventDefault();openPost(index,true)});
      list.append(row);
    });
  }
  async function openPost(index,pushState){
    const post=posts[index];if(!post)return;
    activePost=post;
    $('#shareStatus').textContent='';
    $('#articleCategory').textContent=post.category||'FIELD NOTES';
    $('#articleTitle').textContent=post.title||post.file||'Field note';
    $('#articleExcerpt').textContent=post.excerpt||'';
    $('#articleMeta').textContent=`${formatDate(post.date)} · ${post.readMinutes||readTime(post.excerpt||post.title||'') } min read`;
    const content=$('#articleContent');content.innerHTML='<p>Loading story…</p>';
    $('#feed').classList.add('hidden');$('#sidebar').hidden=true;$('#articleView').classList.add('active');
    if(pushState){const id=post.slug||post.file||String(index+1);history.pushState({post:index},'',`?post=${encodeURIComponent(id)}`);}
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    const file=String(post.file||'');
    if(!file||file.split('/').includes('..')){content.innerHTML='<div class="load-error">This journal entry needs a valid Markdown file path in config.json.</div>';return;}
    try{
      const response=await fetch(`blog/${file.split('/').map(encodeURIComponent).join('/')}`);
      if(!response.ok)throw new Error(`Post request returned ${response.status}`);
      const markdown=await response.text();
      if(!$('#articleView').classList.contains('active')||$('#articleTitle').textContent!==(post.title||post.file||'Field note'))return;
      const html=window.marked?marked.parse(markdown,{gfm:true}):`<pre>${esc(markdown)}</pre>`;
      content.innerHTML=window.DOMPurify?DOMPurify.sanitize(html,{USE_PROFILES:{html:true}}):html;
      content.querySelectorAll('a').forEach(link=>{link.href=safeUrl(link.getAttribute('href'));link.target='_blank';link.rel='noopener noreferrer'});
      content.querySelectorAll('img').forEach(image=>{image.loading='lazy';image.referrerPolicy='no-referrer'});
      const heading=content.querySelector('h1');if(heading&&heading.textContent.trim()===$('#articleTitle').textContent.trim())heading.remove();
    }catch(error){content.innerHTML=`<div class="load-error"><strong>Couldn’t load this story.</strong><p>${esc(error.message)}. Check the file path under <code>blog/</code> and use a local HTTP server.</p></div>`;}
  }
  function showFeed(replace=true){
    activePost=null;
    $('#articleView').classList.remove('active');$('#feed').classList.remove('hidden');$('#sidebar').hidden=false;
    if(replace)history.pushState({},'',location.pathname);
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function scrollProgress(){const max=document.documentElement.scrollHeight-innerHeight;$('#progress').style.width=`${max>0?(scrollY/max)*100:0}%`;}
  async function sharePost(copyOnly=false){
    if(!activePost)return;
    const url=new URL(location.href);url.searchParams.set('post',activePost.slug||activePost.file||String(posts.indexOf(activePost)+1));
    const shareData={title:activePost.title||'Field note',text:activePost.excerpt||'',url:url.href};
    const status=$('#shareStatus');
    try{
      if(!copyOnly&&navigator.share){await navigator.share(shareData);status.textContent='Share sheet opened.';return;}
      if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(url.href);}
      else{const field=document.createElement('textarea');field.value=url.href;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('Copy is unavailable in this browser.');}
      status.textContent='Link copied. It opens this note directly.';
    }catch(error){if(error.name==='AbortError')return;status.textContent='Could not copy the link here. You can copy it from the address bar.';}
  }
  async function start(){
    $('#backToFeed').addEventListener('click',()=>showFeed());
    $('#shareNative').addEventListener('click',()=>sharePost(false));
    $('#copyLink').addEventListener('click',()=>sharePost(true));
    window.addEventListener('popstate',()=>{const value=new URLSearchParams(location.search).get('post');if(!value){showFeed(false);return;}const idx=posts.findIndex(p=>(p.slug||p.file)===value);if(idx>=0)openPost(idx,false);});
    addEventListener('scroll',scrollProgress,{passive:true});scrollProgress();
    try{
      const response=await fetch('config.json');if(!response.ok)throw new Error(`Config request returned ${response.status}`);
      const data=await response.json();applyTheme(data);posts=Array.isArray(data.blog?.posts)?data.blog.posts:[];renderList();
      const initial=new URLSearchParams(location.search).get('post');if(initial){const index=posts.findIndex(p=>(p.slug||p.file)===initial);if(index>=0)await openPost(index,false);}
    }catch(error){$('#postList').innerHTML=`<div class="load-error">Couldn’t load journal configuration: ${esc(error.message)}. Start a local HTTP server and check config.json.</div>`;}
  }
  start();
})();