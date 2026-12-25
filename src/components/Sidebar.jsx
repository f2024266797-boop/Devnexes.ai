import {readable} from '../services/chatActions';
import {scopedKey} from '../services/userStorage';
import '../sidebarTone.css';
import React,{memo,useState} from 'react';
import {Bookmark,Pencil,Undo2,Code2,Paperclip,PanelLeftClose,Plus,Pin,PinOff,Ellipsis,Search,MessageSquare,Trash2,KeyRound,Brain,Sun,Moon,Download,FileText,LogOut,Settings} from 'lucide-react';
function ChatIcon({item}){
  const steps=item.messages.at(-1)?.traceData?.steps||[];
  const Icon=steps.some(s=>s.code)?Code2:steps.some(s=>s.file)||item.messages.some(m=>m.attachments?.length||m.image)?Paperclip:MessageSquare;
  return <Icon size={15} aria-hidden="true"/>;
}
function Sidebar({
  conversations,
  activeId,
  onSelectConv,
  onNewChat,
  onDeleteConv,onRename,onBookmark,removed,onRestore,onPurge,
  hasApiKey,
  onOpenApiKeyModal,
  isDarkMode,
  onToggleTheme,
  isCollapsed,
  onToggleCollapse,
  onExportChat,
  onExportPdf,
  onOpenMemoryModal,
  memoryCount = 0,
  user = null,
  onLogout
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem('sidebarWidth'));
    return Number.isFinite(saved) && saved >= 200 && saved <= 420 ? saved : 260;
  });
  const [isResizing, setIsResizing] = useState(false);

  const startResize = (event) => {
    if (event.button !== 0 || isCollapsed) return;
    event.preventDefault();
    setIsResizing(true);
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    let latest = startWidth;
    const onMove = (moveEvent) => {
      latest = Math.max(200, Math.min(420, startWidth + moveEvent.clientX - startX));
      setSidebarWidth(latest);
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setIsResizing(false);
      localStorage.setItem('sidebarWidth', String(latest));
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleMobileClose = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768 && !isCollapsed) {
      onToggleCollapse();
    }
  };

  const handleConfirmDelete = (id, e) => {
    e.stopPropagation();
    if(pins.includes(id))togglePin(id);
    onDeleteConv(id);
    setConfirmDeleteId(null);
  };

  const handleCancelDelete = (e) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
  };
  const [rename,setRename]=useState(null);
  const [purge,setPurge]=useState(null);
  const [actions,setActions]=useState(null);
  const [pins,setPins]=useState(()=>{
    try{
      const ids=JSON.parse(localStorage.getItem(scopedKey('pinnedChats'))||'[]');
      return Array.isArray(ids)?ids:[];
    }catch{return []}
  });
  function togglePin(id){
    const next=pins.includes(id)?pins.filter(p=>p!==id):[id,...pins];
    setPins(next);
    try{localStorage.setItem(scopedKey('pinnedChats'),JSON.stringify(next))}catch{/* keep pins for this session */}
  }
  const [search,setSearch]=useState('');
  const [menu,setMenu]=useState(false);
  const searchRef=React.useRef(null);
  React.useEffect(()=>{
    function focusSearch(e){
      if(!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='k'||document.querySelector('[role="dialog"]'))return;
      e.preventDefault();
      if(isCollapsed)onToggleCollapse();
      requestAnimationFrame(()=>searchRef.current?.select());
    }
    window.addEventListener('keydown',focusSearch);
    return ()=>window.removeEventListener('keydown',focusSearch);
  },[isCollapsed,onToggleCollapse]);
  if(isCollapsed)return null;
  const query=search.trim().toLowerCase();
  const list=conversations.filter(item=>(item.messages.length || item.id===activeId) && (!query||item.title?.toLowerCase().includes(query)||
    item.messages.some(m=>{
      const text=m.role==='user'?(m.displayContent??m.content):m.traceData?.steps?.find(s=>s.type==='response')?.content||m.content;
      return text?.toLowerCase().includes(query)||m.attachments?.some(f=>f.name?.toLowerCase().includes(query));
    })));

  const groups=query?[['Results · '+list.length,list]]:[
    ['Pinned',pins.map(id=>list.find(c=>c.id===id)).filter(Boolean)],
    ['Recent chats',list.filter(c=>!pins.includes(c.id))]
  ];
  const saved=conversations.flatMap(c=>c.messages.filter(m=>m.saved).map(m=>({id:c.id,message:m.id,text:readable(m).replace(/[|*#]+/g,' ').replace(/\s+/g,' ').trim()||c.title})));
  const name=user?.name||user?.email||'Guest';
  return <>
    <button className="veil" aria-label="Close sidebar" onClick={onToggleCollapse}/>
    <aside className="rail library" style={{width:sidebarWidth}} onKeyDown={e=>{if(e.key==='Escape'){if(actions)setActions(null);else if(confirmDeleteId)setConfirmDeleteId(null);else if(menu)setMenu(false);else onToggleCollapse()}}}>
      <div className="brand"><img width="31" src="/devnexes-logo.png" alt=""/>Devnexes AI<button title="Collapse sidebar" onClick={onToggleCollapse}><PanelLeftClose size={17}/></button></div>
      <button className="new" onClick={()=>{setSearch('');setActions(null);setRename(null);setMenu(false);setConfirmDeleteId(null);onNewChat()}}><Plus size={18}/>New chat</button>
      <label><Search size={16}/><input ref={searchRef} type="search" placeholder="Search chats" aria-label="Search chats" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{
        if(e.key==='Escape'&&search){e.stopPropagation();setSearch('')}
        if(e.key==='Enter'&&list.length){onSelectConv(list[0].id);handleMobileClose()}
      }}/>{!search&&<kbd>{/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd>}</label>
      <nav aria-label="Chats" className="custom-scrollbar">
        {!query&&saved.length>0&&<details className="library-list"><summary><Bookmark size={14}/>Bookmarks · {saved.length}</summary>
          {saved.map(s=><button key={s.id+s.message} title={s.text.slice(0,250)} onClick={()=>{onBookmark(s.id,s.message);handleMobileClose()}}><span>{s.text.slice(0,100)}</span></button>)}
        </details>}
        {groups.map(([title,chats])=>chats.length>0&&<React.Fragment key={title}>
          <small className="rail-group">{title}</small>
          {chats.map(item=>{
            const pinned=pins.includes(item.id);
            const pinLabel=pinned?'Unpin chat':'Pin chat';
            return <div key={item.id} className={activeId===item.id?'selected':''}>
              {rename===item.id?<form className="rename-chat" onSubmit={e=>{e.preventDefault();const name=e.currentTarget.elements.titleInput.value.trim();if(name)onRename(item.id,name);setRename(null)}}>
                <input autoFocus name="titleInput" aria-label="Chat name" maxLength={90} defaultValue={item.title} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setRename(null)}}}/>
                <button type="submit">Save</button>
              </form>:confirmDeleteId===item.id?<><button className="remove-chat" onClick={e=>handleConfirmDelete(item.id,e)}><Trash2 size={14}/>Delete?</button><button onClick={handleCancelDelete}>Cancel</button></>:<>
                <button aria-current={activeId===item.id?"page":undefined} title={item.title} onClick={()=>{onSelectConv(item.id);handleMobileClose()}}><ChatIcon item={item}/><span>{item.title}</span></button>
                <div className="chat-options" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setActions(null)}}>
                  <button type="button" aria-expanded={actions===item.id} className="row-actions" title="Chat options" aria-label={'Options for '+item.title} onClick={e=>{e.currentTarget.focus();setActions(actions===item.id?null:item.id)}}><Ellipsis size={17}/></button>
                  {actions===item.id&&<div className="option-list">
                    <button title="Rename chat" onClick={()=>{setRename(item.id);setActions(null)}}><Pencil size={14}/></button>
                    <button title={pinLabel} onClick={()=>{togglePin(item.id);setActions(null)}}>{pinned?<PinOff size={15}/>:<Pin size={15}/>}</button>
                    <button title="Delete chat" className="remove-chat" onClick={()=>{setConfirmDeleteId(item.id);setActions(null)}}><Trash2 size={15}/></button>
                  </div>}
                </div>
              </>}
            </div>
          })}
        </React.Fragment>)}
        {!list.length&&query&&<p role="status">No matching chats</p>}
        {!query&&removed.length>0&&<details className="library-list"><summary><Trash2 size={14}/>Trash · {removed.length}</summary>
          {removed.map(c=><div key={c.id}>
            {purge===c.id?<><button className="remove-chat" onClick={()=>{onPurge(c.id);setPurge(null)}}>Delete forever</button><button onClick={()=>setPurge(null)}>Cancel</button></>:<>
              <button title={'Restore '+c.title} onClick={()=>{onRestore(c.id);handleMobileClose()}}><Undo2 size={14}/><span>{c.title}</span></button>
              <button title="Delete permanently" onClick={()=>setPurge(c.id)}><Trash2 size={14}/></button>
            </>}
          </div>)}
        </details>}
      </nav>
      <div className="account" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu(false)}}>
        {menu&&<div className="account-panel">{[
          [KeyRound,hasApiKey?'API keys':'Connect API keys',onOpenApiKeyModal],
          [Brain,'Memory · '+memoryCount,onOpenMemoryModal],
          [isDarkMode?Sun:Moon,isDarkMode?'Light mode':'Dark mode',onToggleTheme],
          [Download,'Export chat',onExportChat],[FileText,'Export PDF',onExportPdf],[LogOut,'Sign out',onLogout]
        ].map(([Icon,title,action])=>action&&<button key={title} onClick={()=>{setMenu(false);action();handleMobileClose()}}><Icon size={16}/>{title}</button>)}</div>}
        <button aria-expanded={menu} title="Settings" onClick={()=>setMenu(!menu)}><b>{name[0].toUpperCase()}</b><span>{name}</span><Settings size={17}/></button>
      </div>
      <div className={'resize'+(isResizing?' resizing':'')} onMouseDown={startResize}/>
    </aside>
  </>;
}
export default memo(Sidebar);